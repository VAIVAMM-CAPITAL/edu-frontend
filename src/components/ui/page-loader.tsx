"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./page-loader.module.css";

type Variant = "screen" | "page" | "section" | "overlay" | "inline";
type Size = "sm" | "md" | "lg";

const SIZES: Record<Size, number> = { sm: 28, md: 72, lg: 96 };

interface PageLoaderProps {
    /** What is loading, e.g. "Loading your modules". Read aloud to screen readers too. */
    label?: string;
    /**
     * - `screen`: covers the whole window, centred (route changes, account checks)
     * - `page`: fills the page area under the header, centred in the viewport
     * - `section`: centred inside a block of a longer page
     * - `overlay`: fills its positioned parent on a dark ground (video players)
     * - `inline`: small, beside the label (rows, expanding panels)
     */
    variant?: Variant;
    size?: Size;
    /** Show the longer-wait hints after a few seconds. Default true. */
    hints?: boolean;
    /** Milliseconds before the loader appears, so quick loads never flash it. */
    delay?: number;
    className?: string;
}

/**
 * The one Phantom King loader: a gold arc around the crown, centred where
 * the content will appear. If loading runs long it says so, rather than
 * leaving the learner looking at a spinner with no explanation.
 */
export function PageLoader({ label = "Loading", variant = "page", size, hints = true, delay = 150, className }: PageLoaderProps) {
    const [elapsed, setElapsed] = useState<0 | 1 | 2>(0);
    useEffect(() => {
        if (!hints || variant === "inline") return;
        const slow = window.setTimeout(() => setElapsed(1), 5000);
        const slower = window.setTimeout(() => setElapsed(2), 12000);
        return () => {
            window.clearTimeout(slow);
            window.clearTimeout(slower);
        };
    }, [hints, variant]);

    const resolvedSize = size ?? (variant === "inline" ? "sm" : variant === "section" ? "md" : "lg");
    const px = SIZES[resolvedSize];
    const hint = elapsed === 2 ? "This is taking longer than usual. Check your connection; we'll keep trying." : elapsed === 1 ? "Still working on it, almost there." : null;

    return (
        <div
            role="status"
            aria-live="polite"
            aria-busy="true"
            data-testid="page-loader"
            className={cn(styles.root, styles[variant], variant !== "overlay" && "text-foreground", className)}
            style={{ ["--pk-size" as string]: `${px}px`, ["--pk-delay" as string]: `${delay}ms` }}
        >
            <span className={styles.mark} aria-hidden="true">
                <span className={styles.glow} />
                <span className={styles.track} />
                <span className={styles.arc} />
                {resolvedSize !== "sm" && <span className={styles.arcInner} />}
                {resolvedSize !== "sm" && (
                    <span className={styles.crown}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- decorative, must not wait on the image optimiser */}
                        <img src="/brand/phantom-king-crown-loader-2026.png" alt="" decoding="async" />
                    </span>
                )}
            </span>
            {variant === "inline" ? (
                <span className={cn(styles.label, "text-muted-foreground")}>
                    {label}
                    <span className={styles.dots} aria-hidden="true" />
                </span>
            ) : (
                <>
                    <span className={styles.label}>
                        {label}
                        <span className={styles.dots} aria-hidden="true" />
                    </span>
                    <span className={styles.bar} aria-hidden="true" />
                    {hint && <span className={styles.hint}>{hint}</span>}
                </>
            )}
        </div>
    );
}
