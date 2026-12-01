"use client";
import { adoptIdleWindow, startSecuritySession } from "@/lib/session-security";
import { safeReturnPath, readAuthReturn, clearAuthReturn } from "@/lib/auth-return";
import { marketForCountry, writeMarketCookie } from "@/lib/market";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store/auth-store";
import { authApi } from "../api/auth.api";
import { LoginDto, RegisterDto, ForgotPasswordDto, ResetPasswordDto, } from "../types";
export function getDashboardRoute(role: string): string {
    const roleToPath = {
        LEARNER: "/learner/dashboard",
        PLATFORM_ADMIN: "/admin/dashboard",
        INSTRUCTOR: "/instructor/dashboard",
        CORPORATE_ADMIN: "/corporate/dashboard",
        CONTENT_ADMIN: "/admin/blogs",
    };
    return roleToPath[role] || "/learner/dashboard";
}
export function useLogin() {
    const { setUser } = useAuthStore();
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (dto: LoginDto) => authApi.login(dto),
        onMutate: () => ({ returnPath: safeReturnPath(new URLSearchParams(window.location.search).get("redirect")) ?? readAuthReturn() }),
        onSuccess: (data, _variables, context) => {
            // The session cookies were set by the server (HTTP-only); keep only the profile.
            adoptIdleWindow(data.idleTimeoutMs);
            startSecuritySession(data.user.id, data.user.email, data.sessionId, data.idleExpiresAt, true);
            setUser(data.user);
            if (data.user.country) writeMarketCookie(marketForCountry(data.user.country));
            queryClient.clear();
            const safeRedirect = context?.returnPath;
            clearAuthReturn();
            window.location.href = safeRedirect ?? getDashboardRoute(data.user.role);
        },
    });
}
export function useRegister(returnPath?: string | null) {
    const router = useRouter();
    return useMutation({
        mutationFn: (dto: RegisterDto) => authApi.register(dto),
        onSuccess: (data) => {
            const params = new URLSearchParams({ email: data.email });
            const destination = safeReturnPath(returnPath) ?? readAuthReturn();
            if (destination) params.set("redirect", destination);
            if (data.verificationRequired === false) {
                params.delete("email");
                params.set("registered", "1");
                router.push(`/login?${params.toString()}`);
            } else router.push(`/verify-email-pending?${params.toString()}`);
        },
    });
}
export function useForgotPassword() {
    return useMutation({
        mutationFn: (dto: ForgotPasswordDto) => authApi.forgotPassword(dto),
    });
}
/** The page shows its own success screen, then the user signs in with the new password. */
export function useResetPassword() {
    return useMutation({
        mutationFn: (dto: ResetPasswordDto) => authApi.resetPassword(dto),
    });
}
export function useLogout() {
    const logout = useAuthStore((state) => state.logout);
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => logout(),
        onSettled: () => {
            queryClient.clear();
            window.location.href = "/login";
        },
    });
}
export function useVerifyEmail() {
    return useMutation({
        mutationFn: (token: string) => authApi.verifyEmail(token),
    });
}
