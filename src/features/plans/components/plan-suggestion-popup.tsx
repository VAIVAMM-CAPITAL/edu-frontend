"use client";

import Image from "next/image";
import { isGstMarket } from "@/lib/gst";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronUp, Crown, Maximize2, Minus, Sparkles, Ticket, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { JUST_SIGNED_IN_KEY, useAuthStore } from "@/lib/store/auth-store";
import { planPaymentHref, useNextPlanSuggestion, usePlans, type Plan } from "@/features/plans/plans.api";
import { PlanOfferComparison, offerEndsLabel, offerShortLabel, planMoney } from "./plan-offer-comparison";
import { planCommunityBenefit } from "../plan-community";
import styles from "./plan-suggestion-popup.module.css";

/** Pages that show the suggestion: home (website and the learner's dashboard) and module pages. */
function isSuggestionPage(pathname: string) {
    if (isHomePage(pathname)) return true;
    if (pathname === "/courses" || /^\/courses\/[^/]+$/.test(pathname)) return true;
    if (pathname === "/learner/courses" || /^\/learner\/courses\/[^/]+$/.test(pathname)) return true;
    return false; // Keep order review and payment free of competing upgrade prompts.
}

/** A single module's page (public or signed in), where the price card and Buy button sit. */
function isModulePage(pathname: string) {
    return /^\/(learner\/)?courses\/[^/]+$/.test(pathname);
}

function isHomePage(pathname: string) {
    return pathname === "/" || pathname === "/learner/dashboard";
}

/** Each display state has its own reading time. */
const EXPANDED_SLIDE_MS = 3000;
const COLLAPSED_SLIDE_MS = 1500;
/** After the pointer leaves the card, it slides away this much later. */
const AFTER_HOVER_MS = 1500;
/** Lengths of the CSS animations in the module. */
const TO_RIGHT_MS = 260;
const LEAVE_MS = 200;
/** A sign-in older than this no longer triggers the card. */
const SIGN_IN_WINDOW_MS = 2 * 60 * 1000;
/** Set when the cross is clicked: no card or tab for the rest of the visit. */
const DISMISSED_KEY = "pk-plan-suggestion-dismissed";

function session<T>(read: () => T, fallback: T): T {
    try {
        return read();
    } catch {
        return fallback;
    }
}

/** True right after a sign-in on this tab (cleared once the card has been shown). */
const hasFreshSignIn = () =>
    session(() => {
        const at = Number(window.sessionStorage.getItem(JUST_SIGNED_IN_KEY) ?? 0);
        return at > 0 && Date.now() - at < SIGN_IN_WINDOW_MS;
    }, false);
const clearFreshSignIn = () => session(() => window.sessionStorage.removeItem(JUST_SIGNED_IN_KEY), undefined);
const isDismissed = () => session(() => window.sessionStorage.getItem(DISMISSED_KEY) === "1", false);
const dismissForVisit = () => session(() => window.sessionStorage.setItem(DISMISSED_KEY, "1"), undefined);

function detail(plan: Plan) {
    if (plan.includesAllModules) return "Every module, now and in future · lifetime access";
    return `${plan.modules.length} module${plan.modules.length === 1 ? "" : "s"} · ${plan.videoCount} videos · lifetime access`;
}

type Stage = "hidden" | "open" | "toRight" | "docked" | "leaving";

/**
 * The plan advert.
 * - Rolls through the plans above the learner's own (Phantom Trader, King's
 *   Circle, Elite Circle), 3 seconds each in the card and 1.5 in the pill.
 * - Each plan carries its own audience-eligible coupon, which
 *   is applied automatically on the plan payment page.
 * - Expand opens the full comparison. After one round it slides into a tab
 *   on the right edge; the cross removes it for the rest of the visit.
 */
