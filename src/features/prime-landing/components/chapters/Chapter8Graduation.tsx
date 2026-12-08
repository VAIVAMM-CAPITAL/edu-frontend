"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { useAuthStore } from "@/lib/store/auth-store";
import styles from "../../landing.module.css";

/** The existing closing actions, presented as a compact editorial sign-off. */
export function Chapter8Graduation() {
  const reduceMotion = useReducedMotion();
  const setChapter = useScrollStore(s => s.setChapter);
  const signedIn = useAuthStore(state => !!state.user);
  return (
    <motion.section id="chapter-graduation" className={styles.section} style={{ paddingTop: 0 }} aria-labelledby="closing-heading" onViewportEnter={() => setChapter("graduation")}>
      <div className={styles.wrap}>
        <motion.div initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .4 }} transition={reduceMotion ? { duration: 0 } : { duration: .45 }} className={styles.closing}>
          <h2 id="closing-heading">{signedIn ? "Pick up where you left off." : "Start with a clearer perspective."}</h2>
          <div><Link href={signedIn ? "/learner/my-courses" : "/courses"} className={styles.pill}>{signedIn ? "Go to my learning" : "Browse modules"}</Link><Link href="/contact" className={`${styles.pill} ${styles.ghost}`}>Contact our team</Link></div>
        </motion.div>
      </div>
    </motion.section>
  );
}
