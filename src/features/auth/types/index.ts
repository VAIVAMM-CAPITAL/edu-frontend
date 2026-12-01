export interface User {
    id: string;
    /** Account ID shown to people, e.g. PHNTM-001 (the internal id stays hidden). */
    publicId?: string;
    /** Current (highest) membership plan, where the API includes it (admin user lists). */
    plan?: { planId: string; name: string; tier: number; since: string; upgrades: number } | null;
    email: string;
    role: 'LEARNER' | 'INSTRUCTOR' | 'CORPORATE_ADMIN' | 'PLATFORM_ADMIN' | 'CONTENT_ADMIN';
    country?: string | null;
    state?: string | null;
    phone?: string | null;
    address?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    emailVerified: boolean;
    companyId?: string | null;
    createdAt?: string;
    updatedAt?: string;
}
/** Tokens are set as HTTP-only cookies; the body carries only the profile. */
export interface LoginResponse {
    sessionId?: string;
    idleExpiresAt?: string;
    idleTimeoutMs?: number;
    user: User;
    accessExpiresAt: string;
    sessionExpiresAt: string;
}
export interface RegisterResponse {
    verificationRequired?: boolean;
    message: string;
    email: string;
}
export interface RegisterDto {
    verificationProof?: string;
    state?: string;
    phone: string;
    address: string;
    country: string;
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
}
export interface LoginDto {
    email: string;
    password: string;
}
export interface ForgotPasswordDto {
    email: string;
}
export interface ResetPasswordDto {
    token: string;
    newPassword: string;
}
