"use client";

import type { CSSProperties } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { ListChecks, ShoppingBag } from "lucide-react";
import { formatMoney } from "@/lib/market";
import { scrollToHash } from "@/lib/site-navigation";
import type { Plan } from "@/features/plans/plans.api";
import styles from "../../landing.module.css";

const TONES = ["var(--ln-yellow)", "var(--ln-blue)", "var(--ln-rose)"];

/** The membership plans as three letters in an envelope; the full benefits follow below. */
export function PlanEnvelope({ plans, busy, onBuy }: { plans: Plan[]; busy: boolean; onBuy: (plan: Plan) => void }) {
  const reduceMotion = useReducedMotion();
  return (
    <div className={styles.envelope}>
      <svg className={styles.ribbon} viewBox="0 0 1440 700" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 480C60 520 140 540 240 560M1180 420C1180 240 1290 160 1460 206" /></svg>
      <svg className={styles.flap} viewBox="0 0 1072 700" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--ln-card)" d="M0 525 438 34C492-10 580-10 634 34L1072 525V700H0Z" /></svg>
      <div className={styles.letters}>
        {plans.slice(0, 3).map((plan, index) => (
          <motion.article key={plan.planId} className={styles.letter} style={{ "--tone": TONES[index] } as CSSProperties} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true, amount: 0.2 }} transition={reduceMotion ? { duration: 0 } : { duration: 0.5, delay: index * 0.14 }}>
            <h3>{plan.name}</h3>
            <p>{plan.tagline}</p>
            <div className={styles.sender}>
              <span aria-hidden="true"><Image src="/brand/phantom-king-crown-2026.png" alt="" width={54} height={44} /></span>
              <span><strong>{plan.price ? formatMoney(plan.price, plan.currency) : "Not on sale here"}</strong><small>{plan.videoCount} videos</small></span>
              <button type="button" aria-label={`What is included in ${plan.name}`} title="What is included" onClick={() => scrollToHash("#plan-details")}><ListChecks aria-hidden="true" /></button>
              {plan.canBuy && plan.purchasable && !plan.owned ? <button type="button" disabled={busy} aria-label={`Buy ${plan.name}`} title={`Buy ${plan.name}`} onClick={() => onBuy(plan)}><ShoppingBag aria-hidden="true" /></button> : null}
            </div>
          </motion.article>
        ))}
      </div>
      <svg className={styles.front} viewBox="0 0 1072 180" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--ln-card)" d="M0 0H1072V180H0Z" /><path fill="var(--ln-paper)" d="M330 180 536 22 742 180Z" /><path fill="var(--ln-panel)" d="M0 0H1072L704 153 536 22 366 153Z" /></svg>
    </div>
  );
}
