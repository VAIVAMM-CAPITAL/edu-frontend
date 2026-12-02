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
import { Eyebrow } from "@/features/prime-landing/components/ui/Eyebrow";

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
    <motion.section
      id="chapter-plans"
      className="relative w-full border-t border-[var(--fog)] py-12 sm:py-16"
      style={{ backgroundColor: "var(--paper)", scrollMarginTop: 72 }}
      aria-labelledby="plans-heading"
      onViewportEnter={() => setChapter("plans")}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow onPaper>Membership plans</Eyebrow>
          <h2 id="plans-heading" className="pk-section-title mt-3 text-[var(--text-primary)]" style={{ fontSize: "var(--section-heading-size)", lineHeight: 1.15 }}>
            Choose your learning plan.
          </h2>
        </div>

        {plans.isSuccess && !!plans.data?.data.length && <div role="group" aria-label="Membership view" className="mx-auto mt-6 flex w-fit flex-wrap justify-center gap-1 rounded-xl border border-[var(--fog)] p-1">
          <button type="button" onClick={() => setView("overview")} aria-pressed={view === "overview"} className={`min-h-11 rounded-lg px-5 text-sm ${view === "overview" ? "bg-[var(--paper-card)] font-medium" : "text-[var(--text-secondary)]"}`}>Plan overview</button>
          <button type="button" onClick={() => setView("compare")} aria-pressed={view === "compare"} className={`min-h-11 rounded-lg px-5 text-sm ${view === "compare" ? "bg-[var(--paper-card)] font-medium" : "text-[var(--text-secondary)]"}`}>Compare plans</button>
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
