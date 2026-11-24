"use client";

import type { CSSProperties } from "react";
import { Check, Sparkles } from "lucide-react";
import { formatMoney } from "@/lib/market";
import styles from "./coupon-applied.module.css";
import { CouponCelebration } from "./coupon-celebration";

export function CouponApplied({ code, discountType, discountValue, savings, currency }: {
    code: string; discountType?: string; discountValue?: string; savings: string | number; currency: string;
}) {
    // Mounted only right after a successful apply, so the celebration plays once per apply.
    return <>
    <CouponCelebration code={code} discountType={discountType} discountValue={discountValue} savings={savings} currency={currency} />
    <div className={styles.offer} role="status" aria-live="polite" aria-atomic="true">
        <div className={styles.burst} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--angle": `${i * 30}deg`, "--distance": `${42 + (i % 3) * 16}px` } as CSSProperties} />)}</div>
        <span className={styles.check} aria-hidden="true"><Check className="h-5 w-5" strokeWidth={3} /></span>
        <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold">Coupon applied!{discountType === "PERCENTAGE" && discountValue && <span className={styles.badge}>{Number(discountValue)}% OFF</span>}</p>
            <p className="mt-1 break-all font-mono text-xs opacity-80">{code}</p>
            <p className="mt-1 text-sm font-semibold">You saved {formatMoney(savings, currency)}</p>
        </div>
        <Sparkles className={`h-5 w-5 shrink-0 ${styles.sparkle}`} aria-hidden="true" />
    </div>
    </>;
}
