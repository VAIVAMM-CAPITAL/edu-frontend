"use client";

import { useAuthStore } from "@/lib/store/auth-store";
import { useEffect, useState } from "react";
import { MARKETS, getMarket, readMarketCookie, writeMarketCookie, isMarketCode, type MarketCode } from "@/lib/market";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Country picker for prices. The choice is stored in a cookie that the API
 * client and the middleware send with every request, then the page reloads so
 * every price, the cart and checkout switch to that country's price list.
 * Signed-in learners have a fixed account country, so it is hidden for them.
 */
export function MarketSelector({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const signedIn = useAuthStore((state) => !!state.user);
  const [mounted, setMounted] = useState(false);
  const [market, setMarket] = useState<MarketCode | null>(null);

  useEffect(() => {
    setMarket(readMarketCookie());
    setMounted(true);
  }, []);

  const current = getMarket(market);
  if (mounted && signedIn) return null;

  return (
    <Select
      value={current.code}
      onValueChange={(next) => {
        if (!isMarketCode(next) || next === current.code) return;
        writeMarketCookie(next);
        setMarket(next);
        window.location.reload();
      }}
    >
      <SelectTrigger
        aria-label="Country for prices"
        title={`Prices in ${current.currency} for ${current.name}`}
        className={cn(
          "h-10 w-auto shrink-0 gap-2 whitespace-nowrap rounded-full px-3 text-xs font-medium focus:ring-offset-0",
          tone === "dark" ? "border-[var(--nav-border,var(--border))] bg-transparent text-current hover:bg-[var(--nav-surface,transparent)]" : "",
          className,
        )}
      >
        <SelectValue>
          <span className="flex items-center gap-2">
            <span aria-hidden="true">{current.flag}</span>
            {/* The full country name only where the bar has room for it (the mobile menu, and wide screens); the list always shows it. */}
            <span className="truncate whitespace-nowrap lg:hidden min-[1440px]:inline">{current.name}</span>
            <span className="text-muted-foreground">{current.currency}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      {/* Above the mobile menu panel (z-70). */}
      <SelectContent align="end" className="z-[100] min-w-[14rem]">
        {MARKETS.map((item) => (
          <SelectItem key={item.code} value={item.code}>
            <span className="flex w-full items-center gap-2">
              <span aria-hidden="true">{item.flag}</span>
              <span className="flex-1">{item.name}</span>
              <span className="text-xs text-muted-foreground">{item.currency}</span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
