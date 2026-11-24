"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { registerGsap, ScrollTrigger } from "@/features/prime-landing/lib/gsap";
import { bindLenisToScrollTrigger } from "@/features/prime-landing/lib/scroll";
import { useScrollStore } from "@/features/prime-landing/components/providers/ScrollStore";

interface Props {
  children: React.ReactNode;
}

export function LenisProvider({ children }: Props) {
  const lenisRef = useRef<Lenis | null>(null);
  const setScrollY = useScrollStore((s) => s.setScrollY);

  useEffect(() => {
    registerGsap();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const updateScroll = () => setScrollY(window.scrollY);
      updateScroll();
      window.addEventListener("scroll", updateScroll, { passive: true });
      ScrollTrigger.refresh();
      return () => window.removeEventListener("scroll", updateScroll);
    }

    const lenis = new Lenis({
      lerp: 0.08,
      wheelMultiplier: 1,
      smoothWheel: true,
      touchMultiplier: 1.2,
    });
    lenisRef.current = lenis;
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;

    lenis.on("scroll", ({ scroll }: { scroll: number }) => {
      setScrollY(scroll);
    });

    const cleanup = bindLenisToScrollTrigger(lenis);
    const refreshId = window.setTimeout(() => ScrollTrigger.refresh(), 100);
    let refreshTimer: number | undefined;
    let lastHeight = 0;
    const observer = new ResizeObserver(([entry]) => {
      const height = Math.round(entry.contentRect.height);
      if (height === lastHeight) return;
      lastHeight = height;
      window.clearTimeout(refreshTimer);
      // Wait for an expanding course card to settle instead of refreshing pins every frame.
      refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 160);
    });
    // Course data and expanded video lists change the position of later pinned chapters.
    const main = document.querySelector(".primeLanding main");
    if (main) observer.observe(main);

    return () => {
      window.clearTimeout(refreshId);
      observer.disconnect();
      window.clearTimeout(refreshTimer);
      cleanup();
      lenis.destroy();
      lenisRef.current = null;
      delete (window as unknown as { __lenis?: Lenis }).__lenis;
    };
  }, [setScrollY]);

  return <>{children}</>;
}

