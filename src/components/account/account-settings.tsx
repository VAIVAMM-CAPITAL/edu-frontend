"use client";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Laptop, Lock, LogOut, RefreshCw, Smartphone, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { FormField } from "@/components/ui/form-field";
import { PasswordInput } from "@/components/ui/password-input";
import { LearningPageHeader, LearningSurface, Panel, SectionHeading } from "@/components/learning/learning-surface";
import { PasswordChecklist } from "@/components/account/password-checklist";
import { accountApi, apiErrorMessage, type AccountSession } from "@/features/account/account.api";
import { newPasswordSchema } from "@/features/account/password-rules";
import { useAuthStore } from "@/lib/store/auth-store";
import { INDIAN_STATES, isIndianState } from "@/lib/indian-states";
import { MARKETS } from "@/lib/market";
import { NOTIFICATION_SOUND_EVENT, notificationSoundsEnabled, playUnlockSound, setNotificationSoundsEnabled } from "@/lib/notification-sound";

const NAME = /^[\p{L}][\p{L}\p{M} .'-]*$/u;
const profileSchema = z.object({
    state: z.string(),
    address: z.string().trim().min(5, "Enter your full billing address").max(300, "Keep the address under 300 characters"),
    firstName: z.string().trim().min(1, "First name is required").max(50, "Keep it under 50 characters").regex(NAME, "Use letters, spaces, apostrophes, hyphens or dots"),
    lastName: z.string().trim().max(50, "Keep it under 50 characters").refine((v) => v === "" || NAME.test(v), "Use letters, spaces, apostrophes, hyphens or dots"),
});
type ProfileForm = z.infer<typeof profileSchema>;

const passwordSchema = z
    .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: newPasswordSchema,
    confirmPassword: z.string(),
})
    .refine((d) => d.newPassword === d.confirmPassword, { message: "Passwords don't match", path: ["confirmPassword"] })
    .refine((d) => d.newPassword !== d.currentPassword, { message: "Choose a password different from your current one", path: ["newPassword"] });
type PasswordForm = z.infer<typeof passwordSchema>;

const ACCOUNT_KEY = ["account", "me"] as const;
const SESSIONS_KEY = ["account", "sessions"] as const;

const ROLE_LABEL: Record<string, string> = {
    LEARNER: "Learner",
    INSTRUCTOR: "Instructor",
    CORPORATE_ADMIN: "Corporate admin",
    PLATFORM_ADMIN: "Platform admin",
    CONTENT_ADMIN: "Content admin",
};

function countryName(code?: string | null) {
    if (!code) return "Not set";
    const market = MARKETS.find((m) => m.country === code);
    return market ? `${market.flag} ${market.name}` : code;
}

function describeDevice(userAgent: string | null) {
    const ua = userAgent ?? "";
    const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
    const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Unknown device";
    return { label: `${browser} on ${os}`, mobile: /iPhone|Android|Mobile/.test(ua) };
}

function formatWhen(iso: string) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

/** Account settings for every role: name, password and signed-in devices. All data comes from the API. */
export function AccountSettings() {
    const account = useQuery({ queryKey: ACCOUNT_KEY, queryFn: accountApi.me });

    return (<LearningSurface>
      <LearningPageHeader eyebrow="Account" title="Settings" description="Manage your profile, billing address, password and signed-in devices."/>
      {account.isLoading ? (<div className="space-y-4">
          <Skeleton className="h-56 w-full rounded-lg"/>
          <Skeleton className="h-72 w-full rounded-lg"/>
        </div>) : account.isError || !account.data ? (<Panel className="p-6 text-center">
          <p className="font-medium">Your account details could not be loaded.</p>
          <p className="mt-1 text-sm text-[var(--ls-ink-quiet)]">{apiErrorMessage(account.error, "Please check your connection and try again.")}</p>
          <Button variant="outline" className="mt-4 gap-2" onClick={() => account.refetch()}><RefreshCw className="h-4 w-4"/>Try again</Button>
        </Panel>) : (<div className="space-y-8">
          <ProfileSection account={account.data}/>
          <PasswordSection/>
          {account.data.role === "LEARNER" && <NotificationSoundSection/>}
          <SessionsSection/>
        </div>)}
    </LearningSurface>);
}

