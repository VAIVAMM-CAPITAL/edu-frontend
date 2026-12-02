"use client";
import type { Plan } from "@/features/plans/plans.api";
import { scopeLibraryToPlan } from "../plan-library-scope";
import { PageLoader } from "@/components/ui/page-loader";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Folder, FolderOpen, LockKeyhole, PlayCircle } from "lucide-react";
import { CoursePrice } from "@/components/commerce/course-price";
import { isVisibleLearningCourse } from "../catalogue-visibility";
import { LibraryModuleCard } from "./library-module-card";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";
import { useVideoLibrary, type LibraryModule } from "@/features/courses/video-library.api";

/** Colours for the public site (prime landing) and the signed-in areas. */
const TONES = {
    public: {
        frame: "border-[var(--fog)] bg-[var(--mist)]",
        rows: "divide-[var(--fog)]",
        hover: "hover:bg-black/[.03] dark:hover:bg-white/[.04]",
        folder: "text-[var(--gold-bright)]",
        muted: "text-[var(--text-secondary)]",
        quiet: "text-[var(--text-secondary)]",
        link: "border-[var(--gold)] text-[var(--text-primary)]",
    },
    signedIn: {
        frame: "border-[var(--ls-divider)] bg-[var(--ls-paper)]",
        rows: "divide-[var(--ls-divider)]",
        hover: "hover:bg-[var(--ls-accent-tint)]",
        folder: "text-[var(--ls-accent)]",
        muted: "text-[var(--ls-ink-quiet)]",
        quiet: "text-[var(--ls-ink-quiet)]",
        link: "border-[var(--ls-accent)] text-[var(--ls-accent-ink)]",
    },
} as const;

/** Where the tree is shown: decides colours and where a module links to. */
export type VideoLibraryPlace = "public" | "learner" | "admin";

const clock = (seconds: number | null) =>
    seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "";

/** "01 - Why Risk Management Matters", like the folder on disk. */
const folderName = (index: number, title: string) => `${String(index + 1).padStart(2, "0")} - ${title}`;

/** Keeps modules, folders or videos whose name matches the search. */
function filterModules(modules: LibraryModule[], search: string, categoryId?: string) {
    const term = search.trim().toLowerCase();
    return modules
        .filter((module) => !categoryId || module.categoryId === categoryId)
        .map((module) => {
            const sections = module.sections.map((section, index) => ({ ...section, name: folderName(index, section.title) }));
            if (!term || module.title.toLowerCase().includes(term)) return { ...module, sections };
            return {
                ...module,
                sections: sections
                    .map((section) =>
                        section.name.toLowerCase().includes(term)
                            ? section
                            : { ...section, videos: section.videos.filter((video) => video.title.toLowerCase().includes(term)) },
                    )
                    .filter((section) => section.videos.length),
            };
        })
        .filter((module) => module.sections.length || (module.videoCount === 0 && (!term || module.title.toLowerCase().includes(term))))
        // Same order as the folders: by name.
        .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: "base" }));
}

function moduleLink(module: LibraryModule, place: VideoLibraryPlace) {
    const id = encodeURIComponent(module.courseId);
    if (place === "admin") return { href: `/admin/courses/${id}`, label: "Manage" };
    if (module.hasAccess) return { href: `/learner/courses/${id}/watch`, label: "Continue learning" };
    return { href: place === "learner" ? `/learner/courses/${id}` : `/courses/${id}`, label: "View module" };
}

function Chevron({ open, className }: { open: boolean; className?: string }) {
    return <ChevronRight size={16} aria-hidden="true" className={cn("shrink-0 transition-transform", open && "rotate-90", className)} />;
}

/**
 * The video library as a folder tree, like the webinar folders on disk:
 * module folder → "NN - Section" folder → videos. Folders open one level at a
 * time. Used on the public site, the learner's Courses page and admin.
 */
