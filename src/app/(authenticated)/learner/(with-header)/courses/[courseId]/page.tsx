"use client";
import { ModuleOfferBadge } from "@/components/commerce/module-offer-badge";
import Link from "next/link";
import { InfoTooltip } from "@/components/ui/info-tooltip";
import { PageLoader } from "@/components/ui/page-loader";
import { usePlans } from "@/features/plans/plans.api";
import { useCourseProgress } from "@/features/progress/hooks/use-progress";
import { InstructorAvatar, instructorName } from "@/components/course/instructor-avatar";
import { use, useState } from "react";
import { useRouter } from "next/navigation";
import {
    BookOpen,
    Check,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Lightbulb,
    FileText,
    Lock,
    Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
    LearningPageHeader,
    LearningSurface,
    Panel,
    SectionHeading,
} from "@/components/learning/learning-surface";
import { StatusPill } from "@/components/learning/status-pill";
import { useCourse } from "@/features/courses/hooks/use-courses";
import { useCheckEnrollment } from "@/features/enrollments/hooks/use-enrollments";
import { SectionPurchaseActions } from "@/features/courses/components/section-purchase-actions";
import { ModulePurchaseActions } from "@/features/courses/components/module-purchase-actions";

import { useAuthStore } from "@/lib/store/auth-store";
import { cn } from "@/lib/utils";
import { CourseHeroBackground } from "@/components/course/course-hero-background";

import { formatMoney, getMarket, isPurchasable } from "@/lib/market";
import { formatDuration, getCourseVideoDuration, getVideoDuration } from "@/lib/duration";

