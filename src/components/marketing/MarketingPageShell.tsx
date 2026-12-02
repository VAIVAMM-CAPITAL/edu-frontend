"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import "@/features/prime-landing/PrimeLandingStyles.module.css";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { MarketingAmbient } from "@/components/marketing/motion/MarketingAmbient";
import { Footer } from "@/features/prime-landing/components/ui/Footer";
import { pageEnter } from "@/lib/marketing-motion";

/** `ambient={false}`: a plain page background, for long reading. */
export function MarketingPageShell({ children, ambient = true }: { children: ReactNode; ambient?: boolean }) {
  return (
    <div className="primeLanding relative min-h-screen overflow-x-clip" style={{ backgroundColor: "var(--surface-ink)" }}>
      {ambient && <MarketingAmbient />}
      <MarketingNav variant="static" />
      <motion.div
        className="relative z-[1]"
        variants={pageEnter}
        initial="hidden"
        animate="visible"
      >
        {children}
      </motion.div>
      <div className="relative z-[1]">
        <Footer />
      </div>
    </div>
  );
}
