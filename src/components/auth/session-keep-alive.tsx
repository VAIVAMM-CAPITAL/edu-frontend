"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { apiClient, isSignedInArea, refreshSession } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import type { User } from "@/features/auth/types";

/** Access tokens last 15 minutes; renew a little earlier while the tab is open. */
const REFRESH_EVERY_MS = 10 * 60 * 1000;

/**
 * The server is the source of truth for who is signed in. On signed-in pages
 * the session is confirmed once per load: a valid session (re)fills the
 * profile, so the header and the learner's courses always show; an invalid
 * one goes to sign-in (handled by the API client) instead of leaving empty
 * pages. While a profile is held, the short-lived access token is renewed.
 */
export function SessionKeepAlive() {
    const pathname = usePathname();
    const isHydrated = useAuthStore((state) => state.isHydrated);
    const signedIn = useAuthStore((state) => state.isHydrated && !!state.user);
    const setUser = useAuthStore((state) => state.setUser);
    const clearSession = useAuthStore((state) => state.clearSession);
    const inSignedInArea = isSignedInArea(pathname ?? "");

    useEffect(() => {
        if (!isHydrated || (!signedIn && !inSignedInArea)) return;
        let cancelled = false;
        apiClient
            .get<User>("/auth/me")
            .then(({ data }) => {
                if (!cancelled && data) setUser({ ...(useAuthStore.getState().user ?? {}), ...data });
            })
            .catch((error) => {
                // 401 after a failed refresh: the API client has already sent the user to sign in.
                if (!cancelled && error?.response?.status === 401) clearSession();
            });
        return () => {
            cancelled = true;
        };
    }, [isHydrated, signedIn, inSignedInArea, setUser, clearSession]);

    useEffect(() => {
        if (!signedIn) return;
        const timer = window.setInterval(() => {
            refreshSession().then((ok) => {
                if (!ok) clearSession();
            });
        }, REFRESH_EVERY_MS);
        const onVisible = () => {
            if (document.visibilityState === "visible") void refreshSession();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [signedIn, clearSession]);

    return null;
}
