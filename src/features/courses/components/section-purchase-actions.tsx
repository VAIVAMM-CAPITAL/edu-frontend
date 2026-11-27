"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PurchasedModuleBadge } from "@/components/commerce/purchased-module-badge";
import { toast } from "sonner";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import { useAuthStore } from "@/lib/store/auth-store";
import { authReturnHref, rememberAuthReturn } from "@/lib/auth-return";
import { formatMoney } from "@/lib/market";
import type { Course, SectionWithLessons } from "@/lib/api/services/courses";

export function SectionPurchaseActions({ course, section }: { course: Course; section: SectionWithLessons }) {
    const router = useRouter();
    const user = useAuthStore(state => state.user);
    const cart = useAddToCart();
    const lock = useRef(false);
    const [added, setAdded] = useState(false);
    const videos = section.lessons?.filter(video => video.type === "VIDEO" && video.status === "READY") ?? [];
    if (!videos.length) return null;
    const owned = !!course.hasAccess || course.accessibleSectionIds?.includes(section.sectionId);
    const sale = section.sectionPurchasable && section.sectionPrice !== null && section.sectionPrice !== undefined;
    const action = async (review: boolean) => {
        const destination = `/courses/${encodeURIComponent(course.courseId)}#submodule-${encodeURIComponent(section.sectionId)}`;
        if (!user) { rememberAuthReturn(destination); router.push(authReturnHref("/login", destination)); return; }
        if (!sale || owned || lock.current) return;
        lock.current = true;
        try {
            await cart.mutateAsync({ itemType: "SECTION", courseId: course.courseId, sectionId: section.sectionId });
            setAdded(true);
            if (review) router.push("/learner/cart");
            else toast.success("Submodule added to cart");
        } catch (error) {
            const message = (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
            toast.error(message || "Could not add this submodule. Please try again.");
        } finally { lock.current = false; }
    };
    return <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/60 p-3 text-sm text-foreground">
        {owned ? <><PurchasedModuleBadge /><Link href={`/learner/courses/${encodeURIComponent(course.courseId)}/watch?watchId=${encodeURIComponent(videos[0].lessonId)}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Open submodule</Link></> : <>
            <span>{sale ? <><strong>{formatMoney(section.sectionPrice!, section.sectionCurrency || course.currency)}</strong><span className="ml-2 text-xs text-muted-foreground">This submodule · One-time payment</span></> : <span className="text-xs text-muted-foreground">{section.priceType === "INCLUDED" ? "Included with the full module · Separate price not set" : "Not sold separately in your country"}</span>}</span>
            {sale && <div className="flex flex-wrap gap-2"><button type="button" disabled={cart.isPending} onClick={() => void action(false)} className="min-h-11 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">{added ? "In cart" : "Add submodule to cart"}</button><button type="button" disabled={cart.isPending} onClick={() => void action(true)} className="min-h-11 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">{cart.isPending ? "Adding…" : "Buy submodule"}</button></div>}
        </>}
    </div>;
}
