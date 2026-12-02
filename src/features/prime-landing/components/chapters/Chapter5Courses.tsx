"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LibraryModuleCard } from "@/features/courses/components/library-module-card";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { Eyebrow } from "@/features/prime-landing/components/ui/Eyebrow";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { isVisibleLearningCourse } from "@/features/courses/catalogue-visibility";

/** Course previews: every published module, those with videos first, linking to the full catalogue. */
export function Chapter5Courses() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  const { data, isLoading, isError, refetch } = useVideoLibrary({ includeUpcoming: true });
  const modules = useMemo(
    () => (data?.data ?? [])
      .filter((module) => isVisibleLearningCourse(module, { allowUpcoming: true }))
      .sort((a, b) => Number(b.videoCount > 0) - Number(a.videoCount > 0) || a.title.localeCompare(b.title, undefined, { numeric: true })),
    [data],
  );

  return (
    <motion.section
      id="chapter-courses"
      className="relative w-full py-12 sm:py-16"
      style={{ backgroundColor: "var(--surface-ink)", scrollMarginTop: 72 }}
      aria-labelledby="courses-heading"
      onViewportEnter={() => setChapter("courses")}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <Eyebrow>The academy</Eyebrow>
            <h2 id="courses-heading" className="pk-section-title mt-3 text-[var(--text-primary)]" style={{ fontSize: "var(--section-heading-size)", lineHeight: 1.15 }}>
              Explore the curriculum.
            </h2>
          </div>
          <Button asChild variant="outline" className="shrink-0 gap-2 self-start rounded-full border-[var(--fog)] bg-transparent text-[var(--text-primary)] sm:self-auto">
            <Link href="/courses">
              Browse all modules <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {isLoading ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[0, 1, 2].map((key) => (
              <Card key={key} className="h-80 animate-pulse border-[var(--fog)] bg-[var(--paper-card)]" />
            ))}
          </div>
        ) : isError ? (
          <p role="alert" className="mt-10 text-sm text-[var(--text-secondary)]">
            The modules could not be loaded.{" "}
            <button type="button" className="underline" onClick={() => void refetch()}>
              Try again
            </button>
          </p>
        ) : modules.length === 0 ? (
          <p role="status" className="mt-8 text-sm text-[var(--text-secondary)]">New modules are on the way. Please check back soon.</p>
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {modules.map((module, index) => (
              <motion.li
                key={module.courseId}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.45, delay: (index % 3) * 0.06 }}
              >
                <LibraryModuleCard module={module} />
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </motion.section>
  );
}
