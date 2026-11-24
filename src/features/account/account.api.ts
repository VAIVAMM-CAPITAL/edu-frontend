import { apiClient } from "@/lib/api/client";
import type { User } from "@/features/auth/types";

export interface AccountSession {
    sessionId: string;
    provider: string;
    userAgent: string | null;
    ipAddress: string | null;
    createdAt: string;
    lastUsedAt: string;
    expiresAt: string;
    current: boolean;
}

/** Readable message from a NestJS error response (string or validation list). */
export function apiErrorMessage(error: unknown, fallback: string): string {
    const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
    if (Array.isArray(message)) return message[0] ?? fallback;
    return message || fallback;
}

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
