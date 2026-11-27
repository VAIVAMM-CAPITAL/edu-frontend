"use client";
import { useEffect, useState } from "react";
import { safeReturnPath } from "@/lib/auth-return";
import { apiClient } from "@/lib/api/client";

const ERRORS: Record<string, string> = {
    google_unavailable: "Google sign-in is not available right now.",
    google_cancelled: "Google sign-in was cancelled.",
    google_state: "Google sign-in expired. Please try again.",
    google_failed: "Google sign-in failed. Please try again or use your password.",
};

export function googleSignInError(code: string | null): string | null {
    return code ? ERRORS[code] ?? null : null;
}

/** Shown only when the API has Google sign-in configured. */
export function GoogleSignInButton({ redirect, label = "Continue with Google" }: { redirect?: string | null; label?: string }) {
    const [enabled, setEnabled] = useState(false);
    useEffect(() => {
        let active = true;
        apiClient
            .get<{ google: boolean }>("/auth/providers")
            .then(({ data }) => active && setEnabled(!!data.google))
            .catch(() => active && setEnabled(false));
        return () => {
            active = false;
        };
    }, []);
    if (!enabled) return null;
    const safeRedirect = safeReturnPath(redirect);
    const href = `/api/auth/google${safeRedirect ? `?redirect=${encodeURIComponent(safeRedirect)}` : ""}`;
    return (<>
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center" aria-hidden="true"><span className="w-full border-t border-border"/></div>
          <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">or</span></div>
        </div>
        <a href={href} className="flex h-11 sm:h-12 w-full items-center justify-center gap-3 rounded-md border border-border bg-background text-sm font-semibold text-foreground transition-colors hover:bg-accent">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.4-1.6 4-5.4 4-3.3 0-5.9-2.7-5.9-6s2.6-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.6 14.6 2.6 12 2.6 6.9 2.6 2.8 6.8 2.8 12s4.1 9.4 9.2 9.4c5.3 0 8.8-3.7 8.8-9 0-.6-.1-1.1-.2-1.6H12z"/></svg>
          {label}
        </a>
      </>);
}