function ProfileSection({ account }: { account: NonNullable<Awaited<ReturnType<typeof accountApi.me>>> }) {
    const queryClient = useQueryClient();
    const setUser = useAuthStore((s) => s.setUser);
    const form = useForm<ProfileForm>({
        resolver: zodResolver(profileSchema.superRefine((data, ctx) => { if (account.country === "IN" && !isIndianState(data.state)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["state"], message: "Select your State / Union Territory" }); })),
        defaultValues: { firstName: account.firstName ?? "", lastName: account.lastName ?? "", state: account.state ?? "", address: account.address ?? "" },
    });
    useEffect(() => {
        form.reset({ firstName: account.firstName ?? "", lastName: account.lastName ?? "", state: account.state ?? "", address: account.address ?? "" });
    }, [account.firstName, account.lastName, account.state, account.address, form]);

    const save = useMutation({
        mutationFn: (values: ProfileForm) => accountApi.updateProfile({ ...values, state: account.country === "IN" ? values.state : undefined }),
        onSuccess: (updated) => {
            queryClient.setQueryData(ACCOUNT_KEY, updated);
            // Header initials and greetings update without a reload.
            const current = useAuthStore.getState().user;
            if (current) setUser({ ...current, firstName: updated.firstName, lastName: updated.lastName, state: updated.state, address: updated.address });
            form.reset({ firstName: updated.firstName ?? "", lastName: updated.lastName ?? "", state: updated.state ?? "", address: updated.address ?? "" });
            queryClient.invalidateQueries({ queryKey: ["invoice-document"] });
            queryClient.invalidateQueries({ queryKey: ["invoice-pdf"] });
            queryClient.invalidateQueries({ queryKey: ["plans"] });
            toast.success("Your profile and billing details have been updated.");
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Could not save your profile. Please try again.")),
    });

    const { errors, isDirty } = form.formState;
    return (<section aria-labelledby="profile-heading" className="space-y-3">
      <SectionHeading id="profile-heading" title="Profile" description="Your profile and billing address used on invoices."/>
      <Panel className="p-5">
        <form onSubmit={form.handleSubmit((values) => save.mutate(values))} className="space-y-4" noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="First name" error={errors.firstName?.message} required>
              <Input id="firstName" autoComplete="given-name" {...form.register("firstName")} disabled={save.isPending}/>
            </FormField>
            <FormField label="Last name" error={errors.lastName?.message}>
              <Input id="lastName" autoComplete="family-name" {...form.register("lastName")} disabled={save.isPending}/>
            </FormField>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {account.country === "IN" && <FormField label="State / Union Territory" error={errors.state?.message} required><select id="billing-state" autoComplete="address-level1" {...form.register("state")} disabled={save.isPending} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"><option value="" disabled>Select your State / Union Territory</option>{INDIAN_STATES.map(state => <option key={state} value={state}>{state}</option>)}</select></FormField>}
            <FormField label="Address" error={errors.address?.message} required className={account.country === "IN" ? undefined : "md:col-span-2"}><Input id="billing-address" autoComplete="street-address" {...form.register("address")} disabled={save.isPending} /></FormField>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <ReadOnly label="Email" value={account.email} hint="Used to sign in. Contact support to change it."/>
            <ReadOnly label="Country" value={countryName(account.country)} hint="Sets your prices; locked after signup."/>
            <ReadOnly label="Phone number" value={account.phone ?? "Not provided"} hint="Contact only; no SMS verification."/>
            <ReadOnly label="Account type" value={ROLE_LABEL[account.role] ?? account.role}/>
            <ReadOnly label="Account ID" value={account.publicId ?? "—"} hint="Quote this when you contact support about payments or certificates."/>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!isDirty || save.isPending}>{save.isPending ? "Saving…" : "Save profile"}</Button>
            {isDirty && !save.isPending && (<Button type="button" variant="ghost" onClick={() => form.reset()}>Cancel</Button>)}
          </div>
        </form>
      </Panel>
    </section>);
}

/** Turns the "next video unlocked" sound on or off for this browser, with a preview. */
function NotificationSoundSection() {
    const [enabled, setEnabled] = useState(true);
    useEffect(() => {
        const sync = () => setEnabled(notificationSoundsEnabled());
        sync();
        window.addEventListener(NOTIFICATION_SOUND_EVENT, sync);
        return () => window.removeEventListener(NOTIFICATION_SOUND_EVENT, sync);
    }, []);
    return (<section aria-labelledby="sounds-heading" className="space-y-3">
      <SectionHeading id="sounds-heading" title="Notification sounds" description="A short marimba sound plays when your next video, quiz or module unlocks."/>
      <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3">
          <Switch id="unlock-sound" checked={enabled} onCheckedChange={(on) => { setNotificationSoundsEnabled(on); setEnabled(on); if (on) playUnlockSound({ force: true }); }} aria-describedby="unlock-sound-help"/>
          <div>
            <Label htmlFor="unlock-sound" className="cursor-pointer">Play a sound when something unlocks</Label>
            <p id="unlock-sound-help" className="text-xs text-[var(--ls-ink-quiet)]">Saved on this device. {enabled ? "On" : "Off"}.</p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => playUnlockSound({ force: true })}>
          <Volume2 className="h-4 w-4" aria-hidden="true"/>Preview sound
        </Button>
      </Panel>
    </section>);
}

function ReadOnly({ label, value, hint }: { label: string; value: string; hint?: string }) {
    return (<div className="space-y-1.5">
      <Label className="text-[var(--ls-ink-quiet)]">{label}</Label>
      <p className="flex min-h-10 items-center gap-2 break-all rounded-md border border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] px-3 py-2 text-sm">
        <Lock className="h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true"/>{value}
      </p>
      {hint && <p className="text-xs text-[var(--ls-ink-quiet)]">{hint}</p>}
    </div>);
}

