"use client";

import { Check, Minus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatMoney, MARKETS } from "@/lib/market";
import type { CouponOffer, Plan } from "@/features/plans/plans.api";
import { planCommunityBenefit } from "../plan-community";

/** Flags belong to comparison prices only, using the price's billing currency. */
function PriceFlag({ currency }: { currency: string }) {
    const market = MARKETS.find(market => market.currency === currency);
    return market ? <span role="img" aria-label={market.name} title={market.name} className="shrink-0 font-normal" data-testid="comparison-price-flag">{market.flag}</span> : null;
}

/** "₹20,000" for whole amounts, two decimals otherwise. */
export function planMoney(amount: string | number | null | undefined, currency: string) {
    if (amount === null || amount === undefined) return "";
    const value = Number(amount);
    if (Number.isInteger(value)) {
        try {
            return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
        } catch {
            /* fall through */
        }
    }
    return formatMoney(String(amount), currency);
}

export const offerEndsLabel = (offer: CouponOffer) =>
    new Date(offer.endsAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });

/** "20% off" or "₹500 off". */
export const offerShortLabel = (offer: CouponOffer) =>
    offer.discountType === "PERCENTAGE" ? `${Number(offer.discountValue)}% off` : `${planMoney(offer.discountAmount, offer.currency)} off`;

type Cell = boolean | string | number;
interface Row {
    label: string;
    hint?: string;
    values: Cell[];
    group?: string;
}

/** Benefit rows, read from the plans themselves. */
function benefitRows(plans: Plan[]): Row[] {
    const modules = [...new Map(plans.flatMap((plan) => plan.modules).map((module) => [module.courseId, module])).values()];
    // Whole module: a tick. Part of it: "8/22 videos". Not included: a dash.
    const has = (plan: Plan, courseId: string): Cell => {
        if (plan.includesAllModules) return true;
        const part = plan.modules.find((item) => item.courseId === courseId);
        if (!part) return false;
        return part.complete === false && part.totalVideos && part.totalVideos > part.videoCount ? `${part.videoCount}/${part.totalVideos} videos` : true;
    };
    return [
        { label: "Modules included", values: plans.map((plan) => (plan.includesAllModules ? "All" : plan.modules.length)) },
        { label: "Video lessons", values: plans.map((plan) => plan.videoCount) },
        ...modules.map((module, index) => ({ label: module.title, group: index === 0 ? "Modules" : undefined, values: plans.map((plan) => has(plan, module.courseId)) })),
        { label: "Modules added in future", hint: "New modules join your plan at no extra cost", values: plans.map((plan) => plan.includesAllModules) },
        { label: "Telegram Community Access", values: plans.map(plan => planCommunityBenefit(plan.features, plan.tier) !== null) },
        { label: "VIP Telegram Community Access", values: plans.map(plan => planCommunityBenefit(plan.features, plan.tier) === "VIP Telegram Community Access") },
        { label: "Plan completion certificate", values: plans.map(() => true) },
        { label: "Lifetime access · one-time payment", values: plans.map(() => true) },
    ];
}

function CellValue({ value, highlighted }: { value: Cell; highlighted: boolean }) {
    if (value === true) return <Check className={cn("mx-auto h-4 w-4", highlighted ? "text-[#a8862f]" : "text-foreground")} aria-label="Included" />;
    if (value === false) return <Minus className="mx-auto h-4 w-4 text-muted-foreground/60" aria-label="Not included" />;
    return <span className={cn("font-semibold tabular-nums", highlighted && "text-[#a8862f]")}>{value}</span>;
}

