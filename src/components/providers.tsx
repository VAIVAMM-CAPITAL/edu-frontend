"use client";
import { AccountCountryGate } from "@/components/auth/account-country-gate";
import { SessionKeepAlive } from "@/components/auth/session-keep-alive";
import { QueryProvider } from "@/lib/providers/query-provider";
import { Toaster } from "sonner";
import { PlanSuggestionPopup } from "@/features/plans/components/plan-suggestion-popup";
export function Providers({ children }: {
    children: React.ReactNode;
}) {
    return (<QueryProvider>
      <SessionKeepAlive />
      <AccountCountryGate>{children}</AccountCountryGate>
      <Toaster position="top-right"/>
      {/* Next-plan advert on home, module, cart and checkout pages. */}
      <PlanSuggestionPopup />
    </QueryProvider>);
}