function PasswordSection() {
    const queryClient = useQueryClient();
    const form = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" } });
    const newPassword = form.watch("newPassword");
    const change = useMutation({
        mutationFn: (values: PasswordForm) => accountApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword }),
        onSuccess: (result) => {
            form.reset();
            queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
            toast.success(result.otherSessionsSignedOut > 0
                ? `Password changed. ${result.otherSessionsSignedOut} other device${result.otherSessionsSignedOut === 1 ? " was" : "s were"} signed out.`
                : "Password changed.");
        },
        onError: (error) => {
            const message = apiErrorMessage(error, "Could not change your password. Please try again.");
            // Show the server's reason next to the field it is about.
            if (/current password/i.test(message)) form.setError("currentPassword", { message });
            else form.setError("newPassword", { message });
        },
    });
    const { errors } = form.formState;
    return (<section aria-labelledby="password-heading" className="space-y-3">
      <SectionHeading id="password-heading" title="Password" description="Changing your password keeps this device signed in and signs out every other device."/>
      <Panel className="p-5">
        <form onSubmit={form.handleSubmit((values) => change.mutate(values))} className="space-y-4" noValidate>
          <FormField label="Current password" error={errors.currentPassword?.message} required>
            <PasswordInput id="currentPassword" autoComplete="current-password" {...form.register("currentPassword")} disabled={change.isPending}/>
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="New password" error={errors.newPassword?.message} required>
              <PasswordInput id="newPassword" autoComplete="new-password" {...form.register("newPassword")} disabled={change.isPending}/>
            </FormField>
            <FormField label="Confirm new password" error={errors.confirmPassword?.message} required>
              <PasswordInput id="confirmPassword" autoComplete="new-password" {...form.register("confirmPassword")} disabled={change.isPending}/>
            </FormField>
          </div>
          <PasswordChecklist value={newPassword ?? ""}/>
          <Button type="submit" disabled={change.isPending}>{change.isPending ? "Changing…" : "Change password"}</Button>
          <p className="text-xs text-[var(--ls-ink-quiet)]">Signed up with Google and never set a password? Sign out and use “Forgot password?” on the sign-in page to create one.</p>
        </form>
      </Panel>
    </section>);
}

function SessionsSection() {
    const queryClient = useQueryClient();
    const sessions = useQuery({ queryKey: SESSIONS_KEY, queryFn: accountApi.sessions });
    const [pending, setPending] = useState<string | null>(null);
    const revoke = useMutation({
        mutationFn: async (targets: AccountSession[]) => {
            for (const session of targets) await accountApi.revokeSession(session.sessionId);
            return targets.length;
        },
        onMutate: (targets) => setPending(targets.length === 1 ? targets[0].sessionId : "others"),
        onSuccess: (count) => {
            toast.success(count === 1 ? "That device has been signed out." : `${count} devices have been signed out.`);
            queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
        },
        onError: (error) => toast.error(apiErrorMessage(error, "Could not sign that device out.")),
        onSettled: () => setPending(null),
    });
    const others = (sessions.data ?? []).filter((s) => !s.current);
    return (<section aria-labelledby="sessions-heading" className="space-y-3">
      <SectionHeading id="sessions-heading" title="Signed-in devices" description="Sign out of any device you don't recognise." actions={others.length > 1 ? (<Button size="sm" variant="outline" disabled={revoke.isPending} onClick={() => revoke.mutate(others)} className="gap-2">
              <LogOut className="h-4 w-4"/>{pending === "others" ? "Signing out…" : "Sign out all other devices"}
            </Button>) : undefined}/>
      <Panel className="divide-y divide-[var(--ls-divider)]">
        {sessions.isLoading ? (<div className="space-y-3 p-5"><Skeleton className="h-10 w-full"/><Skeleton className="h-10 w-full"/></div>) : sessions.isError ? (<div className="flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
            <span>{apiErrorMessage(sessions.error, "Devices could not be loaded.")}</span>
            <Button size="sm" variant="outline" onClick={() => sessions.refetch()}>Try again</Button>
          </div>) : (sessions.data ?? []).length === 0 ? (<p className="p-5 text-sm text-[var(--ls-ink-quiet)]">No active sessions.</p>) : ((sessions.data ?? []).map((session) => {
            const device = describeDevice(session.userAgent);
            const Icon = device.mobile ? Smartphone : Laptop;
            return (<div key={session.sessionId} className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
                <Icon className="h-5 w-5 shrink-0 text-[var(--ls-ink-quiet)]" aria-hidden="true"/>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {device.label}
                    {session.current && <span className="rounded-full bg-[var(--ls-ok-tint)] px-2 py-0.5 text-xs text-[var(--ls-ok)]">This device</span>}
                    {session.provider === "google" && <span className="text-xs text-[var(--ls-ink-quiet)]">· Google</span>}
                  </p>
                  <p className="text-xs text-[var(--ls-ink-quiet)]">Last active {formatWhen(session.lastUsedAt)} · Signed in {formatWhen(session.createdAt)}</p>
                </div>
                {!session.current && (<Button size="sm" variant="ghost" disabled={revoke.isPending} onClick={() => revoke.mutate([session])}>
                    {pending === session.sessionId ? "Signing out…" : "Sign out"}
                  </Button>)}
              </div>);
        }))}
      </Panel>
    </section>);
}
