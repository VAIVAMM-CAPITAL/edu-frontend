"use client";

import Link from "next/link";
import {
  CheckCircle2,
  FileLock2,
  LockKeyhole,
  Play,
} from "lucide-react";
import type { Course } from "@/lib/api/services/courses";
import { formatDuration } from "@/lib/duration";
import { SectionPurchaseActions } from "./section-purchase-actions";
import { PlanLibraryBrowser } from "./plan-library-browser";

export function CourseVideos({ course, showAction = true }: { course: Course; showAction?: boolean }) {
  const groups = (course.sections ?? [])
    .map((section) => ({
      ...section,
      videos: section.lessons.filter(
        (video) => video.type === "VIDEO" && video.status === "READY",
      ),
    }))
    .filter((section) => section.videos.length);
  const count = groups.reduce((total, group) => total + group.videos.length, 0);
  return (
    <div className="space-y-4" data-testid="course-video-group">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--fog)] pb-4">
        <h2 className="text-lg font-semibold">Submodules & videos</h2>
        <span className="text-sm text-[var(--text-secondary)]">
          {count} {count === 1 ? "video" : "videos"}
        </span>
      </div>
      {!count && (
        <p className="text-sm text-[var(--text-secondary)]">
          No videos are published in this module yet.
        </p>
      )}
      {groups.map((group) => (
        <section id={`submodule-${group.sectionId}`} className="scroll-mt-28" key={group.sectionId} aria-label={group.title}>
          <h3 className="mb-3 text-sm font-medium text-[var(--gold-bright)]">
            {group.title}
          </h3>
          <ol className="divide-y divide-[var(--fog)]">
            {group.videos.map((video, index) => (
              <li key={video.lessonId} className="flex items-center gap-2 py-3 sm:gap-3">
                <span className="text-xs text-[var(--text-tertiary)]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <Play size={14} aria-hidden="true" className="shrink-0" />
                <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{video.title}</span>
                <span className="shrink-0 text-xs tabular-nums text-[var(--text-secondary)]">{formatDuration(video.duration)}</span>
                {course.isPurchased && <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Access unlocked" />}
                {!course.isPurchased && !course.accessibleSectionIds?.includes(group.sectionId) && (
                  <LockKeyhole
                    size={13}
                    className="shrink-0 text-[var(--text-tertiary)]"
                    aria-label="Paid module access required"
                  />
                )}
              </li>
            ))}
          </ol>
          <SectionPurchaseActions course={course} section={group} />
        </section>
      ))}
      <p className="flex items-start gap-2 rounded-lg border border-[var(--fog)] p-3 text-sm text-[var(--text-secondary)]">
        <FileLock2 size={16} className="mt-0.5 shrink-0" />
        PDFs and supporting files are available only with the relevant paid
        module or submodule.
      </p>
      {showAction && <Link
        href={`/learner/courses/${encodeURIComponent(course.courseId)}${course.hasAccess ? "/watch" : ""}`}
        className="inline-flex items-center gap-2 rounded-lg bg-[var(--gold)] px-4 py-3 text-sm font-semibold text-[#1b1a17]"
      >
        {course.hasAccess ? "Continue learning →" : "View full module →"}
      </Link>}
    </div>
  );
}

export function PublishedCourseGroups() {
  return <section id="chapter-courses" className="relative px-4 pb-12 pt-6 sm:px-4 lg:px-4 lg:pt-8" style={{ scrollMarginTop: 100 }} aria-labelledby="published-courses-title">
    <div className="mx-auto max-w-7xl">
      <p className="text-xs uppercase tracking-[.24em] text-[var(--gold-bright)]">The academy</p>
      <h1 id="published-courses-title" className="display mb-4 mt-3 text-3xl leading-tight md:text-4xl">Find your next module.</h1>
      <PlanLibraryBrowser place="public" />
    </div>
  </section>;
}
