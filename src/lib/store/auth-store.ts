import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { endSecuritySession } from '@/lib/session-security';
import { User } from '@/features/auth/types';

/**
 * The signed-in profile, for rendering only. The session itself lives in
 * HTTP-only cookies that page scripts cannot read; the server decides access.
 */
interface AuthState {
    user: User | null;
    isHydrated: boolean;
    setUser: (user: User | null) => void;
    setHydrated: (hydrated: boolean) => void;
    /** Revokes the session on the server, then clears local state. */
    logout: () => Promise<void>;
    /** Clears local state only (the server already ended the session). */
    clearSession: () => void;
}

/** Session flag read by the plan suggestion: set when someone signs in on this tab. */
export const JUST_SIGNED_IN_KEY = 'pk-just-signed-in';

function markJustSignedIn() {
    if (typeof window === 'undefined') return;
    try {
        sessionStorage.setItem(JUST_SIGNED_IN_KEY, String(Date.now()));
    } catch {
        /* storage blocked */
    }
}

function clearLocalState() {
    if (typeof window === 'undefined') return;
    // Remove tokens left behind by the previous client, which stored them in script-readable places.
    try {
        localStorage.removeItem('auth-token');
        sessionStorage.removeItem(JUST_SIGNED_IN_KEY);
        sessionStorage.removeItem('pk-plan-suggestion-dismissed');
    } catch {
        /* storage blocked */
    }
    document.cookie = 'auth-token=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;SameSite=Lax;';
}

export const useAuthStore = create<AuthState>()(persist((set) => ({
    user: null,
    isHydrated: false,
    // Signed out -> signed in is a fresh login (restoring a saved profile does not go through here).
    setUser: (user) => set((state) => {
        if (!state.user && user) markJustSignedIn();
        return { user };
    }),
    setHydrated: (hydrated) => set({ isHydrated: hydrated }),
    clearSession: () => {
        set({ user: null });
        clearLocalState();
        // An ended session is not a fresh sign-in: drop the flag so the next visitor's page does not act on it.
        try {
            sessionStorage.removeItem(JUST_SIGNED_IN_KEY);
        } catch {
            /* storage blocked */
        }
    },
    logout: async () => {
        try {
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
        } catch {
            /* offline: the cookies are still cleared below on the next server response */
        }
        endSecuritySession();
        set({ user: null });
        clearLocalState();
        try {
            sessionStorage.clear();
        } catch {
            /* storage blocked */
        }
    },
}), {
    name: 'auth-storage',
    // Only the display profile is persisted, never a token.
    partialize: (state) => ({ user: state.user }),
    onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
        clearLocalState();
    },
}));

/** True when a user is signed in (as far as the UI knows; the server is authoritative). */
export const selectIsAuthenticated = (state: AuthState) => !!state.user;
