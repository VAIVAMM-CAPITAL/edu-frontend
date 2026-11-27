"use client";

import Link from "next/link";
import { useModuleReview } from "@/features/courses/hooks/use-module-review";
import { use, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    BookOpen,
    CheckCircle2,
    Clock3,
    ExternalLink,
    FileText,
    IndianRupee,
    LayoutList,
    Layers,
    PlayCircle,
    ShieldCheck,
    Tag,
    User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SecureImage } from "@/components/ui/secure-image";
import { SecureVideoPlayer } from "@/components/ui/secure-video-player";
import { PageLoader } from "@/components/ui/page-loader";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LearningSurface, Panel } from "@/components/learning/learning-surface";
import { StatusPill, type StatusTone } from "@/components/learning/status-pill";
import { useCourse } from "@/features/courses/hooks/use-courses";
import { CourseExpectationsEditor } from "@/features/courses/components/course-expectations-editor";
import { RecommendedFirstEditor } from "@/features/courses/components/recommended-first-editor";
import { SubmodulePricesPanel } from "@/features/pricing/submodule-prices-panel";
import { CountryPricesPanel } from "@/features/pricing/country-prices-panel";
import { formatDuration } from "@/lib/duration";
import { CardTitle } from "./components/card-title";
import { ModuleStats } from "./components/ModuleStats";
import { CurriculumTab } from "./components/CurriculumTab";
import { ReviewPanel } from "./components/ReviewPanel";

const TABS = [
    { value: "overview", label: "Overview", icon: LayoutList },
    { value: "pricing", label: "Pricing", icon: IndianRupee },
    { value: "learner-page", label: "Learner page", icon: FileText },
    { value: "curriculum", label: "Curriculum", icon: Layers },
    { value: "review", label: "Review", icon: ShieldCheck },
] as const;
type TabValue = (typeof TABS)[number]["value"];
const isTab = (value: string | null): value is TabValue => TABS.some((tab) => tab.value === value);

