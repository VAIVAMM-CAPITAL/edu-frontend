"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useAdvertiseCoupon, useCouponPlanLinks } from "@/features/coupons/hooks";
import { useAdminPlans } from "@/features/plans/plans.api";
import type { Coupon } from "@/features/coupons/types";

const PRESETS = [3, 7, 14, 30];

const formatDay = (date: Date) => date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** Advertises the coupon on chosen eligible plans for its configured audiences. */
export function AdvertiseCouponDialog({ coupon, open, onOpenChange }: { coupon: Coupon | null; open: boolean; onOpenChange: (open: boolean) => void }) {
    const plans = useAdminPlans();
    const advertise = useAdvertiseCoupon();
    const links = useCouponPlanLinks(open);
    /** Another coupon's live offer on this plan for an audience this coupon also serves (ended offers never count). */
    const heldBy = (planId: string) =>
        (links.data ?? []).find((link) =>
            link.planId === planId && link.couponId !== coupon?.couponId && link.onShow &&
            link.audiences.some((audience) => (coupon?.audiences ?? ["PUBLIC", "INTERNAL"]).includes(audience as "PUBLIC" | "INTERNAL")) &&
            // Offers for different countries never meet the same buyer.
            (!link.markets?.length || !coupon?.markets?.length || link.markets.some((market) => coupon.markets!.includes(market)))) ?? null;
    const [days, setDays] = useState("7");
    const [planIds, setPlanIds] = useState<string[]>([]);

    useEffect(() => {
        if (!open || !coupon) return;
        const remaining = coupon.advertisedUntil ? Math.ceil((new Date(coupon.advertisedUntil).getTime() - Date.now()) / 86_400_000) : 0;
        setDays(String(remaining > 0 ? remaining : 7));
    }, [open, coupon]);

    // Every plan the coupon works for, except plans another live offer is showing on.
    // Chosen once per opening, so a background refresh never undoes the admin's ticks.
    const seeded = useRef<string | null>(null);
    useEffect(() => {
        if (!open) {
            seeded.current = null;
            return;
        }
        if (!coupon || links.isLoading || seeded.current === coupon.couponId) return;
        seeded.current = coupon.couponId;
        const worksFor = (coupon.targetPlans ?? []).map((plan) => plan.planId);
        const start = worksFor.length ? worksFor : (coupon.plans ?? []).map((plan) => plan.planId);
        setPlanIds(start.filter((planId) => !heldBy(planId)));
    }, [open, coupon, links.isLoading, links.data]);

    const count = Math.floor(Number(days));
    const validDays = Number.isFinite(count) && count >= 1 && count <= 365;
    const preview = useMemo(() => {
        if (!coupon || !validDays) return null;
        const requested = new Date(Date.now() + count * 86_400_000);
        const ends = new Date(coupon.validTill);
        return requested > ends ? { date: ends, capped: true } : { date: requested, capped: false };
    }, [coupon, count, validDays]);

    if (!coupon) return null;
    /** Only the plans this coupon works for can show it. */
    const worksFor = new Set((coupon.targetPlans ?? []).map((plan) => plan.planId));
    const activePlans = (plans.data?.data ?? []).filter((plan) => plan.isActive && worksFor.has(plan.planId)).sort((a, b) => a.tier - b.tier);
    const percentOnly = coupon.discountType === "PERCENTAGE" && !coupon.maxDiscountAmount && !coupon.minPurchaseAmount;
    const planChosen = planIds.length > 0;
    const expired = !!coupon.usedUp || new Date(coupon.validTill).getTime() <= Date.now();
    const toggle = (planId: string, on: boolean) => setPlanIds((current) => (on ? [...new Set([...current, planId])] : current.filter((id) => id !== planId)));

    const save = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!validDays || advertise.isPending) return;
        await advertise.mutateAsync({ couponId: coupon.couponId, days: count, planIds });
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><Megaphone className="h-5 w-5" aria-hidden="true" />Advertise {coupon.couponCode}</DialogTitle>
                    <DialogDescription>Show this coupon on the website and apply it automatically at payment. The coupon&apos;s own rules (dates, limits) still decide whether it can be used.</DialogDescription>
                </DialogHeader>
                <form onSubmit={save} className="space-y-5">
                    <div className="space-y-2">
                        <label htmlFor="advertise-days" className="text-sm font-medium">Show on the website for</label>
                        <div className="flex flex-wrap items-center gap-2">
                            {PRESETS.map((preset) => (
                                <Button key={preset} type="button" size="sm" variant={String(preset) === days ? "default" : "outline"} onClick={() => setDays(String(preset))}>
                                    {preset} days
                                </Button>
                            ))}
                            <div className="flex items-center gap-2">
                                <Input id="advertise-days" type="number" inputMode="numeric" min={1} max={365} value={days} onChange={(event) => setDays(event.target.value)} className="h-9 w-24" aria-describedby="advertise-days-help" />
                                <span className="text-sm text-muted-foreground">days</span>
                            </div>
                        </div>
                        <p id="advertise-days-help" className="text-xs text-muted-foreground">
                            {!validDays ? "Choose between 1 and 365 days." : preview ? <>Shown until <strong>{formatDay(preview.date)}</strong>{preview.capped ? ", when the coupon itself ends." : "."}</> : null}
                        </p>
                    </div>

                    <fieldset className="space-y-2">
                        <legend className="text-sm font-medium">Plans this coupon is for</legend>
                        <p className="text-xs text-muted-foreground">Tick one or more eligible plans. Offers follow the audience selected in the coupon form; one eligible coupon is applied per purchase.</p>
                        <div className="space-y-2" data-testid="advertise-plans">
                            {activePlans.map((plan) => {
                                const checked = planIds.includes(plan.planId);
                                const holder = heldBy(plan.planId);
                                const blocked = !!holder;
                                const until = holder?.advertisedUntil ? new Date(holder.advertisedUntil).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
                                return (
                                    <label key={plan.planId} className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm ${checked ? "border-[#cda851] bg-[#cda851]/10" : "border-border"} ${blocked ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`} data-testid="advertise-plan">
                                        <Checkbox checked={checked} disabled={blocked} onCheckedChange={(value) => toggle(plan.planId, value === true)} />
                                        <span className="flex-1">
                                            <span className="block font-medium">{plan.name}</span>
                                            {holder && <span className="block text-xs text-destructive">Showing {holder.couponCode} until {until}. Stop that offer first.</span>}
                                        </span>
                                    </label>
                                );
                            })}
                            {plans.isLoading ? <p className="text-xs text-muted-foreground">Loading plans…</p> : null}
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                            {planChosen
                                ? `Eligible visitors considering ${activePlans.filter((plan) => planIds.includes(plan.planId)).map((plan) => plan.name).join(" or ")} see it in the plans pop-up and comparison, and it is applied on the plan payment page.`
                                : activePlans.length ? "Choose at least one plan." : "This coupon works for no active plan. Edit the coupon to choose its plans."}
                        </p>
                        {planChosen && !percentOnly ? (
                            <p role="alert" className="text-xs font-medium text-destructive">Plans are priced in rupees, so a plan coupon must be a plain percentage with no fixed amount, cap or minimum.</p>
                        ) : null}
                        {!coupon.isScheduled ? <p role="alert" className="text-xs font-medium text-destructive">Activate this coupon first: inactive coupons are never shown.</p> : null}
                        {expired ? <p role="alert" className="text-xs font-medium text-destructive">{coupon.usedUp ? "Every use of this coupon is taken, so it has expired. Raise its usage limit to advertise it." : "This coupon has expired. Extend its end date to advertise it."}</p> : null}
                    </fieldset>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={!validDays || !planChosen || advertise.isPending || !coupon.isScheduled || expired || (planChosen && !percentOnly)}>
                            {advertise.isPending ? "Saving…" : coupon.advertisedUntil ? "Update advertising" : "Advertise"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
