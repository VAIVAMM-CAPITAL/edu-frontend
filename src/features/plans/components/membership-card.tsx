"use client";

import Link from "next/link";
import { ArrowRight, Crown, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/learning/learning-surface";
import { formatMoney } from "@/lib/market";
import { paymentItemLabel, useMyPayments, useNextPlanSuggestion, usePlans } from "@/features/plans/plans.api";

const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });

/** The learner's plan badge, e.g. "King's Circle member". Nothing without a plan. */
export function PlanMemberBadge({ className = "" }: { className?: string }) {
    const { data } = usePlans();
    const plan = data?.currentPlan;
    if (!plan) return null;
    return (
        <span
            data-testid="plan-member-badge"
            title={`You are on the ${plan.name} plan`}
            className={`inline-flex items-center gap-1 rounded-full border border-[var(--ls-accent,#b8923a)] bg-[var(--ls-accent-tint,#f4efe4)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ls-accent-ink,#79643f)] ${className}`}
        >
            <Crown className="h-3 w-3" aria-hidden="true" />
            {plan.name} member
        </span>
    );
}

/**
 * Dashboard card: the learner's current plan, how they got it (new or
 * upgraded, with dates and amounts) and the next plan up.
 */
export function MembershipCard() {
    const plans = usePlans();
    const payments = useMyPayments();
    const next = useNextPlanSuggestion();
    const current = plans.data?.currentPlan ?? null;
    const planPayments = (payments.data ?? []).filter((payment) => payment.itemType === "PLAN" && payment.status === "COMPLETED");
    const joined = current ? planPayments.find((payment) => payment.planId === current.planId) : undefined;

    if (plans.isLoading) return null;
    return (
        <Panel className="p-4" data-testid="membership-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ls-accent-tint)] text-[var(--ls-accent)]">
                        <Crown className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs uppercase tracking-wider text-[var(--ls-ink-quiet)]">Your membership</p>
                        {current ? (
                            <>
                                <p className="text-lg font-semibold">{current.name}</p>
                                <p className="text-sm text-[var(--ls-ink-quiet)]">
                                    Lifetime access
                                    {joined ? ` · since ${day(joined.createdAt)}` : ""}
                                    {joined?.upgradedFromPlanName ? ` · upgraded from ${joined.upgradedFromPlanName}` : ""}
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="text-lg font-semibold">No plan yet</p>
                                <p className="text-sm text-[var(--ls-ink-quiet)]">You are learning with single modules. A plan opens a whole set of modules at once.</p>
                            </>
                        )}
                    </div>
                </div>
                <div className="flex flex-wrap gap-2">
                    {next.data && (
                        <Button asChild size="sm" className="gap-1">
                            <Link href="/#chapter-plans">
                                {current ? `Upgrade to ${next.data.name}` : `Get ${next.data.name}`} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </Button>
                    )}
                    <Button asChild size="sm" variant="outline" className="gap-1">
                        <Link href="/learner/payments">
                            <Receipt className="h-4 w-4" aria-hidden="true" /> My payments
                        </Link>
                    </Button>
                </div>
            </div>
            {planPayments.length > 0 && (
                <ol className="mt-4 space-y-2 border-t border-[var(--ls-divider)] pt-4 text-sm">
                    {planPayments.map((payment) => (
                        <li key={payment.paymentId} className="flex flex-wrap items-center justify-between gap-2">
                            <span>{paymentItemLabel(payment)}</span>
                            <span className="text-xs text-[var(--ls-ink-quiet)]">
                                {formatMoney(payment.amount, payment.currency)}
                                {Number(payment.upgradeCredit || 0) > 0 ? ` (after ${formatMoney(payment.upgradeCredit!, payment.currency)} credit)` : ""} · {day(payment.createdAt)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </Panel>
    );
}
