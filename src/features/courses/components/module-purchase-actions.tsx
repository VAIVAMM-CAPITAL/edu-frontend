"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import { useAuthStore } from "@/lib/store/auth-store";
import { authReturnHref, rememberAuthReturn } from "@/lib/auth-return";
import { formatMoney, isPurchasable } from "@/lib/market";
import type { Course } from "@/lib/api/services/courses";

/** Public and signed-in module pages share the same server-backed cart/order review. */
export function ModulePurchaseActions({ course, compact = false }: { course: Course; compact?: boolean }) {
    const router = useRouter();
    const user = useAuthStore(state => state.user);
    const addToCart = useAddToCart();
    const hasVideos = course.sections?.some(section => section.lessons.some(video => video.type === "VIDEO" && video.status === "READY"));
    const canBuy = isPurchasable(course) && hasVideos;
    const destination = `/courses/${encodeURIComponent(course.courseId)}#module-purchase`;
    const buy = async (review: boolean) => {
        if (!user) {
            rememberAuthReturn(destination);
            router.push(authReturnHref("/login", destination));
            return;
        }
        if (!canBuy || course.hasAccess || addToCart.isPending) return;
        try {
            await addToCart.mutateAsync({ itemType: "COURSE", courseId: course.courseId });
            // The module's advertised coupon travels to the cart and is applied there automatically.
            const offerCode = (course as Course & { offer?: { couponCode: string } | null }).offer?.couponCode;
            if (review) router.push(offerCode ? `/learner/cart?coupon=${encodeURIComponent(offerCode)}` : "/learner/cart");
            else toast.success("Module added to your cart. Open Cart when you’re ready to review your order.");
        } catch (error) {
            const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
            toast.error(typeof message === "string" ? message : "We could not update your cart. Please try again.");
        }
    };
    const primary = "inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[var(--gold,#cda851)] px-4 py-3 text-center text-sm font-semibold text-[var(--ink,#1b1a17)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright,#79643f)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60";
    if (course.hasAccess) return <a href={`/learner/courses/${encodeURIComponent(course.courseId)}/watch`} className={primary}>Open module</a>;
    if (!canBuy) return <a href="/contact" className={primary}>Ask about availability</a>;
    return <div className="space-y-3">
        <button type="button" className={primary} disabled={addToCart.isPending} onClick={() => void buy(true)}>{addToCart.isPending ? "Updating cart…" : `Buy module — ${formatMoney(course.price!, course.currency)}`}</button>
        {!compact && <>
            <button type="button" className="min-h-11 w-full rounded-lg border border-[var(--fog,var(--ls-divider))] px-4 py-2 text-sm font-medium text-[var(--text-primary,var(--ls-ink))] hover:bg-[var(--mist,var(--ls-paper-quiet))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright,#79643f)] disabled:opacity-60" disabled={addToCart.isPending} onClick={() => void buy(false)}>Add to cart</button>
            <p className="text-xs leading-relaxed text-[var(--text-secondary,var(--ls-ink-quiet))]">{user ? "Next: review your order, currency and final total before payment." : "Next: sign in or create an account, then review your order before payment."} Already in your cart? <a href="/learner/cart" className="underline underline-offset-4">Review cart</a>.</p>
        </>}
    </div>;
}
