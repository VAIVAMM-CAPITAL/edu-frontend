import { apiClient } from '../client';
export interface LoginDto {
    email: string;
    password: string;
}
export interface RegisterDto {
    state?: string;
    phone: string;
    address: string;
    country: string;
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
}
/** Session tokens are HTTP-only cookies; only the profile is returned. */
export interface AuthResponse {
    accessExpiresAt?: string;
    sessionExpiresAt?: string;
    user: {
        id: string;
        email: string;
        firstName?: string;
        lastName?: string;
        role: string;
        country?: string | null;
    };
}
export const authApi = {
    login: async (dto: LoginDto): Promise<AuthResponse> => {
        const { data } = await apiClient.post('/auth/login', dto);
        return data;
    },
    register: async (dto: RegisterDto): Promise<AuthResponse> => {
        const { data } = await apiClient.post('/auth/register', dto);
        return data;
    },
    forgotPassword: async (email: string) => {
        const { data } = await apiClient.post('/auth/forgot-password', { email });
        return data;
    },
    resetPassword: async (token: string, newPassword: string) => {
        const { data } = await apiClient.post('/auth/reset-password', { token, newPassword });
        return data;
    },
    verifyEmail: async (token: string) => {
        const { data } = await apiClient.post('/auth/verify-email', { token });
        return data;
    },
    getProfile: async () => {
        const { data } = await apiClient.get('/auth/me');
        return data;
    },
    refresh: async () => {
        const { data } = await apiClient.post('/auth/refresh');
        return data;
    },
    logout: async () => {
        const { data } = await apiClient.post('/auth/logout');
        return data;
    },
    logoutAll: async () => {
        const { data } = await apiClient.post('/auth/logout-all');
        return data;
    },
    sessions: async (): Promise<Array<{ sessionId: string; provider: string; userAgent: string | null; ipAddress: string | null; createdAt: string; lastUsedAt: string; expiresAt: string; current: boolean }>> => {
        const { data } = await apiClient.get('/auth/sessions');
        return data;
    },
    revokeSession: async (sessionId: string) => {
        const { data } = await apiClient.delete(`/auth/sessions/${sessionId}`);
        return data;
    },
};
