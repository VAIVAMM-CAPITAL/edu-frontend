"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Crown, TrendingUp } from "lucide-react";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import styles from "../../landing.module.css";

const FACES = [{ icon: TrendingUp, tone: "var(--ln-blue)" }, { icon: Crown, tone: "var(--ln-yellow)" }, { icon: BookOpen, tone: "var(--ln-rose)" }];
const ARCS = [
  { d: "M-10 34C40 2 130-8 196 22C236 41 262 78 276 112", tone: "var(--ln-rose)" },
  { d: "M300 176C334 104 396 80 455 80C536 80 604 112 612 196", tone: "var(--ln-yellow)" },
  { d: "M756 206C768 116 826 62 915 68", tone: "var(--ln-blue)" },
];

export function Chapter1Gate() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  // The server cannot know the visitor's motion setting and renders the hidden start state,
  // so Reduce motion must still reach the end state (instantly) or the hero stays invisible.
  const item = (index: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: reduceMotion ? { duration: 0 } : { duration: 0.55, delay: 0.08 * index, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <motion.section id="chapter-gate" className={styles.hero} aria-labelledby="hero-heading" onViewportEnter={() => { if (!reduceMotion) setChapter("gate"); }}>
      <div className={styles.wrap}>
        <motion.p {...item(0)} className={styles.members}>
          <span className={styles.faces} aria-hidden="true">{FACES.map(({ icon: Icon, tone }) => <span key={tone} style={{ "--tone": tone } as CSSProperties}><Icon /></span>)}</span>
          1,000+ registered learners
        </motion.p>
        <motion.h1 {...item(1)} id="hero-heading" className={styles.heroTitle}><span>Learn the markets.</span><span>Build your own conviction.</span></motion.h1>
        <motion.p {...item(2)} className={styles.heroText}>Structured video learning on forex, gold and risk. One-time payment, lifetime access.</motion.p>
        <motion.div {...item(3)} className={styles.heroAction}><Link href="/courses" className={styles.pill}>Browse modules</Link></motion.div>
      </div>
      <div className={styles.scene}>
        <svg className={styles.arcs} viewBox="0 0 905 467" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
          {ARCS.map(({ d, tone }, index) => <motion.path key={d} d={d} stroke={tone} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={reduceMotion ? { duration: 0 } : { duration: 1.1, delay: 0.3 + index * 0.15, ease: "easeInOut" }} />)}
        </svg>
        <Image src="/brand/phantom-king-hero-charts.webp" alt="" width={830} height={922} priority sizes="40vw" className={`${styles.figure} ${styles.phones}`} />
        <Image src="/brand/phantom-glossy-globe-hyderabad.png" alt="" width={1376} height={768} priority sizes="50vw" className={`${styles.figure} ${styles.globe}`} />
        <Image src="/brand/phantom-guide-cutout.webp" alt="AI-illustrated Phantom brand guide" width={955} height={934} priority sizes="(max-width: 767px) 64vw, 46vw" className={`${styles.figure} ${styles.guide}`} />
        <span className={styles.credit}>AI-generated brand illustration</span>
      </div>
    </motion.section>
  );
}
