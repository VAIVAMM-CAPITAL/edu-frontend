"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { useAddToCart } from "@/features/cart/hooks/use-cart";
import { useAuthStore } from "@/lib/store/auth-store";
import { authReturnHref, rememberAuthReturn } from "@/lib/auth-return";
import { formatMoney } from "@/lib/market";
import type { Course, SectionWithLessons } from "@/lib/api/services/courses";

export function SubmoduleAccessBadge() {
    return <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-gradient-to-r from-[#80571e] to-[#94651f] px-2.5 py-1.5 text-xs font-semibold text-white"><CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />Access unlocked</span>;
}

export function SectionPurchaseActions({ course, section, accessInHeading = false }: { course: Course; section: SectionWithLessons; accessInHeading?: boolean }) {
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
    return <div className={`mt-3 flex items-center border-t border-border pt-3 text-sm text-foreground ${owned && accessInHeading ? "justify-end" : owned ? "flex-nowrap justify-between gap-2" : "flex-wrap justify-between gap-3"}`}>
        {owned ? <>{!accessInHeading && <SubmoduleAccessBadge />}<Link href={`/learner/courses/${encodeURIComponent(course.courseId)}/watch?watchId=${encodeURIComponent(videos[0].lessonId)}`} className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-xs font-semibold underline underline-offset-4 sm:text-sm">Open submodule</Link></> : <>
            <span>{sale ? <><strong>{formatMoney(section.sectionPrice!, section.sectionCurrency || course.currency)}</strong><span className="ml-2 text-xs text-muted-foreground">This submodule · One-time payment</span></> : <span className="text-xs text-muted-foreground">{section.priceType === "INCLUDED" ? "Included with the full module · Separate price not set" : "Not sold separately in your country"}</span>}</span>
            {sale && <div className="flex flex-wrap gap-2"><button type="button" disabled={cart.isPending} onClick={() => void action(false)} className="min-h-11 rounded-md border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">{added ? "In cart" : "Add submodule to cart"}</button><button type="button" disabled={cart.isPending} onClick={() => void action(true)} className="min-h-11 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">{cart.isPending ? "Adding…" : "Buy submodule"}</button></div>}
        </>}
    </div>;
}
