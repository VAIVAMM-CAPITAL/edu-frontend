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
import { useSearchParams } from "next/navigation";
import { useAuthStore } from "@/lib/store/auth-store";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { GoogleSignInButton, googleSignInError } from "@/components/auth/google-sign-in-button";
import { GoogleOneTap } from "@/components/auth/google-one-tap";
import { SignedInGate } from "@/components/auth/signed-in-gate";
import { AuthRequestError, authApi } from "@/features/auth/api/auth.api";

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
    const searchParams = useSearchParams();
    const redirectTarget = safeReturnPath(searchParams.get("redirect"));
    useEffect(() => { rememberAuthReturn(redirectTarget); }, [redirectTarget]);
    const login = useLogin();
    const { register, handleSubmit, formState: { errors }, } = useForm<LoginFormData>({
        resolver: zodResolver(loginSchema),
    });
    // Whether someone is still signed in is decided by the server (SignedInGate),
    // never by a persisted profile or a leftover cookie.
    useEffect(() => {
        const message = googleSignInError(searchParams.get("error"));
        if (message) toast.error(message);
        if (searchParams.get("reason") === "session_expired") toast.info("Your session ended. Please sign in again.");
    }, [searchParams]);
    // Correct password, email not verified yet: offer a new verification link.
    const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
    const [resending, setResending] = useState(false);
    function handleFormSubmit(data: LoginFormData) {
        setUnverifiedEmail(null);
        login.mutateAsync(data).catch((error: unknown) => {
            if (error instanceof AuthRequestError && error.code === "EMAIL_NOT_VERIFIED") setUnverifiedEmail(data.email);
            const errorMessage = error instanceof Error
                ? error.message
                : "Login failed. Please check your credentials.";
            toast.error(errorMessage);
        });
    }
    async function resendVerification() {
        if (!unverifiedEmail || resending) return;
        setResending(true);
        try {
            const result = await authApi.resendVerification(unverifiedEmail);
            toast.success(result.message);
            // Development only: no email is delivered yet, so open the verification link in a new tab.
            if (result.devVerifyUrl) window.open(result.devVerifyUrl, "_blank", "noopener,noreferrer");
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Could not send a new verification link. Please try again.");
        } finally {
            setResending(false);
        }
    }
    return (<AuthSplitLayout title="Phantom King" subtitle="Sign in to continue your learning journey.">
      <SignedInGate action="sign in">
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
            {!!login.error && <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">{login.error instanceof Error ? login.error.message : "Unable to sign in. Please try again."}</p>}
          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="email" className="text-foreground font-medium text-sm">
              Email Address
            </Label>
            <Input id="email" type="email" autoFocus autoComplete="email" placeholder="you@example.com" className="h-11 sm:h-12 bg-background text-foreground border-border focus:ring-primary/20 focus:border-primary" {...register("email")} disabled={login.isPending} aria-describedby={errors.email ? "email-error" : undefined}/>
            {errors.email && (<p id="email-error" className="text-xs text-destructive" role="alert">
                {errors.email.message}
              </p>)}
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            <Label htmlFor="password" className="text-foreground font-medium text-sm">
              Password
            </Label>
            <PasswordInput id="password" autoComplete="current-password" placeholder="Enter your password" className="h-11 sm:h-12 bg-background text-foreground border-border focus:ring-primary/20 focus:border-primary" {...register("password")} disabled={login.isPending} aria-describedby={errors.password ? "password-error" : undefined}/>
            {errors.password && (<p id="password-error" className="text-xs text-destructive" role="alert">
                {errors.password.message}
              </p>)}
          </div>

          <div className="flex items-center justify-end">
            <Link href="/forgot-password" tabIndex={-1} className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors">
              Forgot password?
            </Link>
          </div>

          {unverifiedEmail && (<div role="status" data-testid="email-not-verified" className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-sm text-foreground">
              <p>Please verify your email address first. We sent a link to <span className="font-medium">{unverifiedEmail}</span> when you signed up.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void resendVerification()} disabled={resending}>
                {resending ? "Sending…" : "Resend verification email"}
              </Button>
            </div>)}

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
      </SignedInGate>
    </AuthSplitLayout>);
}
