"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Award, BookOpen, CheckCircle2, ClipboardCheck, PlayCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SocialLinks } from "@/components/marketing/SocialLinks";
import { CourseCarousel } from "@/components/ui/course-carousel";
import { CourseCarouselSkeleton } from "@/components/ui/course-carousel-skeleton";
import { ContinueWatchingCarousel } from "@/components/ui/continue-watching-carousel";
import { WelcomeHero } from "@/features/onboarding/welcome-hero";
import { MembershipCard } from "@/features/plans/components/membership-card";
import { ColumnChart, DashCard, dashboardStyles as styles, Meters, SortableTable, StatRow, TONES, Trend } from "@/components/dashboard/dashboard-parts";
import { LearningActivity } from "@/features/enrollments/components/learning-activity";
import { useMyModules, type MyModule } from "@/features/enrollments/hooks/use-my-modules";
import { certificateKeys, certificatesApi } from "@/features/certificates/certificates.api";
import { useCourses } from "@/features/courses/hooks/use-courses";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { isVisibleLearningCourse } from "@/features/courses/catalogue-visibility";
import { useAuthStore } from "@/lib/store/auth-store";
import { cn } from "@/lib/utils";

const FILTERS = [{ value: "all", label: "All modules" }, { value: "open", label: "In progress" }, { value: "done", label: "Completed" }] as const;
type Row = Pick<MyModule, "courseId" | "title" | "watched" | "videos" | "percent" | "complete"> & { status: string; owned: boolean };
const statusOf = (module: MyModule) => (module.complete ? "Completed" : module.watched > 0 ? "In progress" : "Not started");