/** The benefits table: one column per plan, the selected plan's column highlighted. */
export function PlanBenefitsTable({ plans, selectedPlanId, onSelect, className }: { plans: Plan[]; selectedPlanId: string | null; onSelect?: (planId: string) => void; className?: string }) {
    const rows = benefitRows(plans);
    const price = (plan: Plan) => (plan.purchasable && plan.price ? planMoney(plan.offer?.finalAmount ?? plan.amountDue ?? plan.price, plan.currency) : "Not on sale");
    return (
        <div role="region" aria-label="Plan comparison; scroll sideways on small screens" tabIndex={0} className={cn("min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-border max-sm:bg-card focus-visible:outline-2 focus-visible:outline-ring", className)} data-testid="plan-benefits-table">
            <table className="w-full min-w-[460px] table-fixed border-collapse text-sm sm:min-w-[560px]">
                <caption className="sr-only">What each Phantom King plan includes</caption>
                <thead>
                    <tr>
                        <th scope="col" className="w-[124px] py-3 pl-3 pr-2 text-left font-semibold text-foreground max-sm:sticky max-sm:left-0 max-sm:z-10 max-sm:bg-card sm:w-auto sm:pl-4 sm:pr-3">Premium benefits</th>
                        {plans.map((plan) => {
                            const active = plan.planId === selectedPlanId;
                            return (
                                <th key={plan.planId} scope="col" className={cn("px-2 py-3 sm:w-[20%] break-words text-center align-bottom", active && "rounded-t-xl border-x-2 border-t-2 border-[#cda851] bg-[#cda851]/10")}>
                                    {onSelect ? <label className={cn("block w-full cursor-pointer font-semibold hover:underline", active ? "text-[#a8862f]" : "text-foreground")}>
                                        <input type="radio" name="comparison-membership-plan" value={plan.planId} checked={active} onChange={() => onSelect(plan.planId)} className="mr-1 accent-[#a8862f]" />
                                        {plan.name}
                                    </label> : <span className="block w-full font-semibold">{plan.name}</span>}
                                    <span className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 text-xs font-normal text-muted-foreground">{plan.purchasable && plan.price ? <PriceFlag currency={plan.currency} /> : null}{price(plan)}</span>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, index) => (
                        <tr key={`${row.label}-${index}`} className={index % 2 === 1 ? "bg-muted/50" : undefined}>
                            <th scope="row" className={cn("py-2.5 pl-3 pr-2 break-words text-left font-normal text-foreground max-sm:sticky max-sm:left-0 max-sm:z-10 sm:pl-4 sm:pr-3", index % 2 === 1 ? "max-sm:bg-muted" : "max-sm:bg-card")}>
                                {row.group ? <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{row.group}</span> : null}
                                {row.label}
                                {row.hint ? <span className="block text-xs text-muted-foreground">{row.hint}</span> : null}
                            </th>
                            {row.values.map((value, column) => {
                                const active = plans[column].planId === selectedPlanId;
                                const last = index === rows.length - 1;
                                return (
                                    <td key={plans[column].planId} className={cn("break-words px-2 py-2.5 text-center", active && "border-x-2 border-[#cda851] bg-[#cda851]/10", active && last && "rounded-b-xl border-b-2")}>
                                        <CellValue value={value} highlighted={active} />
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/**
 * Choose a plan (left) and compare what each includes (right), in the style
 * of a "limited time offer" sheet, with independent offers on each eligible plan.
 */
export function PlanOfferComparison({
    plans,
    selectedPlanId,
    onSelect,
    onClaim,
    busy = false,
    error,
    headingId,
}: {
    plans: Plan[];
    selectedPlanId: string | null;
    onSelect: (planId: string) => void;
    onClaim: (plan: Plan) => void;
    busy?: boolean;
    error?: string | null;
    headingId?: string;
}) {
    const selected = plans.find((plan) => plan.planId === selectedPlanId) ?? null;
    const offerPlan = selected?.offer ? selected : plans.find((plan) => plan.canBuy && plan.offer) ?? null;
    const offer = offerPlan?.offer ?? null;
    const offerSelected = !!selected?.offer;
    const buyable = (plan: Plan) => plan.canBuy && plan.purchasable;

    return (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.6fr)] lg:items-start">
            <div className="min-w-0 break-words">
                {offer && offerPlan ? (
                    <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#b42318] px-2.5 py-1 text-[11px] font-semibold text-white">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Limited time offer
                        </span>
                        <h2 id={headingId} className="mt-3 text-2xl font-semibold leading-tight text-foreground sm:text-3xl">
                            Save <span className="text-[#a8862f]">{planMoney(offer.discountAmount, offer.currency)}</span> on {offerPlan.name}
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            {offerPlan.name} for <strong className="text-foreground">{planMoney(offer.finalAmount, offer.currency)}</strong> instead of {planMoney(offerPlan.amountDue ?? offerPlan.price, offerPlan.currency)}. Code <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground">{offer.couponCode}</span> is applied for you at payment.
                        </p>
                    </>
                ) : (
                    <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#cda851]/15 px-2.5 py-1 text-[11px] font-semibold text-[#a8862f]">Membership plans</span>
                        <h2 id={headingId} className="mt-3 text-2xl font-semibold leading-tight text-foreground sm:text-3xl">Choose your plan</h2>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">One payment, lifetime access. Prices include GST.</p>
                    </>
                )}

                <fieldset className="mt-4">
                    <legend className="text-sm font-semibold text-foreground">Choose your plan</legend>
                    <div className="mt-3 space-y-3">
                        {plans.map((plan) => {
                            const active = plan.planId === selectedPlanId;
                            const available = buyable(plan);
                            const planOffer = plan.offer ?? null;
                            const isOffer = !!planOffer && available;
                            return (
                                <label
                                    key={plan.planId}
                                    className={cn(
                                        "grid min-w-0 grid-cols-[16px_minmax(0,1fr)] cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors",
                                        active ? "border-2 border-[#cda851] bg-[#cda851]/5" : "border-border hover:border-[#cda851]/60",
                                        !available && "cursor-not-allowed opacity-60",
                                    )}
                                >
                                    <input type="radio" name="plan-choice" value={plan.planId} checked={active} disabled={!available} onChange={() => onSelect(plan.planId)} className="mt-1 h-4 w-4 accent-[#a8862f]" />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                                            <span className="font-semibold text-foreground">{plan.name}</span>
                                            {isOffer ? <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-[#b42318] px-2 py-0.5 text-[11px] font-semibold leading-4 text-white" data-testid="plan-choice-discount">{offerShortLabel(planOffer!)}</span> : null}
                                        </span>
                                        <span className="mt-0.5 block text-xs text-muted-foreground">
                                            {plan.owned ? "Your current plan" : !plan.canBuy ? "Included in your plan" : !plan.purchasable ? "Not on sale in your country yet" : plan.includesAllModules ? "Every module, now and in future" : `${plan.modules.length} module${plan.modules.length === 1 ? "" : "s"} · ${plan.videoCount} videos`}
                                        </span>
                                        {isOffer ? <span className="mt-1 block font-mono text-xs font-semibold text-[#a8862f]">{planOffer!.couponCode} · applied at payment</span> : null}
                                    </span>
                                    <span className="col-start-2 min-w-0 break-words text-left text-sm font-semibold tabular-nums text-foreground">
                                        {available ? (
                                            <span className="inline-flex items-start gap-1.5">
                                                <PriceFlag currency={plan.currency} />
                                                <span>
                                                    {isOffer ? <>
                                                        {planMoney(planOffer!.finalAmount, planOffer!.currency)}
                                                        <span className="block text-xs font-normal text-muted-foreground line-through">{planMoney(plan.amountDue ?? plan.price, plan.currency)}</span>
                                                    </> : planMoney(plan.amountDue ?? plan.price, plan.currency)}
                                                </span>
                                            </span>
                                        ) : null}
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                </fieldset>

                <Button type="button" size="lg" className="mt-4 h-12 w-full rounded-xl bg-[#1b1a17] text-base text-white hover:bg-[#302e2a] dark:bg-[#cda851] dark:text-[#1b1a17] dark:hover:bg-[#e2c886]" disabled={!selected || !buyable(selected) || busy} onClick={() => selected && onClaim(selected)}>
                    {busy ? "Opening payment…" : offerSelected ? "Claim offer" : selected ? `Continue with ${selected.name}` : "Choose a plan"}
                </Button>
                {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
                {offer && offerPlan ? <p className="mt-3 text-center text-xs text-muted-foreground">Offer ends {offerEndsLabel(offer)}.</p> : null}
            </div>

            <PlanBenefitsTable plans={plans} selectedPlanId={selectedPlanId} onSelect={(planId) => { const plan = plans.find((item) => item.planId === planId); if (plan && buyable(plan)) onSelect(planId); }} />
        </div>
    );
}
