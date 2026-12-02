"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Brain, Compass, GraduationCap, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { Eyebrow } from "@/features/prime-landing/components/ui/Eyebrow";

const PRINCIPLES = [
  { icon: Brain, title: "Intelligence over emotion", body: "Decisions come from analysis and a written plan, not from fear or excitement." },
  { icon: Compass, title: "Strategy over speculation", body: "Every setup has a reason to enter, a level that proves it wrong and a target." },
  { icon: GraduationCap, title: "We build knowledge", body: "We do not promise profits. We teach how markets move and why, step by step." },
  { icon: ShieldAlert, title: "We respect risk", body: "Position sizing and risk controls come first, so one trade never decides an account." },
];

/** What Phantom King stands for, as four short principles. */
export function Chapter2Manifesto() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore((s) => s.setChapter);
  return (
    <motion.section
      id="chapter-manifesto"
      className="relative w-full border-t border-[var(--fog)] py-12 sm:py-16"
      style={{ backgroundColor: "var(--paper)" }}
      aria-labelledby="principles-heading"
      onViewportEnter={() => setChapter("manifesto")}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <Eyebrow onPaper>Our principles</Eyebrow>
          <h2 id="principles-heading" className="display mt-3 text-[var(--text-primary)]" style={{ fontSize: "clamp(1.75rem, 3.2vw, 2.5rem)", lineHeight: 1.15 }}>
            Education first. <em className="italic text-[var(--gold-dark)]">No shortcuts around risk.</em>
          </h2>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map(({ icon: Icon, title, body }, index) => (
            <motion.li
              key={title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.45, delay: index * 0.06 }}
            >
              <Card className="h-full border-[var(--fog)] bg-[var(--paper-card)]">
                <CardContent className="space-y-3 p-6 pt-6 sm:p-6">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--mist)] text-[var(--gold-dark)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{body}</p>
                </CardContent>
              </Card>
            </motion.li>
          ))}
        </ul>
      </div>
    </motion.section>
  );
}
