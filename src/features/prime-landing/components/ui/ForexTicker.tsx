"use client";

import { useEffect, useState } from "react";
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

/**
 * TradingView's own widget document. Its loader script only builds this URL and
 * an iframe, so we render the iframe directly: no third-party JavaScript runs in
 * our origin (no access to our DOM, storage or session), and the frame is
 * sandboxed to what the widget needs. The settings travel in the hash, as the
 * loader does it; `locale` is a query parameter.
 */
export const TICKER_WIDGET_ORIGIN = "https://www.tradingview-widget.com";

export function tickerWidgetSrc(colorTheme: "light" | "dark"): string {
  const settings = { symbols: SYMBOLS, showSymbolLogo: false, isTransparent: true, displayMode: "compact", colorTheme };
  return `${TICKER_WIDGET_ORIGIN}/embed-widget/ticker-tape/?locale=en#${encodeURIComponent(JSON.stringify(settings))}`;
}

/**
 * Live forex strip under the site header: major currency pairs and gold,
 * streamed by TradingView's ticker widget and matched to the light/dark theme.
 */
export function ForexTicker({ className }: { className?: string }) {
  const { resolvedTheme } = useTheme();
  // The theme is only known after hydration; render the frame then, so server
  // and client markup match and the widget never loads twice.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const colorTheme = resolvedTheme === "dark" ? "dark" : "light";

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
        {/* The widget is drawn at 76% so the compact tape fits the 52px strip. */}
        <div className="h-[68px] w-[131.579%] origin-top-left scale-[0.76]">
          {mounted && (
            <iframe
              key={colorTheme}
              src={tickerWidgetSrc(colorTheme)}
              title="Live forex prices from TradingView"
              // The widget's document is always color-scheme light; on a dark page
              // the browser would otherwise paint a solid white canvas behind it.
              className="block h-full w-full border-0 [color-scheme:light]"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              // allow-same-origin applies to TradingView's own origin (it needs
              // its storage and socket); the frame stays cross-origin to us.
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            />
          )}
        </div>
      </div>
    </section>
  );
}
