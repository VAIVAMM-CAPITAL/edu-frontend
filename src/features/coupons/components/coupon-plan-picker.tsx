"use client";

import { useAdminPlans } from "@/features/plans/plans.api";

/** Picks the membership plans a coupon works for. Coupons are for plans only. */
export function CouponPlanPicker({ value, onChange, disabled }: { value: string[]; onChange: (planIds: string[]) => void; disabled?: boolean }) {
    const plans = useAdminPlans();
    const active = (plans.data?.data ?? []).filter((plan) => plan.isActive).sort((a, b) => a.tier - b.tier);
    const toggle = (planId: string) => onChange(value.includes(planId) ? value.filter((id) => id !== planId) : [...value, planId]);
    return (
        <div className="flex min-h-[60px] flex-wrap gap-2 rounded-md border p-3" role="group" aria-label="Plans" data-testid="coupon-plans">
            {active.length > 1 && (
                <button type="button" disabled={disabled} aria-pressed={active.every((plan) => value.includes(plan.planId))} onClick={() => onChange(active.every((plan) => value.includes(plan.planId)) ? [] : active.map((plan) => plan.planId))}
                    className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 ${active.every((plan) => value.includes(plan.planId)) ? "border-[#cda851] bg-[#cda851]/15" : "border-dashed border-border hover:border-[#cda851]/60"}`}>
                    All plans
                </button>
            )}
            {active.map((plan) => {
                const selected = value.includes(plan.planId);
                return (
                    <button key={plan.planId} type="button" disabled={disabled} aria-pressed={selected} onClick={() => toggle(plan.planId)}
                        className={`rounded-md border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50 ${selected ? "border-[#cda851] bg-[#cda851] text-black" : "border-border hover:border-[#cda851]/60"}`}>
                        {plan.name}
                    </button>
                );
            })}
            {plans.isLoading ? <span className="text-sm text-muted-foreground">Loading plans…</span> : !active.length ? <span className="text-sm text-muted-foreground">No active plans</span> : null}
        </div>
    );
}
