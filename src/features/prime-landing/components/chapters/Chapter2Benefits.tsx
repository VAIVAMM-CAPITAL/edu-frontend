"use client";

import type { CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Award, Infinity as InfinityIcon, ShieldCheck } from "lucide-react";
import styles from "../../landing.module.css";

const BENEFITS = [
  { icon: InfinityIcon, title: "Lifetime access", text: "Pay once for a module or plan and keep learning from it, with no monthly charges.", tone: "var(--ln-yellow)" },
  { icon: ShieldCheck, title: "Secure HD streaming", text: "Watch protected lessons in order, on your phone or laptop, at your own pace.", tone: "var(--ln-blue)" },
  { icon: Award, title: "Plan certificate", text: "Complete your plan’s videos and required quizzes to earn your certificate.", tone: "var(--ln-rose)" },
];

export function Chapter2Benefits() {
  const reduceMotion = useReducedMotion();
  return (
    <section id="chapter-benefits" className={styles.section} aria-labelledby="benefits-heading">
      <div className={styles.wrap}>
        <div className={styles.head}><h2 id="benefits-heading">Features &amp; benefits</h2><p>What every Phantom King learner gets</p></div>
        <ul className={styles.tiles}>
          {BENEFITS.map(({ icon: Icon, title, text, tone }, index) => (
            <motion.li key={title} className={styles.tile} style={{ "--tone": tone } as CSSProperties} initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.5, delay: index * 0.12 }}>
              <Icon aria-hidden="true" />
              <svg className={styles.squiggle} viewBox="0 0 100 100" aria-hidden="true"><path d="M20 8C8 34 30 48 44 30S30-2 24 22s14 54 34 42 4-38-8-24 2 56 40 44" /></svg>
              <h3>{title}</h3>
              <p>{text}</p>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}
