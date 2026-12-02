"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Award, Infinity as InfinityIcon, ShieldCheck, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { useAuthStore } from "@/lib/store/auth-store";
import { scrollToHash } from "@/lib/site-navigation";
import { LearningExperience } from "../experience/LearningExperience";
import styles from "./Chapter1Gate.module.css";
import { MarketArchitecture } from "../hero/MarketArchitecture";

const HIGHLIGHTS = [
  { icon: InfinityIcon, label: "Lifetime access" },
  { icon: Award, label: "Plan completion certificate" },
  { icon: ShieldCheck, label: "Secure HD streaming" },
];

export function Chapter1Gate() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  const signedIn = useAuthStore((state) => !!state.user);
  // The server cannot know the visitor's motion setting and renders the hidden start state,
  // so Reduce motion must still reach the end state (instantly) or the hero stays invisible.
  const item = (index: number) => ({
    initial: { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: reduceMotion ? { duration: 0 } : { duration: 0.55, delay: 0.08 * index, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <motion.section
      id="chapter-gate"
      className={styles.hero}
      style={{ backgroundColor: "var(--surface-ink)" }}
      aria-labelledby="hero-heading"
      onViewportEnter={() => { if (!reduceMotion) setChapter("gate"); }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-25" aria-hidden="true">
        <MarketArchitecture />
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[var(--hero-overlay)]" />

      <div className={styles.layout}>
        <div className={styles.copy}>
          <motion.div {...item(0)}>
            <span className={styles.eyebrow}>Phantom Academy · Market education</span>
          </motion.div>
          <motion.h1
            {...item(1)}
            id="hero-heading"
            className={styles.heading}
          >
            <span>Learn the markets.</span><em>Build your own conviction.</em>
          </motion.h1>
          <motion.p {...item(2)} className={styles.description}>
            Structured video learning. One-time payment. Lifetime access.
          </motion.p>
          <motion.div {...item(3)} className={styles.actions}>
            <Button asChild size="lg" className={styles.primary}><Link href="/courses">Browse modules <ArrowRight aria-hidden="true" /></Link></Button>
            <Button size="lg" variant="ghost" className={styles.secondary} onClick={() => scrollToHash("#find-your-path")}>
              Help me choose
            </Button>
          </motion.div>
          {!signedIn && <motion.p {...item(4)} className={styles.community}>
            <span className={styles.communityIcon} aria-hidden="true"><UsersRound size={17} strokeWidth={1.7} /></span>
            <span><strong>1,000+</strong> registered learners</span>
          </motion.p>}
          <motion.p {...item(5)} className={styles.account}>
            {signedIn ? (
              <Link href="/learner/dashboard" className="underline underline-offset-4 hover:text-[var(--text-primary)]">
                Continue to your learning
              </Link>
            ) : (
              <>
                Already a member?{" "}
                <Link href="/login" className="font-medium text-[var(--text-primary)] underline underline-offset-4">
                  Sign in
                </Link>
              </>
            )}
          </motion.p>
          <motion.ul {...item(6)} className={styles.highlights}>
            {HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-[var(--gold)]" aria-hidden="true" />
                {label}
              </li>
            ))}
          </motion.ul>
        </div>

        <motion.div {...item(3)} className={styles.visual}>
          <LearningExperience />
        </motion.div>
      </div>
    </motion.section>
  );
}
