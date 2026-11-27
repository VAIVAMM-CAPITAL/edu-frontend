import { apiClient } from "@/lib/api/client";
import type { User } from "@/features/auth/types";

export interface AccountSession {
    sessionId: string;
    provider: string;
    userAgent: string | null;
    /** Returned by the API for server-side session matching. Not displayed in the UI. */
    ipAddress: string | null;
    createdAt: string;
    lastUsedAt: string;
    expiresAt: string;
    current: boolean;
}

/** Readable message from an API error (shared helper; kept here for existing imports). */
export { apiErrorMessage } from "@/lib/api/error-message";

/** The signed-in user's own account. Every call is authorized by the session cookie. */
export const accountApi = {
    me: async (): Promise<User> => (await apiClient.get("/auth/me")).data,
    updateProfile: async (input: { firstName?: string; lastName?: string; state?: string; address?: string }): Promise<User> =>
        (await apiClient.patch("/auth/profile", input)).data,
    changePassword: async (input: { currentPassword: string; newPassword: string }): Promise<{ message: string; otherSessionsSignedOut: number }> =>
        (await apiClient.post("/auth/change-password", input)).data,
    sessions: async (): Promise<AccountSession[]> => (await apiClient.get("/auth/sessions")).data,
    revokeSession: async (sessionId: string) => (await apiClient.delete(`/auth/sessions/${sessionId}`)).data,
};
