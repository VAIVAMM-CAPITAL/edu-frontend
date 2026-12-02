"use client";
import { PageLoader } from "@/components/ui/page-loader";

import Link from "next/link";
import { ArrowLeft, Clock3, Layers3, PlayCircle, ShieldCheck } from "lucide-react";
import { useCourse } from "@/features/courses/hooks/use-courses";
import { CoursePrice } from "@/components/commerce/course-price";
import { formatDuration, getVideoDuration } from "@/lib/duration";
import { CourseOverview } from "./course-overview";
import { PurchaseFaq } from "@/features/commerce/components/purchase-faq";
import { isPurchasable } from "@/lib/market";
import { ModulePurchaseActions } from "./module-purchase-actions";
import { getMarket } from "@/lib/market";
import { CourseVideos } from "./published-course-groups";

export function PublicCourseDetail({ courseId }: { courseId: string }) {
  const { data: course, isLoading, isError, refetch } = useCourse({ courseId });
  const sections = (course?.sections ?? []).map(section => ({ ...section, lessons: section.lessons.filter(lesson => lesson.type === "VIDEO" && lesson.status === "READY") })).filter(section => section.lessons.length);
  const videos = sections.flatMap(section => section.lessons);
  const canBuy = !!course && isPurchasable(course) && videos.length > 0;


  return (
    <main id="main-content" className="mx-auto max-w-7xl px-4 py-4 sm:px-4 sm:py-4 lg:px-4">
      <Link href="/courses" className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"><ArrowLeft size={16} aria-hidden="true" />All modules</Link>
      {isLoading ? (
        <PageLoader label="Loading module" />
      ) : isError || !course ? (
        <div role="alert" className="mt-4 rounded-xl border border-[var(--fog)] p-4">
          <p>This module could not be loaded.</p>
          <button type="button" className="mt-3 min-h-11 underline" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-[var(--gold-bright)]">{videos.length ? "Video module" : "Upcoming module"}</p>
            <h1 className="display mt-3 text-3xl leading-tight md:text-5xl">{course.title}</h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">{course.description}</p>
            <ul className="my-6 flex flex-wrap gap-x-4 gap-y-2 border-y border-[var(--fog)] py-4 text-sm text-[var(--text-secondary)]">
              <li className="flex items-center gap-2"><PlayCircle size={16} aria-hidden="true" />{videos.length} published videos</li>
              <li className="flex items-center gap-2"><Layers3 size={16} aria-hidden="true" />{sections.length} submodules</li>
              {videos.length > 0 && <li className="flex items-center gap-2"><Clock3 size={16} aria-hidden="true" />{formatDuration(getVideoDuration(videos))}</li>}
            </ul>
            <CourseOverview course={course} />
            <section id="module-curriculum" className="scroll-mt-24"><CourseVideos course={course} showAction={false} /></section>
            <PurchaseFaq compact />
          </div>
          <aside id="module-purchase" aria-label="Module access" className="rounded-2xl border border-[var(--fog)] bg-[var(--paper-card)] p-4 scroll-mt-28 lg:sticky lg:top-24">
            <h2 className="text-base font-semibold">{course.hasAccess ? "Your module access" : "Learn at your own pace"}</h2>
            <div className="mt-4">{<CoursePrice course={course} priceClassName="text-2xl text-[var(--text-primary)]" className="text-sm text-[var(--text-secondary)]" />}</div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">{course.hasAccess ? "Open your learning space to watch your videos and follow your progress." : canBuy ? "One-time payment for lifetime access to every published submodule and video listed here. Review the final total before paying." : videos.length === 0 ? "Videos for this module have not been published yet. Ask our team about availability before buying." : "This module is not currently available to purchase in your country. You can review the published curriculum and ask our team about availability."}</p>
            <p className="mt-3 text-xs text-[var(--text-secondary)]">Prices in {course.currency} for {getMarket(course.market).name}. Your signup country sets your payment currency.</p>
            <div className="mt-4"><ModulePurchaseActions course={course} /></div>
            <p className="mt-4 flex gap-2 text-xs leading-relaxed text-[var(--text-secondary)]"><ShieldCheck size={16} className="shrink-0" aria-hidden="true" />Secure checkout via Stripe or Razorpay. Access opens after payment confirmation; videos follow the learning sequence.</p>
          </aside>
        </div>
      )}
      {course && !isLoading && !isError && <nav aria-label="Module purchase and access" data-bottom-dock="" className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-[var(--fog)] bg-[var(--paper-card)] px-4 pt-3 shadow-[0_-8px_24px_-20px_#17130e55] lg:hidden" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
        <div className="min-w-0 flex-1"><p className="mb-1 truncate text-xs font-medium">{course.title}</p>{<CoursePrice course={{ ...course, offer: null }} priceClassName="text-sm text-[var(--text-primary)]" className="text-[10px] text-[var(--text-secondary)]" />}</div>
        <div className="w-[55%] shrink-0"><ModulePurchaseActions course={course} compact /></div>
      </nav>}
    </main>
  );
}
