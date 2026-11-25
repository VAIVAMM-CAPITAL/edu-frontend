"use client";
import { safeReturnPath, rememberAuthReturn, authReturnHref } from "@/lib/auth-return";
import { AuthSplitLayout } from "@/components/layout/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useLogin } from "@/features/auth/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/lib/store/auth-store";
import { Suspense, useEffect } from "react";
import { toast } from "sonner";
import { GoogleSignInButton, googleSignInError } from "@/components/auth/google-sign-in-button";
import { GoogleOneTap } from "@/components/auth/google-one-tap";
import { apiClient } from "@/lib/api/client";

const loginSchema = z.object({
    email: z.string().email("Invalid email address").transform((e) => e.toLowerCase().trim()),
    password: z.string().min(1, "Password is required"),
});
type LoginFormData = z.infer<typeof loginSchema>;
export default function LoginPage() {
    return (
        <Suspense fallback={null}>
            <LoginPageInner />
        </Suspense>
    );
}
function LoginPageInner() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const redirectTarget = safeReturnPath(searchParams.get("redirect"));
    useEffect(() => { rememberAuthReturn(redirectTarget); }, [redirectTarget]);
    const { user, clearSession } = useAuthStore();
    const login = useLogin();
    const { register, handleSubmit, formState: { errors }, } = useForm<LoginFormData>({
        resolver: zodResolver(loginSchema),
    });
    // A saved profile is not proof of a session: confirm with the server first.
    useEffect(() => {
        if (!user) return;
        let active = true;
        apiClient.get("/auth/me")
            .then(() => active && router.push(redirectTarget ?? "/dashboard"))
            .catch(() => active && clearSession());
        return () => {
            active = false;
        };
    }, [user, router, redirectTarget, clearSession]);
    useEffect(() => {
        const message = googleSignInError(searchParams.get("error"));
        if (message) toast.error(message);
        if (searchParams.get("reason") === "session_expired") toast.info("Your session ended. Please sign in again.");
    }, [searchParams]);
    function handleFormSubmit(data: LoginFormData) {
        login.mutateAsync(data).catch((error: unknown) => {
            const errorMessage = error instanceof Error
                ? error.message
                : "Login failed. Please check your credentials.";
            toast.error(errorMessage);
        });
    }
    return (<AuthSplitLayout title="Phantom King" subtitle="Sign in to continue your learning journey.">
      <div className="space-y-5 sm:space-y-6">
        <header className="space-y-1.5 sm:space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Welcome Back
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Enter your credentials to access your courses and progress.
          </p>
        </header>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 sm:space-y-5" aria-label="Login form">
          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="email" className="text-foreground font-medium text-sm">
              Email Address
            </Label>
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" className="h-11 sm:h-12 bg-background text-foreground border-border focus:ring-primary/20 focus:border-primary" {...register("email")} disabled={login.isPending} aria-describedby={errors.email ? "email-error" : undefined}/>
            {errors.email && (<p id="email-error" className="text-xs text-destructive" role="alert">
                {errors.email.message}
              </p>)}
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="password" className="text-foreground font-medium text-sm">
              Password
            </Label>
            <PasswordInput id="password" autoComplete="current-password" placeholder="••••••••" className="h-11 sm:h-12 bg-background text-foreground border-border focus:ring-primary/20 focus:border-primary" {...register("password")} disabled={login.isPending} aria-describedby={errors.password ? "password-error" : undefined}/>
            {errors.password && (<p id="password-error" className="text-xs text-destructive" role="alert">
                {errors.password.message}
              </p>)}
          </div>

          <div className="flex items-center justify-end">
            <Link href="/forgot-password" tabIndex={-1} className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-11 sm:h-12" disabled={login.isPending}>
            {login.isPending ? "Signing in..." : "Sign In"}
          </Button>

          <GoogleSignInButton redirect={redirectTarget}/>
          <GoogleOneTap redirect={redirectTarget}/>

          <div className="text-center text-sm pt-2 sm:pt-4">
            <span className="text-muted-foreground">
              Don&apos;t have an account?{" "}
            </span>
            <Link href={authReturnHref("/signup", redirectTarget)} className="text-primary hover:underline font-semibold">
              Create account
            </Link>
          </div>
        </form>
      </div>
    </AuthSplitLayout>);
}
