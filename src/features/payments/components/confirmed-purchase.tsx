"use client";
import { PageLoader } from "@/components/ui/page-loader";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import { useVideoLibrary } from "@/features/courses/video-library.api";

type PaidInvoice = { learningAccess?: Array<{ courseId: string; sectionId: string | null; lessonId: string | null; title: string }>; invoice: { items: Array<{ name: string; kind: string; modules: string[] }> } };

/** Render only after server-confirmed payment, using the caller's protected paid invoice. */
export function ConfirmedPurchase({ paymentId }: { paymentId: string }) {
    const actor = useAuthStore(state => state.user?.id);
    const library = useVideoLibrary();
    const invoice = useQuery({
        queryKey: ["paid-purchase-summary", actor, paymentId],
        enabled: !!actor && !!paymentId,
        queryFn: async () => (await axiosGet<PaidInvoice>(`payments/${encodeURIComponent(paymentId)}/invoice`)).data,
        retry: 1,
    });
    if (invoice.isLoading) return <PageLoader variant="section" size="sm" label="Loading your purchased modules" />;
    if (invoice.isError) return <p className="mt-5 text-sm text-[var(--ls-ink-quiet)]">Your payment is confirmed. <Link href="/learner/my-courses" className="underline">Open My learning</Link> to find your modules.</p>;
    const items = invoice.data?.invoice.items ?? [];
    const access = invoice.data?.learningAccess ?? [];
    const titles = [...new Set(items.flatMap(item => (item.kind === "MODULE" || item.kind === "SUBMODULE") ? [item.name] : item.modules))];
    return <section className="mt-6 space-y-3 text-left" aria-label="Your purchased learning access">
        {items.map((item, index) => <p key={`${item.name}-${index}`} className="text-sm font-semibold text-[var(--ls-ink)]">{item.name}<span className="mt-1 block text-xs font-normal text-[var(--ls-ink-quiet)]">One-time purchase · Lifetime access</span></p>)}
        {access.map((item, index) => <Link key={`${item.courseId}-${item.sectionId}-${index}`} href={`/learner/courses/${encodeURIComponent(item.courseId)}/watch${item.lessonId ? `?watchId=${encodeURIComponent(item.lessonId)}` : ''}`} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[var(--ls-divider)] p-3 text-sm text-[var(--ls-ink)] hover:bg-[var(--ls-paper-quiet)]"><span>{item.title}<small className="mt-1 block text-[var(--ls-ink-quiet)]">{item.sectionId ? 'Submodule access' : 'Full module access'}</small></span><span className="shrink-0 font-semibold">Start learning →</span></Link>)}
        {!access.length && titles.map(title => {
            // Invoice snapshots have titles, not content IDs. Only link an unambiguous,
            // currently accessible catalogue match; renamed/withdrawn content falls back safely.
            const matches = library.data?.data.filter(module => module.title === title && module.hasAccess) ?? [];
            return <Link key={title} href={matches.length === 1 ? `/learner/courses/${encodeURIComponent(matches[0].courseId)}/watch` : "/learner/my-courses"} className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-[var(--ls-divider)] p-3 text-sm text-[var(--ls-ink)] hover:bg-[var(--ls-paper-quiet)]"><span>{title}</span><span className="shrink-0 font-semibold">{matches.length === 1 ? "Start learning →" : "My learning →"}</span></Link>;
        })}
        <p className="text-xs leading-relaxed text-[var(--ls-ink-quiet)]">Start with the first available video. Your learning space shows the sequence, progress and quiz requirements.</p>
    </section>;
}
