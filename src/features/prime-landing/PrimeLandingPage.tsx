"use client";

import "@/features/prime-landing/PrimeLandingStyles.module.css";

import { LenisProvider } from "@/features/prime-landing/components/providers/LenisProvider";
import { DebugFlags } from "@/features/prime-landing/components/providers/DebugFlags";
import { ScrollDebug } from "@/features/prime-landing/components/ui/ScrollDebug";
import { BackgroundCanvas } from "@/features/prime-landing/components/ui/BackgroundCanvas";
import { TopNav } from "@/features/prime-landing/components/ui/TopNav";
import { HashScrollHandler } from "@/features/prime-landing/components/ui/HashScrollHandler";
import { Footer } from "@/features/prime-landing/components/ui/Footer";
import { ForexTicker } from "@/features/prime-landing/components/ui/ForexTicker";

import { PurchaseFaq } from "@/features/commerce/components/purchase-faq";
import { FindYourPath } from "./components/experience/FindYourPath";
import { Chapter1Gate } from "@/features/prime-landing/components/chapters/Chapter1Gate";
import { Chapter3Stats } from "@/features/prime-landing/components/chapters/Chapter3Stats";
import { Chapter5Courses } from "@/features/prime-landing/components/chapters/Chapter5Courses";
import { Chapter6HowItWorks } from "@/features/prime-landing/components/chapters/Chapter6HowItWorks";
import { Chapter7Plans } from "@/features/prime-landing/components/chapters/Chapter7Plans";
import { Chapter8Graduation } from "@/features/prime-landing/components/chapters/Chapter8Graduation";

export function PrimeLandingPage() {
  return (
    <div className="primeLanding">
      <BackgroundCanvas />
      <DebugFlags />
      <LenisProvider>
        <HashScrollHandler />
        <TopNav />
        <main id="main-content" className="pk-has-ticker relative">
          {/* Live forex strip directly under the fixed header. */}
          <ForexTicker className="mt-16" />
          <Chapter1Gate />
          <Chapter3Stats />
          <Chapter5Courses />
          <FindYourPath />
          <Chapter6HowItWorks />
          <Chapter7Plans />
          <PurchaseFaq />
          <Chapter8Graduation />
        </main>
        <Footer />
      </LenisProvider>
      <ScrollDebug />
    </div>
  );
}

