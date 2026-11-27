"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

/** Major pairs and gold, quoted live by TradingView. */
const SYMBOLS = [
  { proName: "FX:EURUSD", title: "EUR/USD" },
  { proName: "FX:GBPUSD", title: "GBP/USD" },
  { proName: "FX:USDJPY", title: "USD/JPY" },
  { proName: "OANDA:XAUUSD", title: "XAU/USD" },
  { proName: "FX:AUDUSD", title: "AUD/USD" },
  { proName: "FX:USDCAD", title: "USD/CAD" },
  { proName: "FX:USDCHF", title: "USD/CHF" },
  { proName: "FX_IDC:USDINR", title: "USD/INR" },
  { proName: "OANDA:XAGUSD", title: "XAG/USD" },
];

const WIDGET_SRC = "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";

/**
 * Live forex strip under the site header: major currency pairs and gold,
 * streamed by TradingView's ticker widget and matched to the light/dark theme.
 */
export function ForexTicker({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const host = hostRef.current;
    if (!mounted || !host) return;
    host.innerHTML = "";
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    host.appendChild(widget);
    const script = document.createElement("script");
    script.src = WIDGET_SRC;
    script.async = true;
    script.type = "text/javascript";
    script.textContent = JSON.stringify({
      symbols: SYMBOLS,
      showSymbolLogo: false,
      isTransparent: true,
      displayMode: "compact",
      colorTheme: resolvedTheme === "dark" ? "dark" : "light",
      locale: "en",
    });
    host.appendChild(script);
    return () => {
      host.innerHTML = "";
    };
  }, [mounted, resolvedTheme]);

  return (
    <section
      aria-label="Live forex prices"
      data-testid="forex-ticker"
      className={cn("relative z-10 flex h-[52px] items-stretch overflow-hidden border-b border-[var(--fog)] bg-[var(--surface-ink)]", className)}
    >
      <div className="flex shrink-0 items-center gap-2 border-r border-[var(--fog)] px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-secondary)] sm:px-4">
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
        </span>
        <span>Forex live</span>
      </div>
      <div className="min-w-0 flex-1 overflow-hidden" data-testid="forex-ticker-track">
        {/* TradingView writes width:100% onto its container. Keep the inverse
            scale on our own wrapper so that write cannot shorten the strip. */}
        <div className="h-[68px] w-[131.579%] origin-top-left scale-[0.76]">
          <div ref={hostRef} className="tradingview-widget-container h-full w-full" />
        </div>
      </div>
    </section>
  );
}
