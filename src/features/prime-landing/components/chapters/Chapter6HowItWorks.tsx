"use client";

import { useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import styles from "../../landing.module.css";

const STEPS = [
  { title: "Find your starting point", blurb: "Choose a topic that fits your experience. Explore the curriculum before you commit." },
  { title: "Make it yours", blurb: "Buy a module or plan in your currency. One payment gives you lifetime access to your purchase." },
  { title: "Build understanding", blurb: "Follow the videos in order, revisit key ideas and check your understanding as you progress." },
  { title: "Reach your milestone", blurb: "Complete your purchased plan’s required videos and quizzes, including final quiz scores of at least 85%, to earn a plan certificate. Buying access alone does not complete a module." },
];

export function Chapter6HowItWorks() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  const [step, setStep] = useState(0);
  const move = (by: number) => setStep((current) => (current + by + STEPS.length) % STEPS.length);
  return (
    <motion.section id="chapter-how" className={styles.section} aria-labelledby="how-heading" onViewportEnter={() => setChapter("how")}>
      <div className={styles.wrap}>
        <div className={styles.voices}>
          <div className={styles.portrait}>
            <p>Clarity before confidence. The Phantom way is to understand the market first, respect the risk, and only then act on a plan of your own.</p>
            <figure><Image src="/brand/phantom-guide-cutout.webp" alt="AI-illustrated Phantom brand guide" width={955} height={934} sizes="260px" /><figcaption>AI-generated brand illustration</figcaption></figure>
          </div>
          <div className={styles.say}>
            <h2 id="how-heading" className={styles.panelTitle}>How learning works</h2>
            <p>From curious to disciplined, in four steps.</p>
            <div className={styles.quote} aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={step} initial={reduceMotion ? false : { opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={reduceMotion ? undefined : { opacity: 0, x: -14 }} transition={{ duration: 0.2 }}><strong>{STEPS[step].title}</strong><span>{STEPS[step].blurb}</span></motion.div>
              </AnimatePresence>
            </div>
            <div className={styles.sayFoot}>
              <span><strong>Step {step + 1} of {STEPS.length}</strong><small>Your learning journey</small></span>
              <span className={styles.arrows}><button type="button" aria-label="Previous step" onClick={() => move(-1)}><ArrowLeft size={17} aria-hidden="true" /></button><button type="button" aria-label="Next step" onClick={() => move(1)}><ArrowRight size={17} aria-hidden="true" /></button></span>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
