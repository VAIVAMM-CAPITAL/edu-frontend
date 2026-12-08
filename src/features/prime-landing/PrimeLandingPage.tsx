"use client";

import "@/features/prime-landing/PrimeLandingStyles.module.css";

import { LenisProvider } from "@/features/prime-landing/components/providers/LenisProvider";
import { DebugFlags } from "@/features/prime-landing/components/providers/DebugFlags";
import { ScrollDebug } from "@/features/prime-landing/components/ui/ScrollDebug";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { HashScrollHandler } from "@/features/prime-landing/components/ui/HashScrollHandler";
import { LandingFooter } from "@/features/prime-landing/components/ui/LandingFooter";
import { ForexTicker } from "@/features/prime-landing/components/ui/ForexTicker";

import { PurchaseFaq } from "@/features/commerce/components/purchase-faq";
import { FindYourPath } from "./components/experience/FindYourPath";
import { Chapter1Gate } from "@/features/prime-landing/components/chapters/Chapter1Gate";
import { Chapter2Benefits } from "@/features/prime-landing/components/chapters/Chapter2Benefits";
import { LatestArticles } from "@/features/prime-landing/components/chapters/LatestArticles";
import { Chapter5Courses } from "@/features/prime-landing/components/chapters/Chapter5Courses";
import { Chapter6HowItWorks } from "@/features/prime-landing/components/chapters/Chapter6HowItWorks";
import { Chapter7Plans } from "@/features/prime-landing/components/chapters/Chapter7Plans";
import { Chapter8Graduation } from "@/features/prime-landing/components/chapters/Chapter8Graduation";
import styles from "./landing.module.css";

export function PrimeLandingPage() {
  return (
    <div className={`primeLanding ${styles.page}`}>
      <DebugFlags />
      <LenisProvider>
        <HashScrollHandler />
        <MarketingNav variant="floating" />
        <main id="main-content" className="relative">
          <Chapter1Gate />
          <ForexTicker />
          <Chapter2Benefits />
          <Chapter5Courses />
          <FindYourPath />
          <Chapter7Plans />
          <LatestArticles />
          <Chapter6HowItWorks />
          <PurchaseFaq />
          <Chapter8Graduation />
        </main>
        <LandingFooter />
      </LenisProvider>
      <ScrollDebug />
    </div>
  );
}

