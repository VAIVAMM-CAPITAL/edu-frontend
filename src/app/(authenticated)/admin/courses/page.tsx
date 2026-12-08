"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { AlarmClock, BookOpen, ChevronLeft, ChevronRight, ExternalLink, FolderTree, IndianRupee, LayoutList, MoreVertical, PlayCircle, Plus, Search, SlidersHorizontal } from "lucide-react";
import { PageLoader } from "@/components/ui/page-loader";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StatusPill, type StatusTone } from "@/components/learning/status-pill";
import { instructorName } from "@/components/course/instructor-avatar";
import { useCourses } from "@/features/courses/hooks/use-courses";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { useEnrollments } from "@/features/enrollments/hooks/use-enrollments";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { VideoLibrary } from "@/features/courses/components/video-library";
import { ModuleCover } from "@/features/courses/components/module-cover";
import type { CourseFilters } from "@/features/courses/types";
import { useDebounce } from "@/hooks/use-debounce";
import { analyticsApi } from "@/lib/api/services/analytics";
import { queryKeys } from "@/lib/query-keys";
import { formatDuration } from "@/lib/duration";
import { formatMoney } from "@/lib/market";
import { cn } from "@/lib/utils";
import styles from "@/features/courses/components/module-manager.module.css";

type StatusFilter = "all" | "PUBLISHED" | "DRAFT";
type CourseRow = NonNullable<ReturnType<typeof useCourses>["data"]>["data"][number];

const PAGE_SIZE = 8;
const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "PUBLISHED", label: "Published" },
    { value: "DRAFT", label: "Draft" },
];
/** Readable tones for category names and learner initials, taken from the module illustrations. */
const TONES = ["#8a6516", "#16794a", "#b4521e", "#3f49b8", "#7a3f93", "#0c7a72"];
const toneOf = (value: string) => TONES[[...value].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TONES.length];

/** One status per module: publishing state, with review only when it needs attention. */
function moduleStatus(course: CourseRow): { label: string; tone: StatusTone } {
    if (course.reviewStatus === "PENDING_REVIEW") return { label: "In review", tone: "warn" };
    if (course.reviewStatus === "CHANGES_REQUESTED") return { label: "Changes requested", tone: "warn" };
    if (course.reviewStatus === "REJECTED") return { label: "Rejected", tone: "risk" };
    if (course.status === "PUBLISHED") return { label: "Published", tone: "ok" };
    if (course.status === "DRAFT") return { label: "Draft", tone: "neutral" };
    return { label: "Archived", tone: "neutral" };
}

/** 1 2 3 … 8 around the current page. */
function pageNumbers(current: number, total: number): (number | "gap")[] {
    const wanted = [...new Set([1, 2, 3, current - 1, current, current + 1, total])].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
    return wanted.flatMap((page, index) => (index && page - wanted[index - 1] > 1 ? ["gap" as const, page] : [page]));
}

