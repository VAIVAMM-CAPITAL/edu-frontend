"use client";
import { PageLoader } from "@/components/ui/page-loader";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { MEMBERSHIP_NOTE } from "@/config/phantom-content";
import { usePlans, planPaymentHref, type Plan } from "@/features/plans/plans.api";
import { useAuthStore } from "@/lib/store/auth-store";
import { PlanOfferComparison } from "@/features/plans/components/plan-offer-comparison";
import { PlanCard } from "@/features/plans/components/plan-card";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";
import { PlanEnvelope } from "./PlanEnvelope";
import styles from "../../landing.module.css";

export function Chapter7Plans() {
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const setChapter = useScrollStore((s) => s.setChapter);
  const plans = usePlans();
  const signedIn = useAuthStore((state) => !!state.user);
  const [view, setView] = useState<"overview" | "compare">("overview");
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const errors: Record<string, string> = {};
  const [chosen, setChosen] = useState<string | null>(null);
  const firstBuyable = plans.data?.data.find((plan) => plan.canBuy && plan.purchasable)?.planId ?? null;
  const selectedPlanId = chosen ?? firstBuyable;

  /**
   * Every plan is bought on the plan payment page (price, GST, coupon field).
   * Signed out: sign in first, preserving this plan’s offer on the payment page.
   */
  function buy(plan: Plan) {
    if (busyPlan !== null) return;
    const href = planPaymentHref(plan.planId, plan.offer?.couponCode);
    setBusyPlan(plan.planId);
    router.push(signedIn ? href : `/login?redirect=${encodeURIComponent(href)}`);
  }

  return (
    <motion.section id="chapter-plans" className={styles.section} aria-labelledby="plans-heading" onViewportEnter={() => setChapter("plans")}>
      <svg className={styles.clouds} viewBox="0 0 1440 420" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="ln-cloud" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--ln-card)" /><stop offset="1" stopColor="var(--ln-paper)" stopOpacity="0" /></linearGradient></defs><path fill="url(#ln-cloud)" d="M0 40C130-10 230 70 280 180C330 130 400 140 440 190C500 90 620 90 690 180C760 20 900-10 1010 40C1110 90 1160 160 1210 190C1260 100 1340 30 1440 20V420H0Z" /></svg>
      <div className={styles.wrap}>
        <div className={styles.head}><h2 id="plans-heading">Membership plans</h2><p>A plan opens a whole set of modules at once. Pay once and keep it for life.</p></div>
        {plans.data?.data.length ? <PlanEnvelope plans={plans.data.data} busy={busyPlan !== null} onBuy={buy} /> : null}
        <div id="plan-details" className="scroll-mt-28" />

        {plans.isSuccess && !!plans.data?.data.length && <div role="group" aria-label="Membership view" className="mx-auto mt-14 flex w-fit flex-wrap justify-center gap-1 rounded-full bg-[var(--ln-card)] p-1.5">
          <button type="button" onClick={() => setView("overview")} aria-pressed={view === "overview"} className={`min-h-11 rounded-full px-6 text-sm ${view === "overview" ? "bg-[var(--ln-solid)] font-medium text-[var(--ln-on-solid)]" : "text-[var(--ln-quiet)]"}`}>Plan overview</button>
          <button type="button" onClick={() => setView("compare")} aria-pressed={view === "compare"} className={`min-h-11 rounded-full px-6 text-sm ${view === "compare" ? "bg-[var(--ln-solid)] font-medium text-[var(--ln-on-solid)]" : "text-[var(--ln-quiet)]"}`}>Compare plans</button>
        </div>}

        {plans.isLoading ? (
          <PageLoader variant="section" label="Loading plans" className="mt-6" />
        ) : plans.isError ? (
          <p role="alert" className="mt-12 text-center text-sm" style={{ color: "var(--text-secondary)" }}>
            Plans could not be loaded.{" "}
            <button type="button" className="underline" onClick={() => void plans.refetch()}>
              Try again
            </button>
          </p>
        ) : !plans.data?.data.length ? (
          <p role="status" className="mt-8 text-center text-sm text-[var(--text-secondary)]">Membership plans are not available yet. You can still explore individual modules.</p>
        ) : view === "compare" ? (
          <div id="plan-comparison" className="mt-8 rounded-3xl border border-border bg-card p-5 text-card-foreground shadow-sm sm:p-8" data-testid="plan-comparison">
            <PlanOfferComparison plans={plans.data.data} selectedPlanId={selectedPlanId} onSelect={setChosen} onClaim={buy} busy={busyPlan !== null} headingId="plan-comparison-heading" />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 xl:grid-cols-3">
            {(plans.data?.data ?? []).map((plan, i) => (
              <motion.div
                key={plan.planId}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.45, delay: i * 0.07 }}
                data-testid="plan-card"
                className="h-full min-w-0"
              >
                <PlanCard
                  plan={plan}
                  highlighted={plan.tier === 2}
                  busy={busyPlan === plan.planId}
                  checkoutBusy={busyPlan !== null}
                  error={errors[plan.planId] ?? null}
                  onBuy={() => buy(plan)}
                />
              </motion.div>
            ))}
          </div>
        )}

        <p
          className="mx-auto mt-10 max-w-3xl text-center text-xs leading-relaxed"
          style={{ color: "var(--text-tertiary)" }}
        >
          {MEMBERSHIP_NOTE}
        </p>
      </div>
    </motion.section>
  );
}
