"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { couponsApi } from "../api";
import { couponKeys } from "../hooks";
import { toLocalDateTime } from "../coupon-dates";
import { CouponPlanPicker } from "./coupon-plan-picker";
import { MARKETS } from "@/lib/market";

export function GenerateCouponsDialog({ open, onOpenChange, onGenerated }: { open: boolean; onOpenChange: (open: boolean) => void; onGenerated: () => void }) {
  const client = useQueryClient();
  const requestId = useRef<string | null>(null);
  const [quantity, setQuantity] = useState(50);
  const [discount, setDiscount] = useState("");
  const [uses, setUses] = useState(1);
  const [planIds, setPlanIds] = useState<string[]>([]);
  /** Empty = every country. */
  const [markets, setMarkets] = useState<string[]>([]);
  const [from, setFrom] = useState(() => toLocalDateTime(new Date()));
  const [till, setTill] = useState(() => toLocalDateTime(new Date(Date.now() + 30 * 86400000)));
  useEffect(() => { if (open) requestId.current = null; }, [open]);
  const generate = useMutation({
    mutationFn: () => {
      if (!planIds.length) throw new Error("Choose at least one plan");
      if (new Date(till) <= new Date(from)) throw new Error("End date must be after the start date");
      requestId.current ??= crypto.randomUUID();
      return couponsApi.generate({ quantity, discountPercent: Number(discount), usageLimit: uses, usageLimitPerUser: 1, validFrom: new Date(from).toISOString(), validTill: new Date(till).toISOString(), requestId: requestId.current, planIds, markets: markets.length ? markets : null });
    },
    onSuccess: (data) => {
      client.invalidateQueries({ queryKey: couponKeys.all });
      toast.success(data.reused ? "This batch already exists. No duplicate coupons were created." : `${data.generated} inactive coupons generated`);
      onGenerated(); onOpenChange(false);
    },
    onError: (error: unknown) => {
      const e = error as { response?: { data?: { message?: string | string[] } }; message?: string };
      const message = e.response?.data?.message;
      toast.error(Array.isArray(message) ? message[0] : message || e.message || "Coupons could not be generated");
    },
  });
  return <Dialog open={open} onOpenChange={next => { if (!generate.isPending) onOpenChange(next); }}><DialogContent className="max-h-[85svh] overflow-y-auto sm:max-w-xl">
    <DialogHeader><DialogTitle>Generate coupons</DialogTitle><DialogDescription>Generate unique codes with 4–6 uppercase letters followed by the discount percentage (for example, PHNTM10 for 10%). Every coupon stays inactive until an admin enables its schedule. You can edit each coupon afterward.</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); generate.mutate(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="coupon-count">Number of coupons</Label><Input id="coupon-count" type="number" min={1} max={500} step={1} required value={quantity} onChange={e => setQuantity(Number(e.target.value))} disabled={generate.isPending} /></div>
        <div className="space-y-2"><Label htmlFor="coupon-percent">Discount (%)</Label><Input id="coupon-percent" type="number" min={1} max={100} step={1} required value={discount} onChange={e => setDiscount(e.target.value)} placeholder="Enter percentage" disabled={generate.isPending} /></div>
        <div className="space-y-2"><Label htmlFor="coupon-uses">Total uses per coupon</Label><Input id="coupon-uses" type="number" min={1} step={1} required value={uses} onChange={e => setUses(Number(e.target.value))} disabled={generate.isPending} /></div>
        <div className="space-y-2"><Label htmlFor="coupon-from">Start date and time</Label><Input id="coupon-from" type="datetime-local" required value={from} onChange={e => setFrom(e.target.value)} disabled={generate.isPending} /></div>
        <div className="space-y-2"><Label htmlFor="coupon-till">End date and time</Label><Input id="coupon-till" type="datetime-local" required value={till} onChange={e => setTill(e.target.value)} disabled={generate.isPending} /></div>
      </div>
      <div className="space-y-2"><Label>Plans</Label><CouponPlanPicker value={planIds} onChange={setPlanIds} disabled={generate.isPending} /><p className="text-xs text-muted-foreground">Choose one plan or several. Coupons work for membership plans only.</p></div>
      <div className="space-y-2">
        <Label>Countries</Label>
        <div role="group" aria-label="Coupon countries" className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant={!markets.length ? "default" : "outline"} aria-pressed={!markets.length} disabled={generate.isPending} onClick={() => setMarkets([])}>All countries</Button>
          {MARKETS.map((market) => {
            const on = markets.includes(market.code);
            return <Button key={market.code} type="button" size="sm" variant={on ? "default" : "outline"} aria-pressed={on} disabled={generate.isPending} onClick={() => setMarkets(on ? markets.filter((code) => code !== market.code) : [...markets, market.code])}><span aria-hidden="true" className="mr-1.5">{market.flag}</span>{market.name}</Button>;
          })}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Times use your browser’s local time. Percentage discounts work across currencies. Each code can be used once per user, up to its total usage limit.</p>
      <div className="flex justify-end gap-3"><Button type="button" variant="outline" disabled={generate.isPending} onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={generate.isPending}>{generate.isPending ? "Generating…" : "Generate inactive coupons"}</Button></div>
    </form>
  </DialogContent></Dialog>;
}