export default function AdminModulesPage() {
    const [view, setView] = useState<"catalogue" | "library">("catalogue");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 400);
    const [status, setStatus] = useState<StatusFilter>("all");
    const [category, setCategory] = useState("all");
    const [page, setPage] = useState(1);

    const filters: CourseFilters = {
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
        categoryId: category === "all" ? undefined : category,
        page,
        limit: PAGE_SIZE,
    };
    const { data, isLoading, isError, isFetching, refetch } = useCourses({ enabled: true, filters });
    const catalogue = useCourses({ enabled: true, filters: { limit: 50 } });
    const library = useVideoLibrary();
    const enrolments = useEnrollments({ enabled: true, filters: { limit: 100 } });
    const categoriesQuery = useCategories({ enabled: true });
    const categories = useMemo(() => {
        const raw = categoriesQuery.data as unknown;
        const list = Array.isArray(raw) ? raw : (raw as { data?: unknown[] } | undefined)?.data ?? [];
        return (list as { categoryId: string; name: string }[]).filter((item) => item?.categoryId && item?.name);
    }, [categoriesQuery.data]);

    const rows = data?.data ?? [];
    const total = data?.pagination?.total ?? rows.length;
    const totalPages = data?.pagination?.totalPages ?? 1;
    const currentPage = data?.pagination?.page ?? page;
    const first = rows.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;

    // Content per module, from the video library (modules with playable videos).
    const content = useMemo(() => new Map((library.data?.data ?? []).map((module) => [module.courseId, module])), [library.data]);
    const performance = useQueries({ queries: rows.map((course) => ({ queryKey: queryKeys.analytics.coursePerformance(course.courseId), queryFn: () => analyticsApi.getCoursePerformance(course.courseId), staleTime: 60_000 })) });
    // The latest learners of each module, as initials.
    const learners = useMemo(() => {
        const map = new Map<string, string[]>();
        for (const row of (enrolments.data?.data ?? []) as { courseId: string; userInfo?: { firstName?: string | null; lastName?: string | null; email?: string } }[]) {
            const initials = [row.userInfo?.firstName?.[0], row.userInfo?.lastName?.[0]].filter(Boolean).join("").toUpperCase() || row.userInfo?.email?.[0]?.toUpperCase();
            const list = map.get(row.courseId) ?? [];
            if (initials && list.length < 4) map.set(row.courseId, [...list, initials]);
        }
        return map;
    }, [enrolments.data]);
    const unpriced = (catalogue.data?.data ?? []).filter((course) => course.price === null).length;
    const activeFilters = Number(!!debouncedSearch) + Number(status !== "all") + Number(category !== "all");

    return (
        <div className={cn("learning-surface", styles.page)} style={{ background: "transparent" }}>
            <div className={styles.top}>
                <div className="min-w-0">
                    <h1>Module manager</h1>
                    <p>Review and manage every module: what it contains, its status and its price.</p>
                </div>
                <div className={styles.actions}>
                    <button type="button" className={styles.button} aria-pressed={view === "library"} onClick={() => setView(view === "library" ? "catalogue" : "library")}>
                        <FolderTree aria-hidden="true" />Video library
                    </button>
                    <Popover>
                        <PopoverTrigger asChild>
                            <button type="button" className={styles.button}><SlidersHorizontal aria-hidden="true" />Search & filter{activeFilters ? <span className={styles.count}>{activeFilters}</span> : null}</button>
                        </PopoverTrigger>
                        <PopoverContent align="end" className="w-[min(340px,calc(100vw-32px))] space-y-4 p-4">
                            <div className="relative">
                                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input aria-label="Search modules" placeholder="Search modules by title…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="h-10 pl-9" />
                            </div>
                            <div role="group" aria-label="Filter by status" className="grid grid-cols-3 rounded-lg bg-muted p-1">
                                {STATUS_FILTERS.map((item) => (
                                    <button key={item.value} type="button" aria-pressed={status === item.value} onClick={() => { setStatus(item.value); setPage(1); }} className={cn("min-h-9 rounded-md px-2 text-sm", status === item.value ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}>{item.label}</button>
                                ))}
                            </div>
                            <Select value={category} onValueChange={(value) => { setCategory(value); setPage(1); }}>
                                <SelectTrigger aria-label="Filter by category" className="h-10 w-full"><SelectValue placeholder="All categories" /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All categories</SelectItem>
                                    {categories.map((item) => <SelectItem key={item.categoryId} value={item.categoryId}>{item.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <Button type="button" variant="outline" className="w-full" disabled={!search && !activeFilters} onClick={() => { setSearch(""); setStatus("all"); setCategory("all"); setPage(1); }}>Clear filters</Button>
                        </PopoverContent>
                    </Popover>
                    <Link href="/admin/courses/new" className={cn(styles.button, styles.primary)}><Plus aria-hidden="true" />Create module</Link>
                </div>
            </div>

            {view === "library" ? (
                <section aria-label="Video library" className={styles.library}>
                    <p className="mb-4 text-sm text-[var(--sh-quiet)]">Published modules with videos, grouped by folder: module → submodule → videos.</p>
                    <VideoLibrary place="admin" search={search} />
                </section>
            ) : isLoading ? (
                <PageLoader variant="section" label="Loading modules" />
            ) : isError ? (
                <div className={styles.message}>
                    <EmptyState title="Modules could not be loaded" description="Check the connection and try again." illustration="/illustrations/no_data.svg" />
                    <div className="mt-4 text-center"><Button variant="outline" onClick={() => void refetch()}>Try again</Button></div>
                </div>
            ) : rows.length === 0 ? (
                <div className={styles.message}>
                    <EmptyState title="No modules match" description={activeFilters ? "Try another search or clear the filters." : "Modules appear here once they are created."} illustration="/illustrations/no_data.svg" />
                </div>
            ) : (
                <>
                    <ul className={cn(styles.grid, "transition-opacity", isFetching && "opacity-70")} data-testid="modules-grid">
                        {rows.map((course, index) => {
                            const state = moduleStatus(course);
                            const media = content.get(course.courseId);
                            const href = `/admin/courses/${course.courseId}`;
                            const enrolled = performance[index]?.data?.enrollments;
                            const faces = learners.get(course.courseId) ?? [];
                            const categoryName = course.category?.name ?? "Uncategorised";
                            return (
                                <li key={course.courseId} className={styles.card}>
                                    <ModuleCover title={course.title} thumbnail={course.thumbnail} className={styles.cover}>
                                        {state.label !== "Published" ? <span className={styles.status}><StatusPill tone={state.tone}>{state.label}</StatusPill></span> : <span className="sr-only">Published</span>}
                                    </ModuleCover>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <button type="button" className={styles.more} style={{ minHeight: 0 }} aria-label={`More actions for ${course.title}`}><MoreVertical aria-hidden="true" /></button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem asChild><Link href={href}><BookOpen className="mr-2 h-4 w-4" aria-hidden="true" />Manage module</Link></DropdownMenuItem>
                                            <DropdownMenuItem asChild><Link href={`${href}?tab=pricing`}><IndianRupee className="mr-2 h-4 w-4" aria-hidden="true" />Prices</Link></DropdownMenuItem>
                                            <DropdownMenuItem asChild><Link href={`${href}?tab=learner-page`}><LayoutList className="mr-2 h-4 w-4" aria-hidden="true" />Learner page content</Link></DropdownMenuItem>
                                            <DropdownMenuItem asChild><Link href={`${href}?tab=curriculum`}><PlayCircle className="mr-2 h-4 w-4" aria-hidden="true" />Curriculum</Link></DropdownMenuItem>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem asChild><a href={`/courses/${course.courseId}`} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />View on website</a></DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                    <div className={styles.body}>
                                        <div className={styles.row}>
                                            <span className={styles.pill} style={{ "--tone": `light-dark(${toneOf(categoryName)}, color-mix(in srgb, ${toneOf(categoryName)} 45%, #fff))` } as React.CSSProperties}>{categoryName}</span>
                                            <span className={styles.clock}>{media ? <><AlarmClock aria-hidden="true" />{formatDuration(media.duration)}</> : "No videos yet"}</span>
                                        </div>
                                        <h2 className={styles.title}><Link href={href}>{course.title}</Link></h2>
                                        <p className={styles.by}>{media ? `${media.videoCount} videos · ${media.sections.length} submodules` : `by ${instructorName(course.instructor)}`}</p>
                                        <div className={cn(styles.row, styles.bottom)}>
                                            <span className={styles.people} title="Learners enrolled in this module">
                                                {faces.map((face, position) => <i key={position} aria-hidden="true" style={{ "--face": TONES[(index + position) % TONES.length] } as React.CSSProperties}>{face}</i>)}
                                                <b>{enrolled === undefined ? "…" : !faces.length ? `${enrolled} enrolled` : enrolled > faces.length ? `+${enrolled - faces.length}` : null}{faces.length ? <span className="sr-only">{`${enrolled ?? ""} enrolled`}</span> : null}</b>
                                            </span>
                                            <span className={styles.price}>{course.price === null ? <Link href={`${href}?tab=pricing`}>Set price</Link> : formatMoney(course.price, course.currency).replace(/\.00$/, "")}</span>
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <div className={styles.bar}>
                        <ul data-testid="module-stats">
                            <li>Showing {first} to {first + rows.length - 1} of {total}</li>
                            {library.data ? <li>{library.data.totalVideos} published videos · {formatDuration(library.data.data.reduce((sum, module) => sum + (module.duration || 0), 0))}</li> : null}
                            <li>{unpriced ? `${unpriced} not priced` : "Every module has a price"}</li>
                        </ul>
                        <nav className={styles.pages} aria-label="Modules pages">
                            <button type="button" aria-label="Previous page" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1 || isFetching}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
                            {pageNumbers(currentPage, totalPages).map((number, position) => number === "gap" ? <span key={`gap-${position}`} aria-hidden="true">…</span> : <button key={number} type="button" aria-label={`Page ${number}`} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)}>{number}</button>)}
                            <button type="button" aria-label="Next page" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages || isFetching}><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
                        </nav>
                    </div>
                </>
            )}
        </div>
    );
}
