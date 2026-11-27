"use client";
import { usePathname } from "next/navigation";
import { AccountCountryGate } from "@/components/auth/account-country-gate";
import { SessionKeepAlive } from "@/components/auth/session-keep-alive";
import { SessionLockBoundary } from "@/components/auth/session-lock-boundary";
import { QueryProvider } from "@/lib/providers/query-provider";
import { Toaster } from "sonner";
import { PlanSuggestionPopup } from "@/features/plans/components/plan-suggestion-popup";
import { WhatsAppHelpButton } from "@/components/support/whatsapp-help-button";
export function Providers({ children }: {
    children: React.ReactNode;
}) {
    const authPage = /^\/(login|signup|forgot-password|reset-password|verify-email)(\/|$)/.test(usePathname() ?? "");
    return (<QueryProvider>
      <SessionKeepAlive />
      <SessionLockBoundary>
      <AccountCountryGate>{children}</AccountCountryGate>
      <Toaster position="top-right"/>
      {/* Next-plan advert on home, module, cart and checkout pages. */}
      {!authPage && <PlanSuggestionPopup />}
      {/* WhatsApp help on every public and learner page except the payment steps; sits above the advert. */}
      <WhatsAppHelpButton />
      </SessionLockBoundary>
    </QueryProvider>);
}
