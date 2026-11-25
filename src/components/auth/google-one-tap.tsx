"use client";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
import type { User } from "@/features/auth/types";
import { marketForCountry, writeMarketCookie } from "@/lib/market";
import { clearAuthReturn, readAuthReturn, safeReturnPath } from "@/lib/auth-return";

/** The parts of Google Identity Services (accounts.google.com/gsi/client) used here. */
interface GoogleIdentity {
    accounts: {
        id: {
            initialize(options: {
                client_id: string;
                nonce: string;
                callback: (response: { credential?: string }) => void;
                auto_select?: boolean;
                cancel_on_tap_outside?: boolean;
                context?: "signin" | "signup" | "use";
                itp_support?: boolean;
                use_fedcm_for_prompt?: boolean;
            }): void;
            prompt(): void;
            cancel(): void;
        };
    };
}
declare global {
    interface Window { google?: GoogleIdentity }
}

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let scriptLoading: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
    if (window.google?.accounts?.id) return Promise.resolve();
    scriptLoading ??= new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        script.onload = () => resolve();
        script.onerror = () => {
            scriptLoading = null;
            reject(new Error("Google sign-in could not load."));
        };
        document.head.appendChild(script);
    });
    return scriptLoading;
}

const errorMessage = (error: unknown) =>
    (error as { response?: { data?: { message?: string } } })?.response?.data?.message || "Google sign-in failed. Please try again or use your password.";

/**
 * Google One Tap: the browser's own "Continue as …" prompt on the sign-in and
 * sign-up pages. Shown only when the API has Google sign-in configured. The ID
 * token must carry a nonce the API issued to this browser (HTTP-only cookie),
 * and the API verifies it with Google before signing in. Renders nothing itself.
 */
export function GoogleOneTap({ redirect, context = "signin" }: { redirect?: string | null; context?: "signin" | "signup" }) {
    const setUser = useAuthStore((state) => state.setUser);
    const busy = useRef(false);
    const redirectRef = useRef(redirect);
    redirectRef.current = redirect;

    useEffect(() => {
        let cancelled = false;

        const onCredential = async ({ credential }: { credential?: string }) => {
            if (!credential || busy.current) return;
            busy.current = true;
            const pending = toast.loading("Signing you in with Google…");
            try {
                const target = safeReturnPath(redirectRef.current) ?? readAuthReturn() ?? undefined;
                const { data } = await apiClient.post<{ redirect: string }>("/auth/google/one-tap", { credential, redirect: target });
                const { data: user } = await apiClient.get<User>("/auth/me");
                setUser(user);
                if (user.country) writeMarketCookie(marketForCountry(user.country));
                clearAuthReturn();
                window.location.href = safeReturnPath(data.redirect) ?? "/learner/dashboard";
            } catch (error) {
                busy.current = false;
                toast.error(errorMessage(error), { id: pending });
            }
        };

        (async () => {
            const { data: providers } = await apiClient.get<{ google: boolean; googleClientId?: string | null }>("/auth/providers");
            if (cancelled || !providers.google || !providers.googleClientId) return;
            const { data: start } = await apiClient.get<{ nonce: string; clientId: string }>("/auth/google/one-tap/nonce");
            await loadGoogleScript();
            if (cancelled || !window.google) return;
            window.google.accounts.id.initialize({
                client_id: start.clientId,
                nonce: start.nonce,
                callback: (response) => void onCredential(response),
                auto_select: false,
                cancel_on_tap_outside: true,
                context,
                itp_support: true,
                use_fedcm_for_prompt: true,
            });
            window.google.accounts.id.prompt();
        })().catch(() => {
            // No prompt (Google unavailable, blocked, or turned off): the button and password sign-in still work.
        });

        return () => {
            cancelled = true;
            window.google?.accounts?.id?.cancel();
        };
    }, [context, setUser]);

    return null;
}