export default function CourseDetailPage({
    params,
}: {
    params: Promise<{ courseId: string }>;
}) {
    const { courseId } = use(params);
    const { data: course, isLoading, error } = useCourse({ enabled: true, courseId });
    const { user } = useAuthStore();
    const router = useRouter();
    const { data: checkData } = useCheckEnrollment({ enabled: !!user, courseId });
    const isAdmin = user?.role === "PLATFORM_ADMIN";
    const isEnrolled = !!course?.hasAccess || !!checkData?.isEnrolled || isAdmin;
    // Owned modules show what the learner has (and their progress), never a price.
    const { data: plans } = usePlans();
    // Quiz tooltips open while the pointer is anywhere over the right-hand summary column.
    const [overSummary, setOverSummary] = useState(false);
    const { data: ownProgress } = useCourseProgress({ courseId, enabled: isEnrolled && !isAdmin && !!user });

    if (isLoading) {
        return (
            <LearningSurface width="full">
                <PageLoader label="Loading module" />
            </LearningSurface>
        );
    }

    if (error || !course) {
        return (
            <LearningSurface width="full">
                <Panel>
                    <EmptyState
                        title="Course not found"
                        description="The course you're looking for doesn't exist or has been removed."
                        icon={<BookOpen className="h-12 w-12" />}
                    />
                </Panel>
            </LearningSurface>
        );
    }

    const totalDuration = getCourseVideoDuration(course.sections);
    const totalLessons = course.sections?.reduce((acc, s) => acc + (s.lessons?.filter((item) => item.type === "VIDEO").length || 0), 0) || 0;
    // "What you'll learn" lists every submodule (each Bunny subfolder) in
    // curriculum order, so it always matches the course content. Modules
    // without submodules fall back to the written learning outcomes.
    const submodules = (course.sections ?? [])
        .filter((section) => section.title?.trim() && section.lessons?.some((item) => item.type === "VIDEO"))
        .map((section) => ({
            key: section.sectionId,
            sectionId: section.sectionId,
            title: section.title.trim(),
            videos: section.lessons?.filter((item) => item.type === "VIDEO").length ?? 0,
        }));
    const learnTopics: { key: string; sectionId?: string; title: string; videos?: number }[] =
        submodules.length > 0
            ? submodules
            : (course.learningOutcomes ?? []).filter((item) => item?.trim()).map((title, idx) => ({ key: `outcome-${idx}`, title }));
    // Quizzes are assessments, not topics: they get their own "Evaluate yourself" card.
    const quizzes = (course.sections ?? []).flatMap((section) => {
        const quizOnly = !section.lessons?.some((item) => item.type !== "QUIZ");
        return (section.lessons ?? [])
            .filter((item) => item.type === "QUIZ")
            .map((quiz) => ({
                lessonId: quiz.lessonId,
                title: quiz.title?.trim() || section.title,
                // A quiz inside a video submodule says which submodule it checks.
                context: quizOnly ? null : section.title,
                questions: quiz.questions?.length ?? 0,
                passing: quiz.quizSettings?.passingPercentage ?? null,
                required: !!(quiz.quizSettings?.mandatory || quiz.quizSettings?.final),
            }));
    });
    const onSale = isPurchasable(course);
    const price = onSale ? Number(course.price) : 0;
    const compareAt = course.compareAtPrice ? parseFloat(String(course.compareAtPrice)) : null;
    const showCompareAt = onSale && compareAt !== null && !isNaN(compareAt) && compareAt > price;
    const discount = showCompareAt ? Math.round(((compareAt! - price) / compareAt!) * 100) : null;

    return (
        <LearningSurface
            width="full"
            bleed={<CourseHeroBackground course={course} />}
        >
            <LearningPageHeader
                className="mb-4 pb-4"
                eyebrow={
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
                        <Link href="/learner/courses" className="hover:text-[var(--ls-ink)] hover:underline">Browse modules</Link>
                        {course.category?.name ? (
                            <>
                                <span aria-hidden="true">/</span>
                                <span>{course.category.name}</span>
                            </>
                        ) : null}
                    </nav>
                }
                title={course.title}
                titleHidden={!!course.thumbnail}
            />
            {/* Keep the curriculum in document flow so the footer follows the
                actual content instead of a separate viewport-height scroll area. */}
            <div className="lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)] lg:items-start lg:gap-4">
                {/* Summary column. First in the reading order, beside the
                    content from the large breakpoint up. */}
                <aside
                    aria-label="Module summary"
                    data-testid="module-summary-scroll"
                    onPointerEnter={(event) => { if (event.pointerType !== "touch") setOverSummary(true); }}
                    onPointerLeave={(event) => { if (event.pointerType !== "touch") setOverSummary(false); }}
                    className="mb-4 min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:mb-0"
                >
                    {isEnrolled ? (
                    <Panel className="p-4" data-testid="owned-module-panel">
                        <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ls-ok-tint,#e7f4ec)] text-[var(--ls-ok,#16794a)]">
                                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="font-semibold text-[var(--ls-ink)]">{isAdmin ? "Admin access" : "You have this module"}</p>
                                <p className="text-sm text-[var(--ls-ink-quiet)]">
                                    {isAdmin
                                        ? "Preview every lesson as an admin."
                                        : course.isPurchased
                                          ? "Purchased · lifetime access"
                                          : plans?.currentPlan
                                            ? `Included in your ${plans.currentPlan.name} plan · lifetime access`
                                            : "Access unlocked · lifetime access"}
                                </p>
                            </div>
                        </div>
                        {!isAdmin && ownProgress?.videosTotal ? (
                            <div className="mt-4 space-y-1.5">
                                <div className="flex items-center justify-between text-xs text-[var(--ls-ink-quiet)]">
                                    <span>{ownProgress.videosWatched ?? 0} of {ownProgress.videosTotal} videos</span>
                                    <span className="ls-nums font-medium text-[var(--ls-ink)]">{Math.round(Number(ownProgress.progress) || 0)}%</span>
                                </div>
                                <div role="progressbar" aria-label="Module progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Number(ownProgress.progress) || 0)} className="h-1.5 overflow-hidden rounded-full bg-[var(--ls-neutral-tint)]">
                                    <div className="h-full rounded-full bg-[var(--ls-accent)]" style={{ width: `${Math.min(100, Number(ownProgress.progress) || 0)}%` }} />
                                </div>
                            </div>
                        ) : null}
                        <Button className="mt-4 w-full" size="lg" onClick={() => router.push(`/learner/courses/${courseId}/watch`)}>
                            {isAdmin ? "Open module" : (ownProgress?.videosWatched ?? 0) > 0 ? "Continue learning" : "Start module"}
                        </Button>
                    </Panel>
                    ) : (
                    <Panel className="p-4">
                        <div className="flex flex-wrap items-baseline gap-2">
                            {onSale ? (
                                <span className="ls-nums text-3xl font-semibold text-[var(--ls-ink)]">
                                    {formatMoney(price, course.currency)}
                                </span>
                            ) : (
                                <span className="text-sm text-[var(--ls-ink-quiet)]">
                                    Not available in {getMarket(course.market).name} yet.
                                </span>
                            )}
                            {showCompareAt ? (
                                <>
                                    <span className="ls-nums text-lg text-[var(--ls-ink-quiet)] line-through">
                                        {formatMoney(compareAt!, course.currency)}
                                    </span>
                                    {discount !== null ? (
                                        <StatusPill tone="ok">{discount}% off</StatusPill>
                                    ) : null}
                                </>
                            ) : null}
                        </div>

                        {onSale && course.offer ? <div className="mt-3"><ModuleOfferBadge offer={course.offer} /></div> : null}
                        <div className="mt-4 space-y-2.5">
                            <ModulePurchaseActions course={course} />
                        </div>
                    </Panel>
                    )}

                    {learnTopics.length > 0 ? (
                        <section aria-labelledby="outcomes-heading" className="space-y-3">
                            <SectionHeading
                                id="outcomes-heading"
                                title="What you'll learn"
                                count={submodules.length > 0 ? `${submodules.length} submodule${submodules.length === 1 ? "" : "s"}` : undefined}
                            />
                            <Panel className="p-4">
                                <ul className="grid gap-2.5">
                                    {learnTopics.map((topic) => (
                                        <li key={topic.key} className="flex items-start gap-2.5">
                                            <CheckCircle2
                                                aria-hidden="true"
                                                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ls-ok)]"
                                            />
                                            {topic.sectionId ? (
                                                <a
                                                    href={`#submodule-${topic.sectionId}`}
                                                    className="min-w-0 flex-1 text-sm text-[var(--ls-ink)] underline-offset-4 hover:underline"
                                                >
                                                    {topic.title}
                                                    <span className="ls-nums ml-1.5 whitespace-nowrap text-xs text-[var(--ls-ink-quiet)]">
                                                        {topic.videos} video{topic.videos === 1 ? "" : "s"}
                                                    </span>
                                                </a>
                                            ) : (
                                                <span className="text-sm text-[var(--ls-ink)]">{topic.title}</span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </Panel>
                        </section>
                    ) : null}

                    {quizzes.length > 0 ? (
                        <section aria-labelledby="evaluate-heading" className="space-y-3" data-testid="evaluate-yourself">
                            <SectionHeading
                                id="evaluate-heading"
                                title="Evaluate yourself"
                                count={`${quizzes.length} quiz${quizzes.length === 1 ? "" : "zes"}`}
                            />
                            <Panel className="divide-y divide-[var(--ls-divider)]">
                                {quizzes.map((quiz) => {
                                    const facts = [
                                        quiz.questions ? `${quiz.questions} question${quiz.questions === 1 ? "" : "s"}` : null,
                                        quiz.passing ? `Pass mark ${quiz.passing}%` : null,
                                    ].filter(Boolean);
                                    return (
                                        <div key={quiz.lessonId} className="flex items-start gap-3 p-4 sm:p-4">
                                            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ls-neutral-tint)] text-[var(--ls-ink)]">
                                                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <p className="min-w-0 flex-1 break-words text-sm font-semibold leading-snug text-[var(--ls-ink)]">{quiz.title}</p>
                                                </div>
                                                {quiz.context ? (
                                                    <p className="mt-0.5 text-xs text-[var(--ls-ink-quiet)]">After {quiz.context}</p>
                                                ) : null}
                                                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                                                    {quiz.required ? <StatusPill tone="neutral">Required</StatusPill> : null}
                                                    {facts.length > 0 ? <p className="ls-nums text-xs leading-relaxed text-[var(--ls-ink-quiet)]">{facts.join(" · ")}</p> : null}
                                                </div>
                                                {isEnrolled ? (
                                                    <div className="mt-3">
                                                        <InfoTooltip
                                                            autoOpenInView
                                                            autoOpenActive={overSummary}
                                                            side="left"
                                                            content={
                                                                <>
                                                                    {quiz.passing ? `Score ${quiz.passing}% or more to pass this quiz.` : "Answer every question to complete this quiz."}{" "}
                                                                    {quiz.required ? "Passing it is needed to complete the module." : "It checks what you learned in this module."}
                                                                </>
                                                            }
                                                        >
                                                            <button
                                                                type="button"
                                                                onClick={() => router.push(`/learner/courses/${courseId}/watch?watchId=${encodeURIComponent(quiz.lessonId)}`)}
                                                                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] px-3 text-sm font-semibold text-[var(--ls-ink)] transition-colors hover:bg-[var(--ls-neutral-tint)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ls-accent)]"
                                                            >
                                                                Take the quiz
                                                            </button>
                                                        </InfoTooltip>
                                                    </div>
                                                ) : (
                                                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[var(--ls-ink-quiet)]">
                                                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                                        Unlocks with the module
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </Panel>
                        </section>
                    ) : null}

                    {course.recommendedFirst ? (() => {
                        const first = course.recommendedFirst;
                        const moduleHref = `/learner/courses/${encodeURIComponent(first.courseId)}`;
                        const quizHref = first.quiz ? `${moduleHref}/watch?watchId=${encodeURIComponent(first.quiz.lessonId)}` : moduleHref;
                        return (
                            <section aria-labelledby="suggested-first-heading" className="space-y-3" data-testid="suggested-first">
                                <SectionHeading id="suggested-first-heading" title="Suggested first" />
                                <Panel className="p-4">
                                    <div className="flex items-start gap-3">
                                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ls-neutral-tint)] text-[var(--ls-ink)]">
                                            <Lightbulb className="h-4 w-4" aria-hidden="true" />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                                <p className="text-sm font-semibold text-[var(--ls-ink)]">{first.quiz?.title ?? first.title}</p>
                                                <InfoTooltip
                                                    label={`Why ${first.title} first`}
                                                    side="bottom"
                                                        align="end"
                                                    content={
                                                        <>
                                                            {first.quiz
                                                                ? `We suggest passing the ${first.title} quiz${first.quiz.passingPercentage ? ` (${first.quiz.passingPercentage}% to pass)` : ""} before this module, so you start with the basics in place.`
                                                                : `We suggest finishing ${first.title} before this module, so you start with the basics in place.`}{" "}
                                                            It is a suggestion; you can start this module any time.
                                                        </>
                                                    }
                                                    action={
                                                        first.quizPassed
                                                            ? undefined
                                                            : first.owned
                                                              ? { label: first.quiz ? "Take the quiz" : "Open module", href: quizHref }
                                                              : { label: "View module", href: moduleHref }
                                                    }
                                                />
                                            </div>
                                            {first.quiz ? <p className="mt-0.5 text-xs text-[var(--ls-ink-quiet)]">From {first.title}</p> : null}
                                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                                {first.quizPassed ? (
                                                    <StatusPill tone="ok" icon={<Check className="h-3 w-3" />}>Passed</StatusPill>
                                                ) : first.owned ? (
                                                    <Link href={quizHref} className="inline-flex min-h-9 items-center text-sm font-semibold text-[var(--ls-ink)] underline underline-offset-4">
                                                        {first.quiz ? "Take the quiz" : "Open module"}
                                                    </Link>
                                                ) : (
                                                    <Link href={moduleHref} className="inline-flex min-h-9 items-center text-sm font-semibold text-[var(--ls-ink)] underline underline-offset-4">
                                                        View module
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </Panel>
                            </section>
                        );
                    })() : null}

                    <section aria-labelledby="includes-heading" className="space-y-3">
                        <SectionHeading id="includes-heading" title="This course includes" />
                        <Panel className="p-4">
                            <ul className="grid gap-3">
                                <li className="flex items-center gap-2.5 text-sm text-[var(--ls-ink)]">
                                    <FileText
                                        aria-hidden="true"
                                        className="h-4 w-4 shrink-0 text-[var(--ls-ink-quiet)]"
                                    />
                                    <span className="ls-nums">{totalLessons} videos</span>
                                </li>
                                <li className="flex items-center gap-2.5 text-sm text-[var(--ls-ink)]">
                                    <Smartphone
                                        aria-hidden="true"
                                        className="h-4 w-4 shrink-0 text-[var(--ls-ink-quiet)]"
                                    />
                                    Learn at your own pace
                                </li>
                            </ul>
                        </Panel>
                    </section>
                </aside>

                <div
                    data-testid="module-content-scroll"
                    className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1"
                >
                    <section id="module-curriculum" aria-labelledby="content-heading" className="space-y-3">
                        <SectionHeading
                            id="content-heading"
                            title="Course content"
                            count={`${totalLessons} videos · ${formatDuration(totalDuration)}`}
                        />
                        <Panel className="overflow-hidden">
                            <ol className="divide-y divide-[var(--ls-divider)]">
                                {course.sections?.map((section, idx) => {
                                    const isSectionAccessible =
                                        course.accessibleSectionIds?.includes(section.sectionId);
                                    return (
                                        <li key={section.sectionId} id={`submodule-${section.sectionId}`} className="scroll-mt-28 p-4 sm:p-4">
                                            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                                                <h3 className="text-sm font-semibold text-[var(--ls-ink)]">
                                                    <span className="ls-nums text-[var(--ls-ink-quiet)]">
                                                        {idx + 1}.
                                                    </span>{" "}
                                                    {section.title}
                                                </h3>
                                                <span className="ls-nums text-xs text-[var(--ls-ink-quiet)]">{formatDuration(getVideoDuration(section.lessons))}</span>
                                                {isSectionAccessible && !isEnrolled ? (
                                                    <StatusPill tone="ok" icon={<Check className="h-3 w-3" />}>
                                                        Owned
                                                    </StatusPill>
                                                ) : null}
                                            </div>

                                            <SectionPurchaseActions course={course} section={section} />
                                            {section.description ? (
                                                <p className="mt-1.5 text-sm text-[var(--ls-ink-quiet)]">
                                                    {section.description}
                                                </p>
                                            ) : null}

                                            <ol className="mt-3 space-y-0.5">
                                                {section.lessons?.map((lesson, lessonIdx) => {
                                                    const locked =
                                                        !isSectionAccessible && !isEnrolled;
                                                    return (
                                                        <li
                                                            key={lesson.lessonId}
                                                            className={cn(
                                                                "flex items-center gap-2 rounded-md py-1.5 text-sm sm:gap-3 sm:px-2",
                                                            )}
                                                        >
                                                            <span className="ls-nums w-5 shrink-0 text-xs text-[var(--ls-ink-quiet)]">
                                                                {lessonIdx + 1}
                                                            </span>
                                                            <span className={cn("flex min-w-0 flex-1 items-center gap-2", locked ? "text-[var(--ls-ink-quiet)]" : "text-[var(--ls-ink)]")}>
                                                                <span className="min-w-0 [overflow-wrap:anywhere]">{lesson.title}</span>
                                                                {locked ? (
                                                                    <>
                                                                        <Lock
                                                                            aria-hidden="true"
                                                                            className="h-3.5 w-3.5 shrink-0 text-[var(--ls-ink-quiet)]"
                                                                        />
                                                                        <span className="sr-only">
                                                                            — locked
                                                                        </span>
                                                                    </>
                                                                ) : null}
                                                            </span>
                                                            {lesson.duration ? (
                                                                <span className="ls-nums shrink-0 text-xs text-[var(--ls-ink-quiet)]">
                                                                    {formatDuration(
                                                                        lesson.duration,
                                                                    )}
                                                                </span>
                                                            ) : null}
                                                        </li>
                                                    );
                                                })}
                                            </ol>
                                        </li>
                                    );
                                })}
                            </ol>
                        </Panel>
                    </section>

                    {course.instructor ? (
                        <section aria-labelledby="instructor-heading" className="space-y-3">
                            <SectionHeading id="instructor-heading" title="Instructor" />
                            <Panel className="p-4">
                                <div className="flex items-center gap-4">
                                    <InstructorAvatar size={56} />
                                    <div className="min-w-0">
                                        <p className="font-medium text-[var(--ls-ink)]">{instructorName(course.instructor)}</p>
                                        <p className="text-sm text-[var(--ls-ink-quiet)]">Your Phantom King tutor</p>
                                    </div>
                                </div>
                            </Panel>
                        </section>
                    ) : null}
                </div>
            </div>
        </LearningSurface>
    );
}
