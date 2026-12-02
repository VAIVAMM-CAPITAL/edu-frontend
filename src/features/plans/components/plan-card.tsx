"use client";
import { planModuleVideos } from "@/features/plans/plans.api";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { offerShortLabel } from "./plan-offer-comparison";
import { formatMoney, MARKETS } from "@/lib/market";
import type { Plan } from "@/features/plans/plans.api";

/** Price in the plan's currency, without decimals for whole amounts ("₹20,000"). */
function planPrice(amount: string, currency: string) {
    const value = Number(amount);
    if (Number.isInteger(value)) {
        try {
            return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
        } catch {
            /* fall through */
        }
    }
    return formatMoney(amount, currency);
}

export function planButtonLabel(plan: Plan) {
    if (plan.owned) return "Your current plan";
    if (!plan.canBuy) return "Included in your plan";
    if (!plan.purchasable) return "Not available in your country";
    return Number(plan.upgradeCredit || 0) > 0 ? (Number(plan.amountDue) === 0 ? "Activate upgrade" : "Upgrade now") : "Buy lifetime access";
}

/** Features shown before "Read more", so every card has the same height. */
const FEATURES_SHOWN = 4;

/**
 * One membership plan in the site's original plan-card style. Colours come
 * only from the theme variables, so the card follows light and dark mode.
 */
