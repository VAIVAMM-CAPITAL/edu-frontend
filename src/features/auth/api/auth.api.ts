import { LoginDto, RegisterDto, LoginResponse, RegisterResponse, ForgotPasswordDto, ResetPasswordDto } from '../types';
import { parseJsonResponse, parseErrorResponse } from '@/lib/types/api';

function getAuthBaseUrl(): string {
    if (typeof window !== 'undefined') return '/api';
    return (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
}

/** A failed sign-in, with the server's reason code when it sent one (e.g. EMAIL_NOT_VERIFIED). */
export class AuthRequestError extends Error {
    /** Same shape as an HTTP client error, for callers that read error.response.status. */
    readonly response: { status: number };
    constructor(message: string, readonly status: number, readonly code?: string) {
        super(message);
        this.name = 'AuthRequestError';
        this.response = { status };
    }
}

export const authApi = {
    async login(dto: LoginDto): Promise<LoginResponse> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(dto),
        });
        if (!response.ok) {
            const error = await parseErrorResponse(response);
            throw new AuthRequestError(error.message || error.error || 'Login failed', response.status, error.code);
        }
        return parseJsonResponse<LoginResponse>(response);
    },
    async register(dto: RegisterDto): Promise<RegisterResponse> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(dto),
        });
        if (!response.ok) {
            const error = await parseErrorResponse(response);
            throw new Error(error.message || error.error || 'Registration failed');
        }
        return parseJsonResponse<RegisterResponse>(response);
    },
    /** Sends a new verification link. `devVerifyUrl` comes back only in development while emails are not delivered. */
    async resendVerification(email: string): Promise<{ message: string; devVerifyUrl?: string }> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/resend-verification`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
        });
        if (!response.ok) {
            const error = await parseErrorResponse(response);
            throw new Error(error.message || error.error || 'Could not send a new verification link');
        }
        return parseJsonResponse<{ message: string; devVerifyUrl?: string }>(response);
    },
    /** Reset links are delivered only through email. */
    async forgotPassword(dto: ForgotPasswordDto): Promise<{
        message: string;
    }> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dto),
        });
        if (!response.ok) {
            const error = await parseErrorResponse(response);
            throw new Error(error.message || error.error || 'Failed to send reset email');
        }
        return parseJsonResponse<{
            message: string;
        }>(response);
    },
    /** Whether an emailed reset link can still be used. */
    /** `secondsRemaining` is by the server's clock: reset links work for 15 minutes. */
    async checkResetToken(token: string): Promise<{ valid: boolean; secondsRemaining?: number }> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/reset-password/check`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
        });
        if (response.status === 400) return { valid: false };
        if (!response.ok) throw new Error('Could not check the reset link. Please try again.');
        return parseJsonResponse<{ valid: boolean; secondsRemaining?: number }>(response);
    },
    async resetPassword(dto: ResetPasswordDto): Promise<{
        message: string;
    }> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dto),
        });
        if (!response.ok) {
            const error = await parseErrorResponse(response);
            throw new Error(error.message || error.error || 'Password reset failed');
        }
        return parseJsonResponse<{
            message: string;
        }>(response);
    },
    async verifyEmail(token: string): Promise<{
        message: string;
    }> {
        const response = await fetch(`${getAuthBaseUrl()}/auth/verify-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
        });
        if (!response.ok) {
            const error = await parseErrorResponse(response);
            throw new Error(error.message || error.error || 'Email verification failed');
        }
        return parseJsonResponse<{
            message: string;
        }>(response);
    },
};
