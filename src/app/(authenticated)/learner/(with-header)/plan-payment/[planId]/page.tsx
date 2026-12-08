"use client";

import Link from "next/link";
import { isGstMarket } from "@/lib/gst";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, Crown, Lock, ShieldCheck, Tag, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { CouponApplied } from "@/features/coupons/components/coupon-applied";
import { continueToPayment } from "@/features/payments/continue-to-payment";
import { planModuleVideos, startPlanCheckout, usePlanQuote } from "@/features/plans/plans.api";
import { planMoney } from "@/features/plans/components/plan-offer-comparison";
import { formatMoney } from "@/lib/market";

/**
 * Plan payment page. Every plan purchase passes through here.
 * A coupon may arrive in the address (?coupon=) from a plan offer
 * and is applied automatically; learners can also type one, or remove it.
 */
export default function PlanPaymentPage({ params }: { params: Promise<{ planId: string }> }) {
    const { planId } = use(params);
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const carried = searchParams.get("coupon")?.trim().toUpperCase() || null;
    const [code, setCode] = useState<string | null>(carried);
    const [typed, setTyped] = useState("");
    const [paying, setPaying] = useState(false);
    const [couponNotice, setCouponNotice] = useState<string | null>(null);
    const [payError, setPayError] = useState<string | null>(null);
    const lock = useRef(false);
    const quote = usePlanQuote(planId, code);
    const data = quote.data;
    const coupon = data?.coupon ?? null;
    const applied = coupon?.valid ? coupon : null;
    const auto = !!carried && code === carried;

    const clearCarriedCoupon = useCallback(() => {
        if (!searchParams.has("coupon")) return;
        const params = new URLSearchParams(searchParams.toString());
        params.delete("coupon");
        router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
    }, [pathname, router, searchParams]);
    const removeCoupon = useCallback((notice: string | null = null) => {
        setCode(null);
        setTyped("");
        setPayError(null);
        setCouponNotice(notice);
        clearCarriedCoupon();
    }, [clearCarriedCoupon]);

    // A rejected coupon is explained and removed; it must never block the undiscounted order.
    const reported = useRef<string | null>(null);
    const wasApplied = useRef<string | null>(null);
    useEffect(() => {
        if (coupon?.valid) {
            wasApplied.current = coupon.couponCode;
            return;
        }
        if (!code || !coupon || reported.current === coupon.couponCode) return;
        reported.current = coupon.couponCode;
        if (wasApplied.current === coupon.couponCode) toast.error(`${coupon.couponCode}: ${coupon.message ?? "This coupon is no longer available."} The price has been updated.`);
        else if (auto) toast.message(`Offer ${coupon.couponCode} could not be applied: ${coupon.message ?? "it is no longer available"}`);
        wasApplied.current = null;
        removeCoupon(`${coupon.couponCode}: ${coupon.message ?? "This coupon is no longer available."} It has been removed. You can pay the total shown without a coupon.`);
    }, [coupon, auto, code, removeCoupon]);

    // Re-check with the server at the exact moment the applied coupon ends.
    // Counted from when the server answered, using the seconds it reported, so a
    // device clock that is off cannot delay the re-check (falls back to endsAt).
    const refetchQuote = quote.refetch;
    const quotedAt = quote.dataUpdatedAt;
    useEffect(() => {
        if (!applied?.endsAt) return;
        const endsAt = applied.endsInSeconds !== undefined ? quotedAt + applied.endsInSeconds * 1000 : new Date(applied.endsAt).getTime();
        const wait = endsAt - Date.now();
        if (!(wait < 24 * 60 * 60 * 1000)) return;
        const timer = window.setTimeout(() => void refetchQuote(), Math.max(0, wait) + 500);
        return () => window.clearTimeout(timer);
    }, [applied?.endsAt, applied?.endsInSeconds, quotedAt, refetchQuote]);

    const apply = (event: React.FormEvent) => {
        event.preventDefault();
        const next = typed.trim().toUpperCase();
        if (!next) return;
        reported.current = null;
        setCouponNotice(null);
        setPayError(null);
        clearCarriedCoupon();
        // Same code again: ask the server again rather than reuse the last answer.
        if (next === code) void quote.refetch();
        else setCode(next);
    };

    const pay = async () => {
        if (lock.current || !data) return;
        lock.current = true;
        setPaying(true);
        setPayError(null);
        try {
            // Final check right before paying: the coupon and the price are confirmed by the server now.
            const checked = await quote.refetch();
            const fresh = checked.data;
            if (checked.isError || !fresh) throw new Error("The price could not be confirmed. Please try again.");
            if (code && !fresh.coupon?.valid) {
                removeCoupon(`${fresh.coupon?.couponCode ?? code}: ${fresh.coupon?.message ?? "This coupon can no longer be used."} It has been removed. Review the total shown before paying without a coupon.`);
            }
            // Never open a gateway for a higher/different total than the learner just approved.
            if (fresh.currency !== data.currency || Number(fresh.amountDue) !== Number(data.amountDue)) {
                setPayError("Your total has changed. Review the updated amount, then select Pay again.");
                return;
            }
            const payment = await startPlanCheckout(planId, fresh.coupon?.valid ? fresh.coupon.couponCode : null);
            if ((await continueToPayment(payment)) === "cancelled") setPayError("Payment was cancelled. You can try again when you are ready.");
        } catch (error) {
            setPayError((error as { response?: { data?: { message?: string } } })?.response?.data?.message ?? (error instanceof Error ? error.message : "The payment could not be started. Please try again."));
            void quote.refetch();
        } finally {
            lock.current = false;
            setPaying(false);
        }
    };

    if (quote.isLoading) {
        return (
            <LearningSurface>
                <PageLoader label="Preparing your plan payment" />
            </LearningSurface>
        );
    }

    // The server's answer decides. A lost connection while re-checking keeps the
    // price already on screen (paying re-checks it first) with a short notice.
    const serverRefused = !!(quote.error as { response?: unknown } | null)?.response;
    const offline = quote.isError && !serverRefused && !!data;
    if (!data || (quote.isError && serverRefused)) {
        const message = (quote.error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;
        return (
            <LearningSurface>
                <LearningPageHeader eyebrow="Plan payment" title="This plan cannot be bought right now" />
                <Panel className="p-4">
                    <p role="alert" className="text-sm text-[var(--ls-ink)]">{message ?? "The plan could not be loaded. Please try again."}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => void quote.refetch()}>Try again</Button>
                        <Button asChild variant="ghost"><Link href="/#chapter-plans">See all plans</Link></Button>
                    </div>
                </Panel>
            </LearningSurface>
        );
    }

    const { plan, currency } = data;
    const credit = Number(data.upgradeCredit);
    const gst = data.gst;

    return (
        <LearningSurface>
            <LearningPageHeader
                eyebrow={<Link href="/#chapter-plans" className="hover:underline">Membership plans</Link>}
                title={data.currentPlan ? `Upgrade to ${plan.name}` : `Get the ${plan.name} plan`}
                description={isGstMarket(currency) ? "One payment, lifetime access. Prices include GST." : "One payment, lifetime access."}
            />
            <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start xl:gap-4">
                <aside aria-label="Payment summary" className="mb-4 xl:col-start-2 xl:row-start-1 xl:mb-0 xl:sticky xl:top-24" data-testid="plan-payment-summary">
                    <Panel className="p-4">
                        <h2 className="text-base font-semibold text-[var(--ls-ink)]">Payment summary</h2>
                        <dl className="mt-3 space-y-2 text-sm">
                            <div className="flex justify-between gap-3"><dt className="min-w-0 [overflow-wrap:anywhere] text-[var(--ls-ink-quiet)]">{plan.name} plan</dt><dd className="ls-nums shrink-0 whitespace-nowrap font-medium text-[var(--ls-ink)]">{formatMoney(data.price, currency)}</dd></div>
                            {credit > 0 ? (
                                <div className="flex justify-between gap-3"><dt className="min-w-0 [overflow-wrap:anywhere] text-[var(--ls-ink-quiet)]">Already paid · credit</dt><dd className="ls-nums shrink-0 whitespace-nowrap font-medium text-[var(--ls-ok)]">−{formatMoney(data.upgradeCredit, currency)}</dd></div>
                            ) : null}
                            {credit > 0 && data.creditedPurchases?.length ? (
                                <div className="space-y-1 border-t border-[var(--ls-divider)] pt-2" data-testid="credited-purchases">
                                    {data.creditedPurchases.map(item => <div key={item.paymentId} className="flex justify-between gap-3 text-xs"><dt className="min-w-0 [overflow-wrap:anywhere] text-[var(--ls-ink-quiet)]">{item.title}</dt><dd className="ls-nums shrink-0 whitespace-nowrap text-[var(--ls-ok)]">−{formatMoney(item.amount, currency)}</dd></div>)}
                                </div>
                            ) : null}
                            {applied ? (
                                <div className="flex justify-between gap-3"><dt className="min-w-0 [overflow-wrap:anywhere] text-[var(--ls-ink-quiet)]">Coupon {applied.couponCode}{applied.discountType === "PERCENTAGE" ? ` (${Number(applied.discountValue)}%)` : ""}</dt><dd className="ls-nums shrink-0 whitespace-nowrap font-medium text-[var(--ls-ok)]">−{formatMoney(applied.discountAmount, currency)}</dd></div>
                            ) : null}
                            {gst?.applies ? (
                                <div className="space-y-1 border-t border-[var(--ls-divider)] pt-2 text-xs text-[var(--ls-ink-quiet)]">
                                    <div className="flex justify-between gap-3"><dt className="min-w-0">Taxable value</dt><dd className="ls-nums shrink-0 whitespace-nowrap">{formatMoney(gst.taxableValue, currency)}</dd></div>
                                    {Number(gst.cgst) > 0 ? <div className="flex justify-between gap-3"><dt className="min-w-0">CGST @ {gst.ratePercent / 2}%</dt><dd className="ls-nums shrink-0 whitespace-nowrap">{formatMoney(gst.cgst, currency)}</dd></div> : null}
                                    {Number(gst.sgst) > 0 ? <div className="flex justify-between gap-3"><dt className="min-w-0">SGST @ {gst.ratePercent / 2}%</dt><dd className="ls-nums shrink-0 whitespace-nowrap">{formatMoney(gst.sgst, currency)}</dd></div> : null}
                                    {Number(gst.igst) > 0 ? <div className="flex justify-between gap-3"><dt className="min-w-0">IGST @ {gst.ratePercent}%</dt><dd className="ls-nums shrink-0 whitespace-nowrap">{formatMoney(gst.igst, currency)}</dd></div> : null}
                                </div>
                            ) : null}
                            <div className="flex justify-between gap-3 border-t border-[var(--ls-divider)] pt-2">
                                <dt className="min-w-0 [overflow-wrap:anywhere] font-semibold text-[var(--ls-ink)]">Total payable</dt>
                                <dd className="ls-nums shrink-0 whitespace-nowrap text-lg font-semibold text-[var(--ls-ink)]" data-testid="plan-amount-due">{formatMoney(data.amountDue, currency)}</dd>
                            </div>
                            {gst?.applies ? <p className="text-right text-xs text-[var(--ls-ink-quiet)]">Inclusive of GST (SAC {gst.sac})</p> : null}
                        </dl>
                        {offline ? (
                            <p role="status" className="mt-3 text-xs text-[var(--ls-ink-quiet)]">
                                Connection lost while updating the price. It is checked again before you pay.{" "}
                                <button type="button" className="font-medium underline" onClick={() => void quote.refetch()}>Retry now</button>
                            </p>
                        ) : null}

                        <div className="mt-4 space-y-2 border-t border-[var(--ls-divider)] pt-3">
                            {applied ? (
                                <>
                                    {auto ? (
                                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ls-ok)]"><Check className="h-3.5 w-3.5" aria-hidden="true" />Offer applied automatically</p>
                                    ) : null}
                                    <CouponApplied key={applied.couponCode} code={applied.couponCode} discountType={applied.discountType} discountValue={applied.discountValue} savings={applied.discountAmount} currency={currency} />
                                    <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => { removeCoupon(); reported.current = null; }}>
                                        <X className="h-3.5 w-3.5" aria-hidden="true" />Remove coupon
                                    </Button>
                                </>
                            ) : (
                                <form onSubmit={apply} className="space-y-2">
                                    <label htmlFor="plan-coupon" className="text-sm font-medium text-[var(--ls-ink)]">Have a coupon?</label>
                                    <div className="flex gap-2">
                                        <Input id="plan-coupon" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="Enter code" autoComplete="off" className="h-10 font-mono uppercase" aria-describedby={couponNotice ? "plan-coupon-notice" : undefined} />
                                        <Button type="submit" variant="outline" disabled={!typed.trim() || quote.isFetching} className="gap-1.5"><Tag className="h-4 w-4" aria-hidden="true" />Apply</Button>
                                    </div>

                                </form>
                            )}
                            {couponNotice ? <p id="plan-coupon-notice" role="status" className="text-xs leading-relaxed text-[var(--ls-ink-quiet)]">{couponNotice}</p> : null}
                        </div>

                        <Button size="lg" className="mt-4 h-12 w-full gap-2 text-base" disabled={paying || quote.isFetching} onClick={() => void pay()} data-testid="plan-pay">
                            <Lock className="h-4 w-4" aria-hidden="true" />
                            {paying ? "Opening secure payment…" : Number(data.amountDue) === 0 ? "Activate plan" : `Pay ${planMoney(data.amountDue, currency)}`}
                        </Button>
                        {payError ? <p role="alert" className="mt-2 text-sm text-[var(--ls-risk)]">{payError}</p> : null}
                        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[var(--ls-ink-quiet)]"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Secure checkout. Your plan unlocks as soon as the payment is confirmed, and the invoice appears in My payments.</p>
                    </Panel>
                </aside>

                <div className="min-w-0 space-y-4 xl:col-start-1 xl:row-start-1">
                    <Panel className="p-4 sm:p-4">
                        <div className="flex items-start gap-3">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#cda851]/15 text-[#a8862f]"><Crown className="h-5 w-5" aria-hidden="true" /></span>
                            <div className="min-w-0">
                                <h2 className="text-lg font-semibold text-[var(--ls-ink)]">{plan.name}</h2>
                                {plan.tagline ? <p className="mt-0.5 text-sm text-[var(--ls-ink-quiet)]">{plan.tagline}</p> : null}
                                <p className="ls-nums mt-1 text-sm text-[var(--ls-ink-quiet)]">{plan.includesAllModules ? `Every module, now and in future · ${plan.videoCount} videos` : `${plan.videoCount} videos from ${plan.modules.length} module${plan.modules.length === 1 ? "" : "s"}`} · lifetime access</p>
                            </div>
                        </div>
                        {plan.features.length ? (
                            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                                {plan.features.map((feature) => (
                                    <li key={feature} className="flex items-start gap-2 text-sm text-[var(--ls-ink)]"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ls-ok)]" aria-hidden="true" />{feature}</li>
                                ))}
                            </ul>
                        ) : null}
                    </Panel>
                    <Panel className="p-4 sm:p-4">
                        <h2 className="text-base font-semibold text-[var(--ls-ink)]">Modules in this plan</h2>
                        <p className="mt-2 text-sm text-[var(--ls-ink-quiet)]">Your existing access stays unlocked. Eligible earlier payments are deducted in the payment summary.</p>
                        <ul className="mt-3 divide-y divide-[var(--ls-divider)]">
                            {plan.modules.map((module) => (
                                <li key={module.courseId} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                                    <span className="min-w-0 text-[var(--ls-ink)] [overflow-wrap:anywhere]">{module.title}</span>
                                    <span className="ls-nums shrink-0 text-right text-xs text-[var(--ls-ink-quiet)]">{planModuleVideos(module)}{module.alreadyOwnedVideos ? <><br /><span className="text-[var(--ls-ok)]">{module.alreadyOwnedVideos} already owned · {Math.max(0, module.videoCount - module.alreadyOwnedVideos)} new</span></> : null}</span>
                                </li>
                            ))}
                        </ul>
                        {data.submodules?.some(section => section.alreadyOwned) ? <div className="mt-4 border-t border-[var(--ls-divider)] pt-3" data-testid="plan-existing-access">
                            <h3 className="text-sm font-semibold">Submodules in this plan</h3>
                            <ul className="mt-2 space-y-2">{data.submodules.map(section => <li key={section.sectionId} className="flex items-start justify-between gap-3 text-xs"><span className="min-w-0 [overflow-wrap:anywhere]">{section.moduleTitle} · {section.title}<span className="block text-[var(--ls-ink-quiet)]">{section.videoCount} videos</span></span><span className={section.alreadyOwned ? "shrink-0 text-[var(--ls-ok)]" : "shrink-0 text-[var(--ls-ink-quiet)]"}>{section.alreadyOwned ? "Already owned" : "New access"}</span></li>)}</ul>
                        </div> : null}
                        {plan.includesAllModules ? <p className="mt-3 text-xs text-[var(--ls-ink-quiet)]">Modules added later join this plan automatically.</p> : null}
                    </Panel>
                </div>
            </div>
        </LearningSurface>
    );
}