export default function LearnerDashboardPage() {
    const { user, isHydrated } = useAuthStore();
    const { modules, isLoading, isError, retry } = useMyModules();
    const certificates = useQuery({ queryKey: certificateKeys.mine(), queryFn: certificatesApi.mine, enabled: isHydrated && !!user?.id });
    const planStatus = useQuery({ queryKey: [...certificateKeys.all, "plan-progress", user?.id], queryFn: certificatesApi.plans, enabled: isHydrated && !!user?.id });
    const { data: allCourses, isLoading: coursesLoading } = useCourses({ enabled: true, filters: { status: "PUBLISHED", limit: 30 } });
    const { data: categories } = useCategories();
    const library = useVideoLibrary();
    const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");

    // Continue is a personal queue: owned modules with videos that are not finished, most recent first.
    const continuing = useMemo(() => {
        const open = new Map(modules.filter((module) => !module.complete && (module.library?.videoCount ?? 0) > 0).map((module) => [module.courseId, module.progress?.lastAccessed ?? module.enrolledAt]));
        return (allCourses?.data ?? []).filter((course) => isVisibleLearningCourse(course) && open.has(course.courseId)).sort((a, b) => Date.parse(open.get(b.courseId)!) - Date.parse(open.get(a.courseId)!)).slice(0, 10);
    }, [allCourses, modules]);
    const recentlyAdded = useMemo(() => (allCourses?.data ?? []).filter((course) => isVisibleLearningCourse(course)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10), [allCourses]);
    const categoryCarousels = useMemo(() => (categories ?? []).slice(0, 3).map((category) => ({ category, courses: (allCourses?.data ?? []).filter((course) => course.categoryId === category.categoryId && isVisibleLearningCourse(course)).slice(0, 10) })).filter((item) => item.courses.length), [categories, allCourses]);

    const watched = modules.reduce((sum, module) => sum + module.watched, 0);
    const videos = modules.reduce((sum, module) => sum + module.videos, 0);
    const completed = modules.filter((module) => module.complete).length;
    const quizzes = modules.flatMap((module) => (module.progress?.lessons ?? []).filter((lesson) => lesson.type === "QUIZ"));
    const overall = modules.length ? Math.round(modules.reduce((sum, module) => sum + module.percent, 0) / modules.length) : 0;
    const charted = modules.filter((module) => filter === "all" || (filter === "done" ? module.complete : !module.complete)).slice(0, 5);
    const plan = planStatus.data?.[0];
    // Owned modules first, then the rest of the library so the whole path is visible.
    const rows: Row[] = [
        ...modules.map((module) => ({ ...module, status: statusOf(module), owned: true })),
        ...(library.data?.data ?? []).filter((item) => !modules.some((module) => module.courseId === item.courseId)).map((item) => ({ courseId: item.courseId, title: item.title, watched: 0, videos: item.videoCount, percent: 0, complete: false, status: "Not added", owned: false })),
    ].slice(0, 8);
    const empty = !isLoading && !isError && modules.length === 0;

    return (
        <div className={cn("learning-surface", styles.page)}>
            <div className={styles.welcome}><h1>Welcome back{user?.firstName ? `, ${user.firstName}` : ""}</h1></div>
            <StatRow label="Your totals" loading={isLoading} items={[
                { label: "My modules", value: String(modules.length), icon: BookOpen, tone: TONES.gold },
                { label: "Videos watched", value: String(watched), icon: PlayCircle, tone: TONES.green },
                { label: "Modules completed", value: String(completed), icon: CheckCircle2, tone: TONES.amber },
                { label: "Certificates", value: String(certificates.data?.length ?? 0), icon: Award, tone: TONES.ink },
            ]} />

            {isError ? <p role="alert" className="mb-4 rounded-xl border border-[var(--sh-line)] p-4 text-sm">Your progress could not be loaded. <button type="button" className="underline" onClick={retry}>Try again</button></p> : null}

            <div className={styles.columns}>
                <div className={styles.stack}>
                    <DashCard id="progress-heading" title="Your module progress" action={
                        <Select value={filter} onValueChange={(next) => setFilter(next as typeof filter)}>
                            <SelectTrigger aria-label="Show modules" className={styles.select}><SelectValue /></SelectTrigger>
                            <SelectContent>{FILTERS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
                        </Select>
                    }>
                        {charted.length ? (
                            <ColumnChart unit="progress" suffix="%" max={100} data={charted.map((module) => ({ key: module.courseId, label: module.title, value: module.percent }))} figure={<><strong>{overall}%</strong><Trend change={null} label="Overall progress" /></>} />
                        ) : (
                            <div className={styles.empty}>
                                <p>{isLoading ? "Loading your modules…" : empty ? "Your progress starts with your first module." : "No modules in this view."}</p>
                                {empty ? <Link href="/learner/courses" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[var(--sh-solid)] px-4 font-medium text-[var(--sh-solid-ink)]">Browse modules</Link> : null}
                            </div>
                        )}
                    </DashCard>
                    {!isLoading && rows.length ? (
                        <DashCard id="learning-heading" title="Learning breakdown">
                            <SortableTable
                                caption="Modules, videos watched and progress"
                                rows={rows}
                                rowKey={(module) => module.courseId}
                                columns={[
                                    { key: "title", label: "Module", value: (module) => module.title, render: (module) => <Link href={`/learner/courses/${module.courseId}${module.owned ? "/watch" : ""}`}>{module.title}</Link> },
                                    { key: "videos", label: "Videos", value: (module) => module.watched, render: (module) => `${module.watched} / ${module.videos}` },
                                    { key: "progress", label: "Progress", value: (module) => module.percent, render: (module) => `${module.percent}%` },
                                    { key: "status", label: "Status", value: (module) => module.status, render: (module) => <span className={module.complete ? styles.accent : module.owned ? undefined : "text-[var(--sh-quiet)]"}>{module.status}</span> },
                                ]}
                            />
                        </DashCard>
                    ) : null}
                </div>
                <div className={styles.stack}>
                    <LearningActivity modules={modules} loading={isLoading} />
                    <DashCard id="goals-heading" title="Lessons & quiz overview" ruled>
                        <Meters items={[
                            { key: "videos", label: "Videos watched", icon: PlayCircle, value: watched, total: videos, from: "#16794a", to: "#3cc98a", note: videos ? `${Math.round((watched / videos) * 100)}%` : undefined },
                            { key: "quizzes", label: "Quizzes passed", icon: ClipboardCheck, value: quizzes.filter((quiz) => quiz.completed).length, total: quizzes.length, from: "#b8892c", to: "#ecd08d" },
                            { key: "modules", label: "Modules completed", icon: CheckCircle2, value: completed, total: modules.length, from: "#c96a1b", to: "#f3b46f" },
                            { key: "plan", label: plan ? `${plan.planName} certificate` : "Plan certificate", icon: Award, value: plan?.modulesCompleted ?? 0, total: plan?.modulesTotal ?? 0, text: plan ? undefined : "No plan yet", from: "#3b342b", to: "#a08a63", note: plan?.eligible ? "Ready" : undefined },
                        ]} />
                    </DashCard>
                </div>
            </div>

            <div className="mt-4 space-y-6">
                <MembershipCard />
                {coursesLoading || isLoading ? <CourseCarouselSkeleton title="Continue learning" /> : null}
                {continuing.length ? <section aria-label="Continue learning"><ContinueWatchingCarousel courses={continuing} /></section> : null}
                <div data-layout-roomy><WelcomeHero /></div>
                {recentlyAdded.length ? <CourseCarousel title="Recently added" courses={recentlyAdded} /> : null}
                {categoryCarousels.map(({ category, courses }) => <section key={category.categoryId} aria-label={`Browse ${category.name}`}><CourseCarousel title={`Browse ${category.name}`} courses={courses} /></section>)}
                <footer role="contentinfo" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--sh-line)] pt-3 text-xs text-[var(--sh-quiet)] [--gold-bright:var(--sh-gold)] [--text-secondary:var(--sh-quiet)]"><Link href="/contact" className="hover:underline">Help & support</Link><Link href="/privacy-policy" className="hover:underline">Privacy policy</Link><Link href="/terms-of-service" className="hover:underline">Terms of service</Link><Link href="/risk-disclosure" className="hover:underline">Risk disclosure</Link><span className="ml-auto"><SocialLinks /></span></footer>
            </div>
        </div>
    );
}
