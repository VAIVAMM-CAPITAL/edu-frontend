"use client";
import { BrandLogo } from "@/components/brand/brand-logo";
import { PageLoader } from "@/components/ui/page-loader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { useResetPassword } from "@/features/auth/hooks/use-auth";
import { authApi } from "@/features/auth/api/auth.api";
import { newPasswordSchema } from "@/features/account/password-rules";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSearchParams } from "next/navigation";
import { CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import Link from "next/link";
import { Suspense, useEffect, useState, useRef } from "react";

const resetPasswordSchema = z
    .object({
    newPassword: newPasswordSchema,
    confirmPassword: z.string(),
})
    .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
});
type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

function Shell({ children }: { children: React.ReactNode }) {
    return (<main id="main-content" className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md"><div className="flex justify-center px-6 pt-6"><BrandLogo size="md" priority /></div>{children}</Card>
    </main>);
}

function InvalidLink() {
    return (<Shell>
      <CardHeader className="space-y-1 text-center">
        <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
          <AlertCircle className="h-6 w-6 text-destructive"/>
        </div>
        <CardTitle className="text-2xl font-bold">Link expired</CardTitle>
        <CardDescription>
          This password reset link is invalid, has expired, or was already used. Request a new one; it works for 15 minutes.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link href="/forgot-password">
          <Button className="w-full">Request a new reset link</Button>
        </Link>
      </CardContent>
    </Shell>);
}

function ResetPasswordForm() {
    const searchParams = useSearchParams();
    const token = searchParams.get("token");
    const resetPassword = useResetPassword();
    // Checked against the server before showing the form.
    const link = useQuery({
        queryKey: ["reset-link", token],
        queryFn: () => authApi.checkResetToken(token!),
        enabled: !!token,
        retry: 1,
        staleTime: Infinity,
    });
    const { register, handleSubmit, watch, formState: { errors }, } = useForm<ResetPasswordFormData>({
        resolver: zodResolver(resetPasswordSchema),
        defaultValues: { newPassword: "", confirmPassword: "" },
    });
    // Counted from when the server answered, using the seconds it reported: a wrong
    // device clock cannot stretch or shorten the 15 minutes.
    const deadline = link.data?.valid && link.data.secondsRemaining !== undefined ? link.dataUpdatedAt + link.data.secondsRemaining * 1000 : null;
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (deadline === null) return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [deadline]);
    const secondsLeft = deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
    const newPassword = watch("newPassword");
    const confirmPassword = watch("confirmPassword");
    // A server error belongs to the previous attempt: clear it once the user edits.
    const { isError: hasServerError, reset: clearServerError } = resetPassword;
    const previousPasswords = useRef({ newPassword, confirmPassword });
    useEffect(() => {
        const edited = previousPasswords.current.newPassword !== newPassword || previousPasswords.current.confirmPassword !== confirmPassword;
        previousPasswords.current = { newPassword, confirmPassword };
        if (edited && hasServerError) clearServerError();
    }, [newPassword, confirmPassword, hasServerError, clearServerError]);

    if (!token) return <InvalidLink />;

    if (link.isLoading) {
        return (<Shell>
        <CardContent className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin"/> Checking your reset link…
        </CardContent>
      </Shell>);
    }
    if (link.isError) {
        return (<Shell>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Could not check your link</CardTitle>
          <CardDescription>Please check your connection and try again.</CardDescription>
        </CardHeader>
        <CardContent><Button className="w-full" onClick={() => link.refetch()}>Try again</Button></CardContent>
      </Shell>);
    }
    if (!link.data?.valid && !resetPassword.isSuccess) return <InvalidLink />;
    if (secondsLeft === 0 && !resetPassword.isSuccess && !resetPassword.isPending) return <InvalidLink />;

    if (resetPassword.isSuccess) {
        return (<Shell>
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
            <CheckCircle className="h-6 w-6 text-green-600 dark:text-green-400"/>
          </div>
          <CardTitle className="text-2xl font-bold">Password changed</CardTitle>
          <CardDescription>
            Sign in with your new password. For your security, every device that was signed in has been signed out.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href="/login">
            <Button className="w-full">Sign in</Button>
          </Link>
        </CardContent>
      </Shell>);
    }

    const serverError = resetPassword.error instanceof Error ? resetPassword.error.message : null;
    return (<Shell>
      <CardHeader className="space-y-1">
        <CardTitle className="text-3xl font-bold text-center">Reset password</CardTitle>
        <CardDescription className="text-center">
          Choose a new password. It can&apos;t be one of your last 3 passwords.
        </CardDescription>
        {secondsLeft !== null ? (<p className="text-center text-sm text-muted-foreground" role="timer" aria-live="off" data-testid="reset-link-countdown">
            This link expires in <span className="font-semibold tabular-nums text-foreground">{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}</span>
          </p>) : null}
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit((data) => resetPassword.mutate({ token, newPassword: data.newPassword }))} className="space-y-4" noValidate>
          {serverError && (<div role="alert" className="flex items-start gap-2 p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0"/>
              <span>{serverError}</span>
            </div>)}
          <div className="space-y-2">
            <Label htmlFor="newPassword">New password</Label>
            <PasswordInput id="newPassword" autoComplete="new-password" {...register("newPassword")} disabled={resetPassword.isPending} aria-invalid={!!errors.newPassword}/>
            {errors.newPassword && (<p className="text-xs text-destructive">{errors.newPassword.message}</p>)}
          </div>
          <PasswordChecklist value={newPassword ?? ""}/>
          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <PasswordInput id="confirmPassword" autoComplete="new-password" {...register("confirmPassword")} disabled={resetPassword.isPending} aria-invalid={!!errors.confirmPassword}/>
            {errors.confirmPassword && (<p className="text-xs text-destructive">{errors.confirmPassword.message}</p>)}
          </div>
          <Button type="submit" className="w-full" disabled={resetPassword.isPending}>
            {resetPassword.isPending ? "Saving…" : "Set new password"}
          </Button>
          <div className="text-center text-sm">
            <Link href="/login" className="text-primary hover:underline">
              Back to sign in
            </Link>
          </div>
        </form>
      </CardContent>
    </Shell>);
}

export default function ResetPasswordPage() {
    return (<Suspense fallback={<PageLoader variant="screen" label="Loading" />}>
      <ResetPasswordForm />
    </Suspense>);
}
