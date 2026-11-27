"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import confetti from "canvas-confetti";
import { Check } from "lucide-react";
import { formatMoney } from "@/lib/market";
import styles from "./coupon-celebration.module.css";

/** Brand palette: gold accent, success green, paper and ink tints. */
const COLORS = ["#cda851", "#e2c886", "#806b45", "#16794a", "#3fbf7f", "#f4efe4"];
const SHOW_MS = 3000;

function prefersReducedMotion() {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Side cannons, then a centre pop: reads clearly as "something good happened". */
function fireConfetti(): () => void {
    // The default instance draws on its own full-window canvas above the overlay.
    const fire = confetti;
    const base = { colors: COLORS, ticks: 220, gravity: 0.9, scalar: 1.05, zIndex: 2147483000, disableForReducedMotion: true };
    fire({ ...base, particleCount: 90, angle: 60, spread: 65, startVelocity: 62, origin: { x: 0, y: 0.85 } });
    fire({ ...base, particleCount: 90, angle: 120, spread: 65, startVelocity: 62, origin: { x: 1, y: 0.85 } });
    const centre = window.setTimeout(() => {
        fire({ ...base, particleCount: 120, spread: 110, startVelocity: 45, origin: { x: 0.5, y: 0.22 }, shapes: ["circle", "square"] });
    }, 260);
    const stars = window.setTimeout(() => {
        fire({ ...base, particleCount: 40, spread: 360, startVelocity: 30, origin: { x: 0.5, y: 0.22 }, shapes: ["star"], scalar: 1.25 });
    }, 520);
    return () => {
        window.clearTimeout(centre);
        window.clearTimeout(stars);
        fire.reset();
    };
}

/**
 * Full-window celebration when a coupon is applied. Purely visual: the inline
 * CouponApplied notice remains the accessible status message, so this overlay
 * is hidden from assistive technology. Dismisses itself, on click or on Escape.
 */
export function CouponCelebration({ code, discountType, discountValue, savings, currency }: {
    code: string; discountType?: string; discountValue?: string; savings: string | number; currency: string;
}) {
    const [open, setOpen] = useState(false);
    const [leaving, setLeaving] = useState(false);

    const closeTimer = useRef<number | null>(null);
    const close = useCallback(() => {
        setLeaving(true);
        if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
        closeTimer.current = window.setTimeout(() => setOpen(false), 260);
    }, []);

    useEffect(() => {
        setLeaving(false);
        setOpen(true);
        // Started and stopped together, so a strict-mode remount simply restarts it.
        const stop = prefersReducedMotion() ? null : fireConfetti();
        const timer = window.setTimeout(close, SHOW_MS);
        return () => {
            window.clearTimeout(timer);
            if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
            stop?.();
        };
    }, [code, savings, currency, close]);

    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, close]);

    if (!open || typeof document === "undefined") return null;
    const percent = discountType === "PERCENTAGE" && discountValue ? Number(discountValue) : null;

    return createPortal(
        <div className={`learning-surface ${styles.overlay} ${leaving ? styles.leaving : ""}`} onClick={close} aria-hidden="true" data-testid="coupon-celebration">
            <div className={styles.glow} />
            <div className={styles.card}>
                <span className={styles.rings}><i /><i /></span>
                <span className={styles.check}><Check className="h-9 w-9" strokeWidth={3} /></span>
                <p className={styles.eyebrow}>Coupon applied</p>
                <p className={styles.amount}>You saved {formatMoney(savings, currency)}</p>
                <div className={styles.meta}>
                    <span className={styles.code}>{code}</span>
                    {percent !== null && <span className={styles.badge}>{percent}% OFF</span>}
                </div>
                <span className={styles.hint}>Tap anywhere to continue</span>
            </div>
        </div>,
        document.body,
    );
}