const dateLabel = (value?: string) => (value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

function moduleState(status?: string, review?: string): { label: string; tone: StatusTone } {
    if (review === "PENDING_REVIEW") return { label: "In review", tone: "warn" };
    if (review === "CHANGES_REQUESTED") return { label: "Changes requested", tone: "warn" };
    if (review === "REJECTED") return { label: "Rejected", tone: "risk" };
    if (status === "PUBLISHED") return { label: "Published", tone: "ok" };
    if (status === "DRAFT") return { label: "Draft", tone: "neutral" };
    return { label: "Archived", tone: "neutral" };
}

export default function AdminModulePage({ params }: { params: Promise<{ courseId: string }> }) {
    const { courseId } = use(params);
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { data: course, isLoading } = useCourse({ enabled: true, courseId });
    const { form, reviewAction, setReviewAction, approveMutation, rejectMutation, requestChangesMutation, handleApprove, handleRequestChanges, handleReject } = useModuleReview(course?.courseId);
    const [previewVideo, setPreviewVideo] = useState<{ lessonId: string; title: string; sectionTitle: string } | null>(null);

    // The open tab lives in the address (?tab=pricing), so list links and refreshes land on it.
    const requested = searchParams.get("tab");
    const [tab, setTab] = useState<TabValue>(isTab(requested) ? requested : "overview");
    useEffect(() => {
        if (isTab(requested)) setTab(requested);
        else if (typeof window !== "undefined" && window.location.hash === "#prices") setTab("pricing");
    }, [requested]);
    const changeTab = (value: string) => {
        if (!isTab(value)) return;
        setTab(value);
        const next = new URLSearchParams(searchParams.toString());
        if (value === "overview") next.delete("tab");
        else next.set("tab", value);
        router.replace(`${pathname}${next.size ? `?${next.toString()}` : ""}`, { scroll: false });
    };


    const stats = useMemo(() => {
        const sections = course?.sections ?? [];
        const lessons = sections.flatMap((section) => section.lessons ?? []);
        const videos = lessons.filter((lesson) => lesson.type === "VIDEO");
        return {
            submodules: sections.filter((section) => section.lessons?.some((lesson) => lesson.type === "VIDEO")).length,
            videos: videos.length,
            quizzes: lessons.filter((lesson) => lesson.type === "QUIZ").length,
            duration: videos.reduce((sum, lesson) => sum + (lesson.duration || 0), 0),
        };
    }, [course?.sections]);

    if (isLoading) {
        return (
            <LearningSurface width="wide">
                <PageLoader label="Loading module" />
            </LearningSurface>
        );
    }
    if (!course) {
        return (
            <LearningSurface width="wide">
                <Panel className="p-8 text-center">
                    <h1 className="text-lg font-semibold text-[var(--ls-ink)]">Module not found</h1>
                    <p className="mt-1 text-sm text-[var(--ls-ink-quiet)]">It may have been removed, or the link is incomplete.</p>
                    <Button asChild variant="outline" className="mt-4"><Link href="/admin/courses">Back to modules</Link></Button>
                </Panel>
            </LearningSurface>
        );
    }

    const state = moduleState(course.status, course.reviewStatus);
    const instructor = [course.instructor?.firstName, course.instructor?.lastName].filter(Boolean).join(" ") || course.instructor?.email || "Not set";

    return (
        <LearningSurface width="wide">
            {/* Header */}
            <div className="mb-6">
                <Link href="/admin/courses" className="inline-flex items-center gap-1.5 text-sm text-[var(--ls-ink-quiet)] hover:text-[var(--ls-ink)]">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />Modules
                </Link>
                <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 items-start gap-4">
                        <span className="relative hidden h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] sm:flex">
                            {course.thumbnail ? <SecureImage src={course.thumbnail} alt="" className="h-full w-full object-cover" /> : <BookOpen className="h-6 w-6 text-[var(--ls-ink-quiet)]" aria-hidden="true" />}
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-[var(--ls-ink)] sm:text-[1.75rem]">{course.title}</h1>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[var(--ls-ink-quiet)]">
                                <StatusPill tone={state.tone}>{state.label}</StatusPill>
                                <span className="inline-flex items-center gap-1"><Tag className="h-3.5 w-3.5" aria-hidden="true" />{course.category?.name ?? "Uncategorised"}</span>
                                <span className="ls-nums">{stats.videos} videos · {stats.submodules} submodules{stats.quizzes ? ` · ${stats.quizzes} quiz${stats.quizzes === 1 ? "" : "zes"}` : ""}</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                        <Button asChild variant="outline" size="sm" className="gap-1.5">
                            <a href={`/courses/${course.courseId}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />View on website</a>
                        </Button>
                        <Button size="sm" className="gap-1.5" onClick={() => changeTab("pricing")}><IndianRupee className="h-4 w-4" aria-hidden="true" />Edit prices</Button>
                    </div>
                </div>
            </div>

            <Tabs value={tab} onValueChange={changeTab} className="space-y-6">
                <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    <TabsList className="h-auto w-max gap-1 bg-[var(--ls-neutral-tint)] p-1">
                        {TABS.map(({ value, label, icon: Icon }) => (
                            <TabsTrigger key={value} value={value} className="gap-2 px-3.5 py-2">
                                <Icon className="h-4 w-4" aria-hidden="true" />{label}
                                {value === "review" && (state.tone === "warn" || state.tone === "risk") ? <span className="h-2 w-2 rounded-full bg-[var(--ls-warn)]" aria-label="needs attention" /> : null}
                            </TabsTrigger>
                        ))}
                    </TabsList>
                </div>

                {/* Overview */}
                <TabsContent value="overview" className="mt-0 space-y-6">
                    <ModuleStats stats={stats} />
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                        <Panel className="overflow-hidden">
                            <CardTitle title="About this module" description="As learners see it on the module page." />
                            <div className="p-5">
                                <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ls-ink)]">{course.description || "No description yet."}</p>
                            </div>
                        </Panel>
                        <Panel className="overflow-hidden">
                            <CardTitle title="Details" />
                            <dl className="divide-y divide-[var(--ls-divider)] text-sm">
                                {[
                                    { icon: User, label: "Instructor", value: instructor },
                                    { icon: Tag, label: "Category", value: course.category?.name ?? "Uncategorised" },
                                    { icon: CheckCircle2, label: "Status", value: <StatusPill tone={state.tone}>{state.label}</StatusPill> },
                                    { icon: Clock3, label: "Created", value: dateLabel(course.createdAt) },
                                    { icon: Clock3, label: "Last updated", value: dateLabel(course.updatedAt) },
                                ].map(({ icon: Icon, label, value }) => (
                                    <div key={label} className="flex items-center justify-between gap-3 px-5 py-3">
                                        <dt className="flex items-center gap-2 text-[var(--ls-ink-quiet)]"><Icon className="h-4 w-4" aria-hidden="true" />{label}</dt>
                                        <dd className="min-w-0 truncate text-right font-medium text-[var(--ls-ink)]">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </Panel>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        {[
                            { tab: "pricing", title: "Pricing", text: "Module and submodule prices for each country.", icon: IndianRupee },
                            { tab: "learner-page", title: "Learner page", text: "What learners will learn, who it's for, suggested first module.", icon: FileText },
                            { tab: "curriculum", title: "Curriculum", text: "Submodules, videos and quizzes, with previews.", icon: Layers },
                        ].map((item) => (
                            <button key={item.tab} type="button" onClick={() => changeTab(item.tab)} className="group flex items-start gap-3 rounded-xl border border-[var(--ls-divider)] bg-[var(--ls-paper)] p-4 text-left transition-colors hover:border-[var(--ls-accent)]/60 hover:bg-[var(--ls-paper-quiet)]">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ls-neutral-tint)] text-[var(--ls-ink)]"><item.icon className="h-4 w-4" aria-hidden="true" /></span>
                                <span className="min-w-0">
                                    <span className="block font-medium text-[var(--ls-ink)] group-hover:underline">{item.title}</span>
                                    <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ls-ink-quiet)]">{item.text}</span>
                                </span>
                            </button>
                        ))}
                    </div>
                </TabsContent>

                {/* Pricing */}
                <TabsContent value="pricing" className="mt-0 space-y-6" id="prices">
                    <Panel className="overflow-hidden">
                        <CardTitle title="Module price by country" description="The full module, with every submodule. Each amount is charged exactly as entered, in that country's own currency; nothing is converted." />
                        <div className="p-5"><CountryPricesPanel courseId={courseId} /></div>
                    </Panel>
                    <Panel className="overflow-hidden">
                        <CardTitle title="Submodule prices" description="Optional: sell a single submodule on its own. Countries left blank don't sell it separately." />
                        <div className="p-5"><SubmodulePricesPanel courseId={courseId} sections={course.sections ?? []} /></div>
                    </Panel>
                </TabsContent>

                {/* Learner page */}
                <TabsContent value="learner-page" className="mt-0">
                    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] xl:items-start">
                        <CourseExpectationsEditor key={course.courseId} course={course} />
                        <RecommendedFirstEditor key={`first-${course.courseId}:${course.recommendedFirstCourseId ?? ""}`} course={course} />
                    </div>
                </TabsContent>

                {/* Curriculum */}
                <TabsContent value="curriculum" className="mt-0 space-y-3">
                    <CurriculumTab
                        sections={course.sections ?? []}
                        stats={stats}
                        onPreviewVideo={setPreviewVideo}
                    />
                </TabsContent>

                {/* Review */}
                <TabsContent value="review" className="mt-0">
                    <ReviewPanel
                        state={state}
                        courseStatus={course.status}
                        reviewStatus={course.reviewStatus}
                        form={form}
                        reviewAction={reviewAction}
                        setReviewAction={setReviewAction}
                        handleApprove={handleApprove}
                        handleRequestChanges={handleRequestChanges}
                        handleReject={handleReject}
                        approveMutation={approveMutation}
                        requestChangesMutation={requestChangesMutation}
                        rejectMutation={rejectMutation}
                    />
                </TabsContent>
            </Tabs>

            <Dialog open={!!previewVideo} onOpenChange={(open) => !open && setPreviewVideo(null)}>
                <DialogContent className="max-h-[90vh] max-w-4xl">
                    <DialogHeader>
                        <DialogTitle>{previewVideo?.title}</DialogTitle>
                        <DialogDescription>{previewVideo?.sectionTitle} · admin preview</DialogDescription>
                    </DialogHeader>
                    <div className="aspect-video w-full overflow-hidden rounded-lg bg-black">
                        {previewVideo?.lessonId ? <SecureVideoPlayer lessonId={previewVideo.lessonId} showStatus /> : null}
                    </div>
                </DialogContent>
            </Dialog>
        </LearningSurface>
    );
}
