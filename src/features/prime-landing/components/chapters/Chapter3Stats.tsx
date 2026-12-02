"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { usePlans } from "@/features/plans/plans.api";

/** The platform in numbers, all read from the live catalogue. */
export function Chapter3Stats() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  const library = useVideoLibrary();
  const plans = usePlans();
  const modules = library.data?.data ?? [];
  const seconds = modules.reduce((total, module) => total + module.duration, 0);
  const sections = modules.reduce((total, module) => total + module.sections.length, 0);

  const stats = [
    { ready: library.isSuccess, value: modules.length, label: "Video modules", detail: "From Forex basics to trading psychology" },
    { ready: library.isSuccess, value: library.data?.totalVideos ?? 0, label: "Published videos", detail: library.isSuccess ? `Organised in ${sections} submodules` : "Structured video learning" },
    { ready: library.isSuccess, value: Math.floor(seconds / 3600 * 10) / 10, label: "Hours of video", detail: "Watch at your own pace, on any screen" },
    { ready: plans.isSuccess, value: plans.data?.data.length ?? 0, label: "Membership plans", detail: "One-time payment, lifetime access" },
  ];

  return (
    <motion.section
      id="chapter-stats"
      className="relative w-full border-y border-[var(--fog)] py-5 sm:py-6"
      style={{ backgroundColor: "var(--paper)" }}
      aria-label="Phantom King by the numbers"
      onViewportEnter={() => setChapter("stats")}
    >
      <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-5 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
        {stats.map((stat, index) => (
          <motion.li
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.4, delay: index * 0.05 }}
          >
            <div className="flex h-full items-center gap-3 lg:justify-center">
                <p className="font-sans text-2xl font-medium tabular-nums tracking-tight text-[var(--text-primary)] sm:text-3xl" aria-live="polite">
                  {stat.ready ? stat.value : "—"}
                </p>
                <p className="text-xs font-medium text-[var(--text-secondary)] sm:text-sm">{stat.label}</p>
                <p className="sr-only">{stat.detail}</p>
            </div>
          </motion.li>
        ))}
      </ul>
    </motion.section>
  );
}
