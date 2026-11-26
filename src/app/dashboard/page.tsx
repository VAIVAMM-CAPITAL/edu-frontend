"use client";
import { useEffect } from "react";
import { PageLoader } from "@/components/ui/page-loader";
import { currentAccount } from "@/components/auth/signed-in-gate";
import { useAuthStore } from "@/lib/store/auth-store";

/**
 * "/dashboard" has no page of its own. With a live session it opens the
 * homepage; with an ended, expired or missing session it opens the sign-in
 * form (or the sign-up form when the visitor came from it). The server decides.
 */
export default function DashboardRedirect() {
    const clearSession = useAuthStore((state) => state.clearSession);
    useEffect(() => {
        let active = true;
        void currentAccount().then((account) => {
            const ok = !!account;
            if (!active) return;
            if (ok) return window.location.replace("/");
            clearSession();
            let from = "";
            try { from = new URL(document.referrer).pathname; } catch { from = ""; }
            window.location.replace(from.startsWith("/signup") ? "/signup" : "/login?reason=session_ended");
        });
        return () => {
            active = false;
        };
    }, [clearSession]);
    return <PageLoader variant="screen" label="Opening Phantom King" />;
}