export function PlanSuggestionPopup() {
    const pathname = usePathname() ?? "";
    const router = useRouter();
    const comparisonHeadingId = useId();
    // Adverts are for users only: never for admins. Elite members get no suggestion from the API.
    const isAdmin = useAuthStore((state) => state.user?.role === "PLATFORM_ADMIN");
    const signedIn = useAuthStore((state) => !!state.user);
    const { data: suggested, refetch: refreshSuggestion } = useNextPlanSuggestion(!isAdmin);
    const plansQuery = usePlans();
    const next = isAdmin ? null : suggested;

    const allPlans = useMemo(() => plansQuery.data?.data ?? [], [plansQuery.data]);
    // The plans worth showing: the next one up and those above it.
    const slides = useMemo(() => (next ? allPlans.filter((plan) => plan.tier >= next.tier && plan.canBuy) : []), [allPlans, next]);
    const offerPlan = slides.find((plan) => plan.offer) ?? null;

    const [pending, setPending] = useState(false);
    const [stage, setStage] = useState<Stage>("hidden");
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [chosen, setChosen] = useState<string | null>(null);
    const timer = useRef<number | null>(null);
    const visibleMs = Math.max(4000, slides.length * EXPANDED_SLIDE_MS + 600);

    // Stable across renders (it only touches the ref), so callbacks and the unmount cleanup always clear the live timer.
    const clearTimer = useCallback(() => {
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
    }, []);
    const dock = useCallback(() => {
        clearTimer();
        setPaused(false);
        setStage((current) => (current === "open" ? "toRight" : current));
        timer.current = window.setTimeout(() => setStage((current) => (current === "toRight" ? "docked" : current)), TO_RIGHT_MS);
    }, [clearTimer]);
    const dockIn = useCallback(
        (ms: number) => {
            clearTimer();
            timer.current = window.setTimeout(dock, ms);
        },
        [dock, clearTimer],
    );
    const open = useCallback(() => {
        setIndex(0);
        setStage("open");
        dockIn(visibleMs);
    }, [dockIn, visibleMs]);
    const dismiss = () => {
        clearTimer();
        dismissForVisit();
        setStage("leaving");
        timer.current = window.setTimeout(() => setStage("hidden"), LEAVE_MS);
    };

    // On each page: open after a sign-in anywhere, and on every suggestion page, unless dismissed.
    useEffect(() => {
        clearTimer();
        setStage("hidden");
        setExpanded(false);
        const quietPage = /^\/learner\/(cart|checkout|plan-payment|payment|invoices)(\/|$)/.test(pathname) || pathname.endsWith("/watch");
        setPending(!quietPage && !isDismissed() && (hasFreshSignIn() || isSuggestionPage(pathname)));
    }, [pathname, clearTimer]);

    useEffect(() => {
        if (!pending || next === undefined || (next && plansQuery.isLoading)) return;
        setPending(false);
        if (!next || !slides.length || isDismissed()) return;
        clearFreshSignIn();
        // On a phone, a module page keeps its price and Buy button in view: the
        // suggestion starts as the small pill instead of the full card over them.
        if (isModulePage(pathname) && window.matchMedia("(max-width: 767px)").matches) {
            setIndex(0);
            setStage("docked");
            return;
        }
        open();
    }, [pending, next, slides.length, plansQuery.isLoading, open, pathname]);

    // Keep the compact pill rolling too; pause while reading, focusing or comparing.
    useEffect(() => {
        if ((stage !== "open" && stage !== "docked") || paused || expanded || slides.length < 2) return;
        const interval = stage === "docked" ? COLLAPSED_SLIDE_MS : EXPANDED_SLIDE_MS;
        const roll = window.setInterval(() => setIndex((current) => (current + 1) % slides.length), interval);
        return () => window.clearInterval(roll);
    }, [stage, paused, expanded, slides.length]);

    useEffect(() => clearTimer, [clearTimer]);

    const goTo = (plan: Plan) => {
        const href = planPaymentHref(plan.planId, plan.offer?.couponCode);
        setExpanded(false);
        dock();
        router.push(signedIn ? href : `/login?redirect=${encodeURIComponent(href)}`);
    };
    const expand = (plan: Plan | null) => {
        clearTimer();
        setChosen(plan?.planId ?? offerPlan?.planId ?? slides[0]?.planId ?? null);
        void plansQuery.refetch();
        void refreshSuggestion();
        setExpanded(true);
    };

    const comparison = (
        <Dialog
            open={expanded}
            onOpenChange={(value) => {
                setExpanded(value);
                if (!value && stage === "open") dockIn(AFTER_HOVER_MS);
            }}
        >
            {/* The dialog is named by the comparison's visible heading, so sighted and
                screen-reader users get the same title; the sr-only title keeps
                Radix's required DialogTitle in place. */}
            <DialogContent aria-labelledby={comparisonHeadingId} className="max-h-[calc(100dvh-2rem)] w-[min(72rem,calc(100vw-2rem))] max-w-none overflow-y-auto overscroll-contain rounded-2xl p-4 pt-12 sm:p-4 sm:pt-12" data-testid="plan-offer-dialog">
                <DialogTitle className="sr-only">Compare membership plans</DialogTitle>
                <DialogDescription className="sr-only">Choose a plan and compare what each one includes.</DialogDescription>
                <PlanOfferComparison plans={allPlans} selectedPlanId={chosen} onSelect={setChosen} onClaim={goTo} headingId={comparisonHeadingId} />
            </DialogContent>
        </Dialog>
    );

    // While the full comparison is open, the small card and tab step aside.
    if (!next || !slides.length || stage === "hidden" || expanded) return comparison;

    if (stage === "docked") {
        const pillPlan = slides[Math.min(index, slides.length - 1)];
        const pillOffer = pillPlan.offer ?? null;
        const finalPrice = planMoney(pillOffer?.finalAmount ?? pillPlan.amountDue ?? pillPlan.price, pillPlan.currency);
        const originalPrice = pillOffer ? planMoney(pillPlan.amountDue ?? pillPlan.price, pillPlan.currency) : null;
        return (
            <>
                <button
                    type="button"
                    onClick={() => { setPaused(false); setStage("open"); dockIn(visibleMs); }}
                    onMouseEnter={() => setPaused(true)}
                    onMouseLeave={() => setPaused(false)}
                    onFocus={() => setPaused(true)}
                    onBlur={() => setPaused(false)}
                    aria-label={`Open plan recommendation: ${pillPlan.name}, ${pillPlan.purchasable ? `${finalPrice}${pillOffer ? ` after ${offerShortLabel(pillOffer)}` : ""}` : "pricing on request"}`}
                    data-plan-promotion=""
                    data-testid="plan-suggestion-tab"
                    data-plan={pillPlan.planId}
                    className={cn(styles.glass, styles.tab, "group fixed bottom-[calc(1rem+var(--pk-bottom-dock,0px))] right-4 z-[80] flex w-80 max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full py-2 pl-1.5 pr-3.5 text-left text-[#1b1a17] transition-transform hover:-translate-y-0.5 dark:text-[#f3eee3]")}
                >
                    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1b1a17] text-[#e2c886] dark:bg-[#cda851] dark:text-[#1b1a17]">
                        {pillOffer ? <Ticket className="h-4 w-4" aria-hidden="true" /> : <Crown className="h-4 w-4" aria-hidden="true" />}
                        <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#fcfaf5] bg-[#cda851] dark:border-[#1b1a17]" aria-hidden="true" />
                    </span>
                    <span key={pillPlan.planId} className={cn(styles.pillDetails, "min-w-0 flex-1")}>
                        <span className="block truncate text-[13px] font-semibold leading-tight">{pillPlan.name}</span>
                        <span className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[11px] leading-tight text-[#6b665c] dark:text-[#bdb5a4]">
                            {pillPlan.purchasable ? <>
                                {originalPrice && <span className="line-through" data-testid="plan-pill-original">{originalPrice}</span>}
                                {pillOffer && <span className="font-semibold text-[#806124] dark:text-[#e2c886]" data-testid="plan-pill-discount">{offerShortLabel(pillOffer)}</span>}
                                <span className="font-semibold text-[#1b1a17] dark:text-[#f3eee3]" data-testid="plan-pill-final">{finalPrice}</span>
                            </> : "Pricing on request"}
                        </span>
                    </span>
                    <ChevronUp className="h-4 w-4 shrink-0 text-[#a8862f] transition-transform group-hover:-translate-y-0.5" aria-hidden="true" />
                </button>
                {comparison}
            </>
        );
    }

    const plan = slides[Math.min(index, slides.length - 1)];
    const planOffer = plan.offer ?? null;
    const credit = Number(plan.upgradeCredit || 0);
    const motion = stage === "toRight" ? styles.toRight : stage === "leaving" ? styles.leaving : styles.card;
    // Value first: what the bundle gives, not that it is an advert.
    const scope = plan.includesAllModules ? "All-Access" : `${plan.modules.length} Module${plan.modules.length === 1 ? "" : "s"}`;
    const community = planCommunityBenefit(plan.features, plan.tier);
    const eyebrow = plan.tier === next.tier ? (next.reason === "UPGRADE" ? `Your next step • ${scope}` : `Recommended Bundle • ${scope}`) : `Also consider • ${scope}`;
    const iconButton = "inline-flex h-7 w-7 items-center justify-center rounded-full text-[#6b665c] transition-colors hover:bg-[#1b1a17]/5 hover:text-[#1b1a17] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a8862f] dark:text-[#bdb5a4] dark:hover:bg-white/10 dark:hover:text-white";

    return (
        <>
            <aside
                role="complementary"
                aria-label="Plan recommendation"
                aria-roledescription="carousel"
                data-plan-promotion=""
                data-testid="plan-suggestion-popup"
                data-state={stage}
                onMouseEnter={() => { clearTimer(); setPaused(true); }}
                onMouseLeave={() => { setPaused(false); if (stage === "open") dockIn(AFTER_HOVER_MS); }}
                onFocus={() => { clearTimer(); setPaused(true); }}
                className={cn(styles.glass, motion, paused && styles.paused, "fixed bottom-[calc(1rem+var(--pk-bottom-dock,0px))] right-4 z-[80] w-[min(22.5rem,calc(100vw-2rem))] max-h-[calc(100dvh-6rem-var(--pk-bottom-dock,0px))] overflow-y-auto overscroll-contain rounded-[22px] text-[#1b1a17] dark:text-[#f3eee3]")}
            >
                <div className={styles.aura} aria-hidden="true" />
                <div className="relative p-4">
                    <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#cda851]/40 bg-[#cda851]/10 px-2 py-0.5 text-[10.5px] font-medium text-[#79643f] dark:text-[#e2c886]">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Picked for you
                        </span>
                        <div className="-mr-1.5 flex items-center">
                            <button type="button" onClick={() => expand(plan)} aria-label="Expand: compare all plans" title="Compare all plans" className={iconButton} data-testid="plan-popup-expand">
                                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button type="button" onClick={dock} aria-label="Minimise plan recommendation" title="Minimise" className={iconButton} data-testid="plan-popup-minimise">
                                <Minus className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button type="button" onClick={dismiss} aria-label="Close plan recommendation" title="Close" className={iconButton}>
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>

                    {/* One short, complete announcement per slide change (only while the visitor is on the card). */}
                    <p className="sr-only" aria-live="polite" aria-atomic="true">{`${plan.name}, plan ${index + 1} of ${slides.length}`}</p>
                    <div key={plan.planId} className={cn(styles.slide, "mt-3 flex gap-3.5")} data-testid="plan-popup-slide" data-plan={plan.planId}>
                        <div className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#141412] p-2.5 ring-1 ring-[#cda851]/30">
                            <Image src="/brand/phantom-king-crown-2026.png" alt="" width={640} height={520} loading="eager" className="h-auto w-full object-contain" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-[11px] font-semibold tracking-[0.02em] text-[#a8862f] dark:text-[#e2c886]" title={eyebrow}>{eyebrow}</p>
                            <p className="mt-0.5 font-serif text-[19px] leading-tight">{plan.name}</p>
                            <p className="mt-1 text-xs text-[#6b665c] dark:text-[#bdb5a4]">{plan.videoCount} videos · lifetime access</p>
                            {community && <p className="mt-1 text-xs font-medium text-[#806124] dark:text-[#e2c886]" data-testid="plan-popup-community">{community}</p>}
                        </div>
                    </div>

                    <div className="mt-3.5 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                            {plan.purchasable ? (
                                <p className="flex flex-wrap items-baseline gap-x-2">
                                    <span className="font-serif text-2xl leading-none">{planMoney(planOffer ? planOffer.finalAmount : plan.amountDue ?? plan.price, plan.currency)}</span>
                                    {planOffer ? <span className="text-xs text-[#6b665c] line-through dark:text-[#bdb5a4]">{planMoney(plan.amountDue ?? plan.price, plan.currency)}</span>
                                        : credit > 0 && plan.price ? <span className="text-xs text-[#6b665c] line-through dark:text-[#bdb5a4]">{planMoney(plan.price, plan.currency)}</span> : null}
                                </p>
                            ) : (
                                <p className="text-xs text-[#6b665c] dark:text-[#bdb5a4]">Pricing on request</p>
                            )}
                            <p className="mt-1 text-[11px] text-[#6b665c] dark:text-[#bdb5a4]">{isGstMarket(plan.currency) ? "One-time · incl. GST" : "One-time payment"}</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => (plan.purchasable ? goTo(plan) : expand(plan))}
                            className={cn(styles.cta, "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[#1b1a17] px-4 text-[13px] font-semibold text-[#fcfaf5] hover:bg-[#2a2824] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8862f] dark:bg-[#cda851] dark:text-[#1b1a17] dark:hover:bg-[#e2c886]")}
                        >
                            {planOffer ? "Claim offer" : plan.purchasable ? `Get ${plan.name}` : "Compare plans"}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                    </div>

                    {planOffer ? (
                        <button type="button" onClick={() => goTo(plan)} aria-label={`Apply ${planOffer.couponCode} to ${plan.name}`} className={cn(styles.ticket, "mt-3 w-full text-left flex items-center gap-2.5 rounded-lg px-3 py-2 text-[#5c4614] dark:text-[#f2dca5]")} data-testid="plan-popup-coupon">
                            <Ticket className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="min-w-0 text-[11.5px] leading-snug">
                                <strong className="block text-[12.5px]">Save {planMoney(planOffer.discountAmount, planOffer.currency)} today</strong>
                                Code <span className="font-mono font-semibold">{planOffer.couponCode}</span> applied at payment · ends {offerEndsLabel(planOffer)}
                            </span>
                        </button>
                    ) : null}

                    {slides.length > 1 ? (
                        <div className="mt-3.5 flex items-center gap-1.5" role="tablist" aria-label="Plans">
                            {slides.map((slide, slideIndex) => (
                                <button
                                    key={slide.planId}
                                    type="button"
                                    role="tab"
                                    aria-selected={slideIndex === index}
                                    aria-label={slide.name}
                                    onClick={() => setIndex(slideIndex)}
                                    className="relative h-1 flex-1 overflow-hidden rounded-full bg-[#1b1a17]/10 dark:bg-white/15"
                                >
                                    {slideIndex < index ? <span className="absolute inset-0 bg-[#cda851]/60" /> : null}
                                    {slideIndex === index ? <span key={`${slide.planId}-${index}`} className={cn(styles.progress, "absolute inset-0 origin-left bg-[#a8862f]")} /> : null}
                                </button>
                            ))}
                        </div>
                    ) : null}
                </div>
            </aside>
            {comparison}
        </>
    );
}