export function VideoLibrary({ place, search = "", categoryId, plan, className }: { place: VideoLibraryPlace; search?: string; categoryId?: string; plan?: Plan | null; className?: string }) {
    const t = TONES[place === "public" ? "public" : "signedIn"];
    const { data, isLoading, isError, refetch } = useVideoLibrary({ includeUpcoming: place === "public" });
    const [view, setView] = useState<"cards" | "curriculum">(place === "admin" ? "curriculum" : "cards");
    const [open, setOpen] = useState<Set<string>>(new Set());
    const scopedModules = useMemo(() => scopeLibraryToPlan((data?.data ?? []).filter(module => place === "admin" || isVisibleLearningCourse(module, { allowUpcoming: place === "public" })), plan), [data, plan, place]);
    const modules = useMemo(() => filterModules(scopedModules, search, categoryId), [scopedModules, search, categoryId]);
    const searching = search.trim().length > 0;
    const shownVideos = modules.reduce((total, module) => total + module.sections.reduce((n, section) => n + section.videos.length, 0), 0);
    // While searching, every folder with a match is open.
    const isOpen = (key: string) => searching || open.has(key);
    const toggle = (key: string) =>
        setOpen((current) => {
            const next = new Set(current);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });

    if (isLoading) return <PageLoader variant="section" label="Loading the video library" className={className} />;
    if (isError)
        return (
            <div role="alert" className={cn("py-6 text-sm", className)}>
                The video library could not be loaded.{" "}
                <button type="button" className="underline" onClick={() => void refetch()}>Try again</button>
            </div>
        );
    if (!data?.data.length) return place !== "public" ? (
        <p role="status" className={cn("text-sm", t.muted, className)}>No video modules yet.</p>
    ) : (
        <div role="status" className={cn("rounded-xl border p-4 text-sm space-y-3", t.frame, className)}>
            <p className={cn("font-semibold", t.muted)}>Courses launching soon</p>
            <p className={t.muted}>Our first modules are in production. <Link href="/contact" className="underline underline-offset-2 hover:opacity-80">Contact us</Link> to be notified when they go live, or <Link href="/#chapter-plans" className="underline underline-offset-2 hover:opacity-80">explore our plans</Link> to see what&apos;s coming.</p>
        </div>
    );

    return (
        <div className={cn("space-y-3", className)} data-testid="video-library">
            <div className="flex flex-wrap items-center justify-between gap-3">
            <p aria-live="polite" className={cn("text-sm", t.muted)}>
                {searching || categoryId || plan
                    ? `${shownVideos} matching video${shownVideos === 1 ? "" : "s"} in ${modules.length} module${modules.length === 1 ? "" : "s"}`
                    : `${shownVideos} videos in ${modules.length} modules`}
            </p>
            {place !== "admin" && <div role="group" aria-label="Catalogue view" className="flex gap-1">
                <Button type="button" size="sm" variant={view === "cards" ? "secondary" : "ghost"} aria-pressed={view === "cards"} onClick={() => setView("cards")}>Modules</Button>
                <Button type="button" size="sm" variant={view === "curriculum" ? "secondary" : "ghost"} aria-pressed={view === "curriculum"} onClick={() => setView("curriculum")}>Curriculum</Button>
            </div>}
            </div>
            {modules.length === 0 && <div role="status" className={cn("rounded-xl border p-4 text-sm", t.frame, t.muted)}>No modules match these filters. Try another search or plan.</div>}
            {modules.length > 0 && view === "cards" && place !== "admin" ? (
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {modules.map((module) => <li key={module.courseId}><LibraryModuleCard module={scopedModules.find(item => item.courseId === module.courseId) ?? module} place={place} planName={plan?.name} /></li>)}
                </ul>
            ) : modules.length > 0 && (
                <ul role="tree" aria-label="Video library" className={cn("divide-y overflow-hidden rounded-2xl border", t.frame, t.rows)}>
                    {modules.map((module) => {
                        const moduleOpen = isOpen(module.courseId);
                        const link = moduleLink(module, place);
                        return (
                            <li key={module.courseId} role="treeitem" aria-expanded={moduleOpen} data-testid="library-module">
                                <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3 sm:px-4", t.hover)}>
                                    <button
                                        type="button"
                                        onClick={() => toggle(module.courseId)}
                                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                        aria-label={`${moduleOpen ? "Close" : "Open"} ${module.title}`}
                                    >
                                        <Chevron open={moduleOpen} className={t.quiet} />
                                        {moduleOpen ? <FolderOpen size={20} className={cn("shrink-0", t.folder)} aria-hidden="true" /> : <Folder size={20} className={cn("shrink-0", t.folder)} aria-hidden="true" />}
                                        <span className="min-w-0">
                                            <span className="block truncate text-base font-semibold" data-testid="library-module-title">{module.title}</span>
                                            <span className={cn("block text-xs", t.muted)}>
                                                {module.sections.length} sections · {module.videoCount} videos · {formatDuration(module.duration || null)}
                                            </span>
                                        </span>
                                    </button>
                                    <div className="ml-8 flex items-center gap-3 sm:ml-0">
                                        {place !== "admin" && (module.videoCount === 0 ? <span className={cn("text-xs", t.muted)}>Videos coming soon</span> : plan ? <span className={cn("text-xs", t.muted)}>Included with {plan.name}</span> : <CoursePrice course={module} priceClassName="text-base font-semibold" className={cn("text-xs", t.muted)} />)}
                                        <Link href={link.href} className={cn("whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold", t.link)}>
                                            {link.label} →
                                        </Link>
                                    </div>
                                </div>
                                {moduleOpen && (
                                    <ul role="group" className={cn("divide-y border-t", t.rows)}>
                                        {module.sections.map((section) => {
                                            const key = `${module.courseId}/${section.sectionId}`;
                                            const sectionOpen = isOpen(key);
                                            return (
                                                <li key={section.sectionId} role="treeitem" aria-expanded={sectionOpen} data-testid="library-folder">
                                                    <button
                                                        type="button"
                                                        onClick={() => toggle(key)}
                                                        className={cn("flex w-full items-center gap-2 py-2.5 pl-9 pr-4 text-left text-sm sm:pl-11", t.hover)}
                                                    >
                                                        <Chevron open={sectionOpen} className={t.quiet} />
                                                        {sectionOpen ? <FolderOpen size={18} className={cn("shrink-0", t.folder)} aria-hidden="true" /> : <Folder size={18} className={cn("shrink-0", t.folder)} aria-hidden="true" />}
                                                        <span className="min-w-0 flex-1 truncate">{section.name}</span>
                                                        <span className={cn("shrink-0 text-xs", t.quiet)}>{section.videos.length} videos</span>
                                                    </button>
                                                    {sectionOpen && (
                                                        <ol role="group" className={cn("divide-y border-t", t.rows)}>
                                                            {section.videos.map((video) => (
                                                                <li key={video.lessonId} role="treeitem" className="flex items-center gap-2 py-2 pl-[4.5rem] pr-4 text-sm sm:pl-20" data-testid="library-video">
                                                                    <PlayCircle size={15} className={cn("shrink-0", t.quiet)} aria-hidden="true" />
                                                                    <span className="min-w-0 flex-1">{video.title}</span>
                                                                    <span className={cn("shrink-0 text-xs tabular-nums", t.quiet)}>{clock(video.duration)}</span>
                                                                    {place !== "admin" && !module.hasAccess && <LockKeyhole size={12} className={cn("shrink-0", t.quiet)} aria-label="Buy this module to watch" />}
                                                                </li>
                                                            ))}
                                                        </ol>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
