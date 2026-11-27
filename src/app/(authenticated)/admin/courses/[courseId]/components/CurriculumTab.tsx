"use client";

import { ChevronDown, ClipboardCheck, FileText, PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPill } from "@/components/learning/status-pill";
import type { SectionWithLessons } from "@/lib/api/services/courses";
import { formatDuration } from "@/lib/duration";
import { cn } from "@/lib/utils";

interface CurriculumTabProps {
    sections: SectionWithLessons[];
    stats: {
        videos: number;
        quizzes: number;
        duration: number;
    };
    onPreviewVideo: (video: { lessonId: string; title: string; sectionTitle: string }) => void;
}

export function CurriculumTab({ sections, stats, onPreviewVideo }: CurriculumTabProps) {
    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="ls-nums text-sm text-[var(--ls-ink-quiet)]">{sections.length} sections · {stats.videos} videos · {stats.quizzes} quizzes · {stats.duration ? formatDuration(stats.duration) : "—"}</p>
                <p className="text-xs text-[var(--ls-ink-quiet)]">Preview plays the video as an admin; learners never see this view.</p>
            </div>
            {sections.map((section, index) => {
                const lessons = section.lessons ?? [];
                const videos = lessons.filter((lesson) => lesson.type === "VIDEO");
                const duration = videos.reduce((sum, lesson) => sum + (lesson.duration || 0), 0);
                return (
                    <details key={section.sectionId} open={index === 0} className="group overflow-hidden rounded-xl border border-[var(--ls-divider)] bg-[var(--ls-paper)]">
                        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 hover:bg-[var(--ls-paper-quiet)] [&::-webkit-details-marker]:hidden">
                            <span className="ls-nums flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ls-neutral-tint)] text-sm font-semibold text-[var(--ls-ink)]">{index + 1}</span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium text-[var(--ls-ink)]">{section.title}</span>
                                <span className="ls-nums block text-xs text-[var(--ls-ink-quiet)]">{videos.length} video{videos.length === 1 ? "" : "s"}{lessons.length > videos.length ? ` · ${lessons.length - videos.length} other` : ""}{duration ? ` · ${formatDuration(duration)}` : ""}</span>
                            </span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ls-ink-quiet)] transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <ol className="divide-y divide-[var(--ls-divider)] border-t border-[var(--ls-divider)]">
                            {lessons.map((lesson, lessonIndex) => {
                                const Icon = lesson.type === "VIDEO" ? PlayCircle : lesson.type === "QUIZ" ? ClipboardCheck : FileText;
                                return (
                                    <li key={lesson.lessonId} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                                        <span className="ls-nums w-6 shrink-0 text-xs text-[var(--ls-ink-quiet)]">{lessonIndex + 1}</span>
                                        <Icon className={cn("h-4 w-4 shrink-0", lesson.type === "QUIZ" ? "text-[var(--ls-accent-ink)]" : "text-[var(--ls-ink-quiet)]")} aria-hidden="true" />
                                        <span className="min-w-0 flex-1 truncate text-[var(--ls-ink)]">{lesson.title}</span>
                                        {lesson.type === "QUIZ" ? <StatusPill tone="accent">Quiz</StatusPill> : null}
                                        {lesson.duration ? <span className="ls-nums shrink-0 text-xs text-[var(--ls-ink-quiet)]">{formatDuration(lesson.duration)}</span> : null}
                                        {lesson.type === "VIDEO" ? (
                                            <Button variant="ghost" size="sm" className="h-7 shrink-0 gap-1 px-2" onClick={() => onPreviewVideo({ lessonId: lesson.lessonId, title: lesson.title, sectionTitle: section.title })}>
                                                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />Preview<span className="sr-only"> {lesson.title}</span>
                                            </Button>
                                        ) : null}
                                    </li>
                                );
                            })}
                            {!lessons.length ? <li className="px-5 py-3 text-sm text-[var(--ls-ink-quiet)]">No lessons in this section yet.</li> : null}
                        </ol>
                    </details>
                );
            })}
        </>
    );
}