export function PlanCard({ plan, highlighted, busy, checkoutBusy, error, onBuy }: { plan: Plan; highlighted: boolean; busy: boolean; checkoutBusy?: boolean; error: string | null; onBuy: () => void }) {
    const [expanded, setExpanded] = useState(false);
    const features = plan.features.slice(0, FEATURES_SHOWN);
    const hidden = Math.max(0, plan.features.length - FEATURES_SHOWN);
    const primaryText = "var(--text-primary, var(--foreground))";
    const secondaryText = "var(--text-secondary, var(--muted-foreground))";
    const accent = "var(--gold-bright, var(--secondary))";
    const compareAt = plan.compareAtPrice && plan.price && Number(plan.compareAtPrice) > Number(plan.price) ? plan.compareAtPrice : null;
    const credit = Number(plan.upgradeCredit || 0);
    const disabled = busy || checkoutBusy || plan.owned || !plan.canBuy || !plan.purchasable;
    const marketName = (MARKETS ?? []).find((m) => m.currency === plan.currency)?.name ?? null;

    return (
        <Card
            className={`relative flex min-w-0 h-full flex-col rounded-xl p-4 hover:shadow-none sm:p-4 ${
                highlighted
                    ? "border-[var(--gold)] bg-[var(--paper-card)] text-[var(--text-primary)] shadow-none"
                    : "border-[var(--fog)] bg-[var(--paper-card)] text-[var(--text-primary)] shadow-none"
            }`}
            aria-labelledby={`plan-${plan.planId}`}
        >
            <p className="text-xs uppercase tracking-[0.22em]" style={{ color: accent }}>
                Level {plan.tier}
                {plan.owned ? " · Your plan" : ""}
            </p>
            <h3 id={`plan-${plan.planId}`} className="mt-3 font-sans font-medium tracking-tight" style={{ fontSize: "clamp(1.5rem, 2.4vw, 2rem)", lineHeight: 1.05 }}>
                {plan.name}
            </h3>
            <p className="mt-3 min-h-[2.5rem] text-sm" style={{ color: secondaryText }}>
                {plan.tagline}
            </p>

            <div className="mt-4">
                {plan.price ? (
                    <>
                        <p className="text-xs uppercase tracking-[0.18em]" style={{ color: secondaryText }}>
                            One-time payment · Lifetime access
                        </p>
                        <p className="mt-2 break-words font-sans font-medium tabular-nums tracking-tight" style={{ fontSize: "clamp(1.75rem, 2.8vw, 2.4rem)", lineHeight: 1.15, overflowWrap: "anywhere", color: accent }} data-testid="plan-price">
                            {planPrice(plan.offer?.finalAmount ?? plan.amountDue ?? plan.price, plan.currency)}
                        </p>
                        {marketName && (
                            <p className="mt-1 text-xs" style={{ color: secondaryText }}>
                                Prices for {marketName}
                            </p>
                        )}
                        {credit > 0 && (
                            <dl className="mt-3 space-y-1 text-xs" style={{ color: secondaryText }}>
                                <div className="flex justify-between gap-3">
                                    <dt>Full plan price</dt>
                                    <dd>{formatMoney(plan.price, plan.currency)}</dd>
                                </div>
                                <div className="flex justify-between gap-3">
                                    <dt>Already paid · credit</dt>
                                    <dd>−{formatMoney(plan.upgradeCredit!, plan.currency)}</dd>
                                </div>
                                <div className="flex justify-between gap-3 font-semibold" style={{ color: primaryText }}>
                                    <dt>{plan.offer ? "Balance before coupon" : "Remaining to pay"}</dt>
                                    <dd>{formatMoney(plan.amountDue ?? plan.price, plan.currency)}</dd>
                                </div>
                            </dl>
                        )}
                        {plan.offer && <p className="mt-2 text-xs" style={{ color: secondaryText }}>Before coupon <span className="line-through">{planPrice(plan.amountDue ?? plan.price, plan.currency)}</span> · Save {planPrice(plan.offer.discountAmount, plan.currency)}</p>}
                        {compareAt && (
                            <p className="mt-2 text-xs uppercase tracking-[0.18em]" style={{ color: secondaryText }}>
                                Listed at <span className="line-through">{planPrice(compareAt, plan.currency)}</span>
                            </p>
                        )}
                        <p className="mt-2 text-xs" style={{ color: secondaryText }}>
                            No monthly or recurring payments.
                        </p>
                    </>
                ) : (
                    <p className="text-sm" style={{ color: secondaryText }}>
                        Pricing for your country is coming soon.
                    </p>
                )}
            </div>

            {plan.offer && plan.canBuy && plan.purchasable ? <button type="button" onClick={onBuy} disabled={!!busy || !!checkoutBusy} className="mt-4 rounded-lg border border-[#cda851]/50 bg-[#cda851]/10 p-3 text-left text-sm" aria-label={`Apply ${plan.offer.couponCode} to ${plan.name}`}>
                <span className="block font-semibold [overflow-wrap:anywhere]">{offerShortLabel(plan.offer)} · {plan.offer.couponCode}</span>
                <span className="text-xs">Apply offer at payment</span>
            </button> : null}

            <ul className="mt-4 space-y-3 text-sm">
                {features.map((feature) => (
                    <li key={feature} className="flex items-center gap-3">
                        <span className="inline-block h-1 w-1 shrink-0 rounded-full bg-[var(--gold)]" />
                        <span style={{ color: primaryText }}>{feature}</span>
                    </li>
                ))}
            </ul>

            {(plan.includesAllModules || plan.modules.length > 0 || plan.videoCount > 0) && (
                <p className="mt-4 text-xs uppercase tracking-[0.18em]" style={{ color: accent }}>
                    {plan.includesAllModules ? "Every video module" : `${plan.modules.length} module${plan.modules.length === 1 ? "" : "s"}`}
                    {plan.videoCount > 0 && ` · ${plan.videoCount} video${plan.videoCount === 1 ? "" : "s"}`}
                </p>
            )}
            <ul className="mt-3 space-y-2 border-t border-[var(--fog)] pt-4 text-sm" data-testid="plan-modules">
                {plan.includesAllModules ? (
                    <li style={{ color: primaryText }}>Every module on the platform, including new ones</li>
                ) : plan.modules.map((module) => (
                    <li key={module.courseId} className="flex items-start justify-between gap-3">
                        <span className="min-w-0 [overflow-wrap:anywhere]" style={{ color: primaryText }}>{module.title}</span>
                        <span className="shrink-0 text-xs" style={{ color: secondaryText }}>{planModuleVideos(module)}</span>
                    </li>
                ))}
            </ul>
            {hidden > 0 && <button
                type="button"
                onClick={() => setExpanded(!expanded)}
                aria-expanded={expanded}
                aria-controls={`plan-details-${plan.planId}`}
                className="mt-3 inline-flex min-h-11 items-center gap-1 self-start text-sm underline-offset-4 hover:underline"
                style={{ color: accent }}
            >
                {expanded ? "Show fewer benefits" : `View ${hidden} more benefits`}
                <ChevronDown size={15} className={expanded ? "rotate-180 transition-transform" : "transition-transform"} aria-hidden="true" />
            </button>}
            <div id={`plan-details-${plan.planId}`} hidden={!expanded}>
                <ul className="mt-3 space-y-3 text-sm">
                    {plan.features.slice(FEATURES_SHOWN).map(feature => <li key={feature} className="flex items-start gap-3" style={{ color: primaryText }}><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--gold)]" aria-hidden="true" />{feature}</li>)}
                </ul>
            </div>

            {/* Pushes the button to the bottom so every card lines up. */}
            <div className="flex-1" />

            <div className="mt-4">
                <Button
                    type="button"
                    size="lg"
                    variant={highlighted ? "default" : "outline"}
                    className={`h-11 w-full rounded-full ${highlighted ? "" : "border-[var(--gold)] bg-transparent text-[var(--text-primary)] hover:bg-[var(--gold)] hover:text-[var(--ink)]"}`}
                    onClick={onBuy}
                    disabled={disabled}
                >
                    {busy ? "Opening payment…" : planButtonLabel(plan)}
                </Button>
                {error && (
                    <p role="alert" className="mt-2 text-xs" style={{ color: secondaryText }}>
                        {error}
                    </p>
                )}
            </div>
        </Card>
    );
}
