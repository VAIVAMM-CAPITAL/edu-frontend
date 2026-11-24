"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, ChevronRight, Clock3, ExternalLink, FolderTree, IndianRupee, LayoutList, MoreHorizontal, PlayCircle, Search, Tag } from "lucide-react";
import { PageLoader } from "@/components/ui/page-loader";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LearningPageHeader, LearningSurface, Panel } from "@/components/learning/learning-surface";
import { StatusPill, type StatusTone } from "@/components/learning/status-pill";
import { SecureImage } from "@/components/ui/secure-image";
import { useCourses } from "@/features/courses/hooks/use-courses";
import { useCategories } from "@/features/categories/hooks/use-categories";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { VideoLibrary } from "@/features/courses/components/video-library";
import type { CourseFilters } from "@/features/courses/types";
import { useDebounce } from "@/hooks/use-debounce";
import { formatDuration } from "@/lib/duration";
import { formatMoney } from "@/lib/market";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "PUBLISHED" | "DRAFT" | "ARCHIVED";
type CourseRow = NonNullable<ReturnType<typeof useCourses>["data"]>["data"][number];

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "PUBLISHED", label: "Published" },
    { value: "DRAFT", label: "Draft" },
    { value: "ARCHIVED", label: "Archived" },
];

/** One status per module: publishing state, with review only when it needs attention. */
function moduleStatus(course: CourseRow): { label: string; tone: StatusTone } {
    if (course.reviewStatus === "PENDING_REVIEW") return { label: "In review", tone: "warn" };
    if (course.reviewStatus === "CHANGES_REQUESTED") return { label: "Changes requested", tone: "warn" };
    if (course.reviewStatus === "REJECTED") return { label: "Rejected", tone: "risk" };
    if (course.status === "PUBLISHED") return { label: "Published", tone: "ok" };
    if (course.status === "DRAFT") return { label: "Draft", tone: "neutral" };
    return { label: "Archived", tone: "neutral" };
}

const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

function Stat({ icon: Icon, label, value, hint }: { icon: typeof BookOpen; label: string; value: string; hint?: string }) {
    return (
        <Panel className="flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ls-accent-tint)] text-[var(--ls-accent-ink)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
                <p className="text-xs text-[var(--ls-ink-quiet)]">{label}</p>
                <p className="ls-nums text-xl font-semibold leading-tight text-[var(--ls-ink)]">{value}</p>
                {hint ? <p className="truncate text-xs text-[var(--ls-ink-quiet)]">{hint}</p> : null}
            </div>
        </Panel>
    );
}

