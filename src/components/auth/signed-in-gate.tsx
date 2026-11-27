"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Loader2, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiClient, refreshSession } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import { getDashboardRoute, useLogout } from "@/features/auth/hooks/use-auth";
import type { User } from "@/features/auth/types";

type GateState = { status: "checking" } | { status: "signed-in"; user: User } | { status: "signed-out" };

/** Only a real account counts as signed in, never an empty or unexpected answer. */
export function isAccount(value: unknown): value is User {
    const user = value as Partial<User> | null;
    return !!user && typeof user === "object" && typeof user.id === "string" && typeof user.email === "string" && typeof user.role === "string";
}

/** The live session's account, or null. One refresh is tried if the access token has expired. */
export async function currentAccount(): Promise<User | null> {
    const me = async () => {
        const { data } = await apiClient.get<unknown>("/auth/me");
        return isAccount(data) ? data : null;
    };
    try {
        return await me();
    } catch {
        if (!(await refreshSession())) return null;
        try {
            return await me();
        } catch {
            return null;
        }
    }
}

/**
 * Sign-in and sign-up pages for someone who is already signed in: they stay on
 * this page and are told so; to use another account they log out first. The
 * server decides (a live session), never a saved profile or a leftover cookie.
 * Signed out, ended or expired sessions see the form.
 */
export function SignedInGate({ children, action }: { children: ReactNode; action: "sign in" | "create an account" }) {
    const [state, setState] = useState<GateState>({ status: "checking" });
    const { setUser, clearSession } = useAuthStore();
    const logout = useLogout();

    useEffect(() => {
        let active = true;
        void currentAccount().then((user) => {
            if (!active) return;
            if (user) {
                setUser(user);
                setState({ status: "signed-in", user });
            } else {
                clearSession();
                setState({ status: "signed-out" });
            }
        });
        return () => {
            active = false;
        };
    }, [setUser, clearSession]);

    if (state.status === "checking") {
        return (<div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true"/> Checking your session…
        </div>);
    }
    if (state.status === "signed-out") return <>{children}</>;

    const { user } = state;
    const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
    return (<section className="space-y-5 rounded-xl border border-border bg-card p-6 text-center" data-testid="signed-in-gate" aria-live="polite">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <ShieldCheck className="h-6 w-6" aria-hidden="true"/>
      </div>
      <div className="space-y-1.5">
        <h2 className="text-xl font-semibold text-foreground">You&apos;re already signed in</h2>
        <p className="text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{name}</span>{name !== user.email ? <> ({user.email})</> : null}. To {action} with a different account, log out first.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button asChild variant="outline">
          <Link href={getDashboardRoute(user.role)}>Go to my dashboard</Link>
        </Button>
        <Button onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true"/>{logout.isPending ? "Logging out…" : "Log out"}
        </Button>
      </div>
    </section>);
}
