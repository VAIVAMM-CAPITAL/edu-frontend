"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useCart } from "@/features/cart/hooks/use-cart";
import { cn } from "@/lib/utils";

/** `compact` keeps just the icon and count until 1440px, for crowded header rows. */
export function CartLink({ className, compact = false }: { className?: string; compact?: boolean }) {
    const { data, isLoading, isError } = useCart();
    const reducedMotion = useReducedMotion();
    const count = data?.length;
    const unknown = count === undefined;
    const description = unknown ? (isError ? "Cart count unavailable" : "Loading cart") : `Cart, ${count} ${count === 1 ? "module" : "modules"}`;
    return <Link href="/learner/cart" aria-label={description} title={description} className={cn("inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", className)}>
        <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
        <span className={compact ? "hidden min-[1440px]:inline" : "hidden sm:inline"}>Cart</span>
        <motion.span key={count ?? "loading"} initial={reducedMotion ? false : { scale: 0.75 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 24 }} aria-hidden="true" className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-primary-foreground tabular-nums">
            {unknown ? (isLoading && !isError ? "…" : "—") : count}
        </motion.span>
        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{description}</span>
    </Link>;
}
