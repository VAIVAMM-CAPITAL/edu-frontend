"use client";

import { motion } from "framer-motion";
import { Reveal } from "@/components/marketing/motion/Reveal";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { scaleIn } from "@/lib/marketing-motion";
import { useAuthStore } from "@/lib/store/auth-store";

type Cta = { label: string; href: string; variant: "ghost" | "gold" | "primary" };

export function AnimatedCtaRow({ ctas }: { ctas: Cta[] }) {
  // A sign-up call to action makes no sense for someone already signed in: send them to their learning.
  const authKnown = useAuthStore((state) => state.isHydrated);
  const signedIn = useAuthStore((state) => state.isHydrated && !!state.user);
  const shown = ctas
    .filter((cta) => cta.href !== "/signup" || authKnown)
    .map((cta) => (cta.href === "/signup" && signedIn ? { ...cta, label: "My learning", href: "/learner/dashboard" } : cta));
  return (
    <Reveal className="mt-20 flex flex-wrap gap-4" variants={scaleIn}>
      {shown.map((cta, i) => (
        <motion.div
          key={cta.href}
          whileHover={{ scale: 1.04, y: -2 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: "spring", stiffness: 400, damping: 22 }}
        >
          <Button
            asChild
            size="lg"
            variant={cta.variant === "ghost" ? "outline" : "default"}
            className={`h-11 rounded-full px-6 ${cta.variant === "ghost" ? "border-[var(--fog)] bg-transparent text-[var(--text-primary)]" : ""}`}
          >
            <Link href={cta.href}>{cta.label}</Link>
          </Button>
        </motion.div>
      ))}
    </Reveal>
  );
}
