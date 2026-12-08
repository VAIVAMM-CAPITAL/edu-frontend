"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LandingModuleCard } from "./LandingModuleCard";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import styles from "../../landing.module.css";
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
    <motion.section id="chapter-courses" className={styles.section} aria-labelledby="courses-heading" onViewportEnter={() => setChapter("courses")}>
      <svg className={styles.loop} viewBox="0 0 1440 900" aria-hidden="true"><motion.path d="M-10 150C70 50 170 0 260 20C400 60 330 400 440 560C540 700 700 730 820 715C1000 690 1060 560 1110 470C1180 340 1080 170 960 200C840 240 820 400 1000 450C1140 490 1300 480 1450 482" initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true, amount: 0.1 }} transition={reduceMotion ? { duration: 0 } : { duration: 1.8, ease: "easeInOut" }} /></svg>
      <div className={styles.wrap}>
        <div className={styles.head}><h2 id="courses-heading">Our video modules</h2><p>Follow the full path or start with the topic you need most.</p></div>
        {isLoading ? (
          <div className={styles.grid} aria-busy="true">{[0, 1, 2].map((key) => <div key={key} className={`${styles.card} min-h-[500px] animate-pulse`} />)}</div>
        ) : isError ? (
          <p role="alert" className={styles.notice}>The modules could not be loaded. <button type="button" onClick={() => void refetch()}>Try again</button></p>
        ) : modules.length === 0 ? (
          <p role="status" className={styles.notice}>New modules are on the way. Please check back soon.</p>
        ) : (
          <ul className={styles.grid}>
            {modules.map((module, index) => (
              <motion.li key={module.courseId} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.5, delay: (index % 3) * 0.1 }}>
                <LandingModuleCard module={module} />
              </motion.li>
            ))}
          </ul>
        )}
        <p className={styles.center}><Link href="/courses" className={styles.pill}>Browse all modules</Link></p>
      </div>
    </motion.section>
  );
}
