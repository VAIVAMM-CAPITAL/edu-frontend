"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Award, CreditCard, LayoutGrid, PlayCircle } from "lucide-react";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { Eyebrow } from "@/features/prime-landing/components/ui/Eyebrow";
import { PhantomGuide } from "../experience/PhantomGuide";
import styles from "../experience/LearningJourney.module.css";

const STEPS = [
  { icon: LayoutGrid, title: "Find your starting point", blurb: "Choose a topic that fits your experience. Explore the curriculum before you commit." },
  { icon: CreditCard, title: "Make it yours", blurb: "Buy a module or plan in your currency. One payment gives you lifetime access to your purchase." },
  { icon: PlayCircle, title: "Build understanding", blurb: "Follow the videos in order, revisit key ideas and check your understanding as you progress." },
  { icon: Award, title: "Reach your milestone", blurb: "Complete your purchased plan’s required videos and quizzes, including final quiz scores of at least 85%, to earn a plan certificate. Buying access alone does not complete a module." },
];

export function Chapter6HowItWorks() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  return (
    <motion.section id="chapter-how" className={styles.section} aria-labelledby="how-heading" onViewportEnter={() => setChapter("how")}>
      <div className={styles.container}>
        <div className={styles.heading}>
          <div><Eyebrow onPaper>Your learning journey</Eyebrow>
          <motion.h2 initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={reduceMotion ? { duration: 0 } : { duration: .5 }} id="how-heading" className="display">From curious to <em>disciplined</em>.</motion.h2></div>
          <PhantomGuide />
        </div>
        <ol className={styles.steps}>
          {STEPS.map(({ icon: Icon, title, blurb }, index) => (
            <motion.li key={title} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .4 }} transition={reduceMotion ? { duration: 0 } : { duration: .45, delay: index * .1 }}>
              <div className={styles.marker}><Icon size={21} strokeWidth={1.5} aria-hidden="true" /></div>
              <div className={styles.stepContent}><span>STEP 0{index + 1}</span><h3>{title}</h3><p>{blurb}</p></div>
            </motion.li>
          ))}
        </ol>
      </div>
    </motion.section>
  );
}
