"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { useAuthStore } from "@/lib/store/auth-store";

/** The existing closing actions, presented as a compact editorial sign-off. */
export function Chapter8Graduation() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore(s => s.setChapter);
  const signedIn = useAuthStore(state => !!state.user);
  return (
    <motion.section id="chapter-graduation" className="border-t border-[var(--fog)] bg-[var(--paper)] px-4 py-10 sm:px-6 sm:py-12 lg:px-8" aria-labelledby="closing-heading" onViewportEnter={() => setChapter("graduation")}>
      <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .4 }} transition={reduceMotion ? { duration: 0 } : { duration: .45 }} className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="text-[10px] uppercase tracking-[.14em] text-[var(--gold-bright)]">Your next chapter</p><h2 id="closing-heading" className="pk-section-title mt-3">{signedIn ? "Pick up where you left off." : "Start with a clearer perspective."}</h2></div>
        <div className="flex flex-wrap items-center gap-3"><Button asChild size="lg" className="h-12 gap-2 rounded-lg px-5 text-xs"><Link href={signedIn ? "/learner/my-courses" : "/courses"}>{signedIn ? "Go to my learning" : "Browse modules"}<ArrowRight aria-hidden="true" /></Link></Button><Button asChild size="lg" variant="outline" className="h-12 rounded-lg border-[var(--fog)] bg-transparent px-5 text-xs text-[var(--text-primary)]"><Link href="/contact">Contact our team</Link></Button></div>
      </motion.div>
    </motion.section>
  );
}