export default function AdminModulesPage() {
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search, 400);
    const [status, setStatus] = useState<StatusFilter>("all");
    const [category, setCategory] = useState("all");
    const [page, setPage] = useState(1);
    const limit = 50;

    const filters: CourseFilters = {
        search: debouncedSearch || undefined,
        status: status === "all" ? undefined : status,
        categoryId: category === "all" ? undefined : category,
        page,
        limit,
    };
    const { data, isLoading, isError, isFetching, refetch } = useCourses({ enabled: true, filters });
    const library = useVideoLibrary();
    const categoriesQuery = useCategories({ enabled: true });
    const categories = useMemo(() => {
        const raw = categoriesQuery.data as unknown;
        const list = Array.isArray(raw) ? raw : (raw as { data?: unknown[] } | undefined)?.data ?? [];
        return (list as { categoryId: string; name: string }[]).filter((item) => item?.categoryId && item?.name);
    }, [categoriesQuery.data]);

    const rows = data?.data ?? [];
    const total = data?.pagination?.total ?? rows.length;
    const totalPages = data?.pagination?.totalPages ?? 1;
    const currentPage = data?.pagination?.page ?? 1;

    // Content per module, from the video library (modules with playable videos).
    const content = useMemo(() => new Map((library.data?.data ?? []).map((module) => [module.courseId, module])), [library.data]);
    const unpriced = rows.filter((course) => course.price === null).length;

    return (
        <LearningSurface width="wide">
            <LearningPageHeader
                eyebrow="Catalogue"
                title="Modules"
                description="Every module on Phantom King: what it contains, its status and its price. Open a module to manage pricing, learner page content and curriculum."
            />

            <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="module-stats">
                <Stat icon={BookOpen} label="Modules" value={String(total)} hint={status === "all" ? "In the catalogue" : `${STATUS_FILTERS.find((item) => item.value === status)?.label} only`} />
                <Stat icon={PlayCircle} label="Video modules" value={String(library.data?.data.length ?? "–")} hint={library.data ? `${library.data.totalVideos} published videos` : undefined} />
                <Stat icon={Clock3} label="Watch time" value={library.data ? formatDuration(library.data.data.reduce((sum, module) => sum + (module.duration || 0), 0)) : "–"} hint="Across all video modules" />
                <Stat icon={IndianRupee} label="Not priced" value={String(unpriced)} hint={unpriced ? "Set a price to sell them" : "Every module has a price"} />
            </div>

            <Tabs defaultValue="catalogue" className="space-y-4">
                <TabsList className="h-auto bg-[var(--ls-neutral-tint)] p-1">
                    <TabsTrigger value="catalogue" className="gap-2 px-3 py-1.5"><LayoutList className="h-4 w-4" aria-hidden="true" />Catalogue</TabsTrigger>
                    <TabsTrigger value="library" className="gap-2 px-3 py-1.5"><FolderTree className="h-4 w-4" aria-hidden="true" />Video library</TabsTrigger>
                </TabsList>

                <TabsContent value="catalogue" className="mt-0 space-y-4">
                    <Panel className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center">
                        <div className="relative min-w-0 flex-1">
                            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ls-ink-quiet)]" />
                            <Input aria-label="Search modules" placeholder="Search modules by title…" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} className="h-10 pl-9" />
                        </div>
                        <div role="group" aria-label="Filter by status" className="flex shrink-0 rounded-lg bg-[var(--ls-neutral-tint)] p-1">
                            {STATUS_FILTERS.map((item) => (
                                <button
                                    key={item.value}
                                    type="button"
                                    aria-pressed={status === item.value}
                                    onClick={() => { setStatus(item.value); setPage(1); }}
                                    className={cn("rounded-md px-3 py-1.5 text-sm transition-colors", status === item.value ? "bg-[var(--ls-paper)] font-medium text-[var(--ls-ink)] shadow-sm" : "text-[var(--ls-ink-quiet)] hover:text-[var(--ls-ink)]")}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                        <Select value={category} onValueChange={(value) => { setCategory(value); setPage(1); }}>
                            <SelectTrigger aria-label="Filter by category" className="h-10 w-full lg:w-52"><SelectValue placeholder="All categories" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All categories</SelectItem>
                                {categories.map((item) => <SelectItem key={item.categoryId} value={item.categoryId}>{item.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </Panel>

                    {isLoading ? (
                        <PageLoader variant="section" label="Loading modules" />
                    ) : isError ? (
                        <Panel className="p-6">
                            <EmptyState title="Modules could not be loaded" description="Check the connection and try again." illustration="/illustrations/no_data.svg" />
                            <div className="mt-4 text-center"><Button variant="outline" onClick={() => void refetch()}>Try again</Button></div>
                        </Panel>
                    ) : rows.length === 0 ? (
                        <Panel className="p-6">
                            <EmptyState title="No modules match" description={search || status !== "all" || category !== "all" ? "Try another search or clear the filters." : "Modules appear here once they are created."} illustration="/illustrations/no_data.svg" />
                        </Panel>
                    ) : (
                        <Panel className="overflow-hidden">
                            <div className={cn("overflow-x-auto transition-opacity", isFetching && "pointer-events-none opacity-60")}>
                                <table className="w-full text-sm" data-testid="modules-table">
                                    <caption className="sr-only">Modules, page {currentPage} of {totalPages}</caption>
                                    <thead className="hidden border-b border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] text-left text-xs font-medium uppercase tracking-wide text-[var(--ls-ink-quiet)] md:table-header-group">
                                        <tr>
                                            <th scope="col" className="px-4 py-3 font-medium">Module</th>
                                            <th scope="col" className="px-4 py-3 font-medium">Status</th>
                                            <th scope="col" className="px-4 py-3 font-medium">Content</th>
                                            <th scope="col" className="whitespace-nowrap px-4 py-3 text-right font-medium">Price (India)</th>
                                            <th scope="col" className="hidden px-4 py-3 text-right font-medium 2xl:table-cell">Updated</th>
                                            <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--ls-divider)]">
                                        {rows.map((course) => {
                                            const state = moduleStatus(course);
                                            const media = content.get(course.courseId);
                                            const href = `/admin/courses/${course.courseId}`;
                                            return (
                                                <tr key={course.courseId} className="group block transition-colors hover:bg-[var(--ls-paper-quiet)] md:table-row">
                                                    <td className="block px-4 pb-1 pt-4 md:table-cell md:max-w-[22rem] md:py-3">
                                                        <Link href={href} className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ls-accent)]">
                                                            <span className="relative flex h-11 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)]">
                                                                {course.thumbnail ? <SecureImage src={course.thumbnail} alt="" className="h-full w-full object-cover" /> : <BookOpen className="h-4 w-4 text-[var(--ls-ink-quiet)]" aria-hidden="true" />}
                                                            </span>
                                                            <span className="min-w-0">
                                                                <span className="block truncate font-medium text-[var(--ls-ink)] group-hover:underline">{course.title}</span>
                                                                <span className="mt-0.5 flex items-center gap-1 text-xs text-[var(--ls-ink-quiet)]"><Tag className="h-3 w-3" aria-hidden="true" />{course.category?.name ?? "Uncategorised"}</span>
                                                            </span>
                                                        </Link>
                                                    </td>
                                                    <td className="inline-block px-4 py-1 md:table-cell md:py-3"><StatusPill tone={state.tone}>{state.label}</StatusPill></td>
                                                    <td className="inline-block px-4 py-1 text-[var(--ls-ink-quiet)] md:table-cell md:py-3">
                                                        {media ? (
                                                            <span className="ls-nums block whitespace-nowrap leading-tight">
                                                                <span className="block text-sm font-medium text-[var(--ls-ink)]">{media.videoCount} videos</span>
                                                                <span className="block text-xs">{media.sections.length} submodules · {formatDuration(media.duration)}</span>
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs">No videos yet</span>
                                                        )}
                                                    </td>
                                                    <td className="block px-4 py-1 md:table-cell md:py-3 md:text-right">
                                                        {course.price === null ? (
                                                            <Link href={`${href}?tab=pricing`} className="inline-flex items-center gap-1 rounded-md bg-[var(--ls-warn-tint)] px-2 py-0.5 text-xs font-medium text-[var(--ls-warn)] hover:underline">Set price</Link>
                                                        ) : (
                                                            <span className="ls-nums font-medium text-[var(--ls-ink)]">{formatMoney(course.price, course.currency)}</span>
                                                        )}
                                                    </td>
                                                    <td className="ls-nums hidden whitespace-nowrap px-4 py-3 text-right text-[var(--ls-ink-quiet)] 2xl:table-cell">{dateLabel(course.updatedAt ?? course.createdAt)}</td>
                                                    <td className="block px-4 pb-4 pt-2 md:table-cell md:py-3 md:text-right">
                                                        <div className="flex items-center gap-1 md:justify-end">
                                                            <Button asChild variant="outline" size="sm" className="h-8 gap-1">
                                                                <Link href={href}>Manage<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" /><span className="sr-only"> {course.title}</span></Link>
                                                            </Button>
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`More actions for ${course.title}`}><MoreHorizontal className="h-4 w-4" aria-hidden="true" /></Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end">
                                                                    <DropdownMenuItem asChild><Link href={`${href}?tab=pricing`}><IndianRupee className="mr-2 h-4 w-4" aria-hidden="true" />Prices</Link></DropdownMenuItem>
                                                                    <DropdownMenuItem asChild><Link href={`${href}?tab=learner-page`}><LayoutList className="mr-2 h-4 w-4" aria-hidden="true" />Learner page content</Link></DropdownMenuItem>
                                                                    <DropdownMenuItem asChild><Link href={`${href}?tab=curriculum`}><PlayCircle className="mr-2 h-4 w-4" aria-hidden="true" />Curriculum</Link></DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem asChild><a href={`/courses/${course.courseId}`} target="_blank" rel="noreferrer"><ExternalLink className="mr-2 h-4 w-4" aria-hidden="true" />View on website</a></DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ls-divider)] px-4 py-3 text-sm text-[var(--ls-ink-quiet)]">
                                <span className="ls-nums">{rows.length} of {total} module{total === 1 ? "" : "s"}</span>
                                {totalPages > 1 ? (
                                    <div className="flex items-center gap-2">
                                        <span className="ls-nums">Page {currentPage} of {totalPages}</span>
                                        <Button variant="outline" size="sm" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1 || isFetching}>Previous</Button>
                                        <Button variant="outline" size="sm" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages || isFetching}>Next</Button>
                                    </div>
                                ) : null}
                            </div>
                        </Panel>
                    )}
                </TabsContent>

                <TabsContent value="library" className="mt-0 space-y-2">
                    <p className="text-sm text-[var(--ls-ink-quiet)]">Published modules with videos, grouped by folder: module → submodule → videos.</p>
                    <VideoLibrary place="admin" search={search} />
                </TabsContent>
            </Tabs>
        </LearningSurface>
    );
}
