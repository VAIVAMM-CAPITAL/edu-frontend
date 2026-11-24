"use client";
import { PageLoader } from "@/components/ui/page-loader";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import { MARKETS, marketForCountry, writeMarketCookie } from "@/lib/market";
import type { User } from "@/features/auth/types";
import { Button } from "@/components/ui/button";

/** Existing accounts choose once; signup already records this choice. */
export function AccountCountryGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, isHydrated, setUser } = useAuthStore();
  const client = useQueryClient();
  const [country, setCountry] = useState("");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const privatePage = /^\/(learner|admin|instructor|corporate|dashboard)(\/|$)/.test(pathname);
  const authPage = /^\/(login|signup|forgot-password|reset-password|verify-email)(\/|$)/.test(pathname);
  const enabled = mounted && isHydrated && !!user && !authPage;
  const key = ["account-profile", user?.id];
  const profile = useQuery({ queryKey: key, enabled,
    queryFn: async () => (await apiClient.get<User>("/auth/me")).data,
    staleTime: 60_000, retry: 1 });
  useEffect(() => {
    if (!profile.data) return;
    setUser(profile.data);
    if (profile.data.country) writeMarketCookie(marketForCountry(profile.data.country));
  }, [profile.data, setUser]);
  const save = useMutation({
    mutationFn: async () => (await apiClient.patch<User>("/auth/country", { country })).data,
    onSuccess: (data) => {
      setUser(data);
      if (data.country) writeMarketCookie(marketForCountry(data.country));
      client.setQueryData(key, data);
      client.invalidateQueries({ predicate: (query) => query.queryKey[0] !== "account-profile" });
    },
    onError: () => { void profile.refetch(); },
  });
  if (privatePage && (!mounted || !isHydrated)) return <PageLoader variant="screen" label="Loading your account" />;
  if (!enabled || profile.data?.country) return <>{children}</>;
  if (profile.isLoading) return <PageLoader variant="screen" label="Loading your account" />;
  if (profile.isError) return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-foreground"><p>Your account could not be loaded.</p><Button onClick={() => void profile.refetch()}>Try again</Button></div>;
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <form className="w-full max-w-md space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <h1 className="text-2xl font-semibold">Choose your account country</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Your account was created before country selection was added. Choose once to set your prices and payment options. This country will be locked to your account.</p>
        <label htmlFor="account-country" className="block text-sm font-medium">Country</label>
        <select id="account-country" value={country} onChange={(event) => setCountry(event.target.value)} required disabled={save.isPending}
          className="h-12 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
          <option value="" disabled>Select your country</option>
          {MARKETS.map((market) => <option key={market.code} value={market.country}>{market.flag} {market.name} · {market.currency}</option>)}
        </select>
        {save.isError && <p role="alert" className="text-sm text-destructive">Could not save your country. Please try again.</p>}
        <Button type="submit" className="w-full" disabled={!country || save.isPending}>{save.isPending ? "Saving…" : "Save country and continue"}</Button>
      </form>
    </main>
  );
}
