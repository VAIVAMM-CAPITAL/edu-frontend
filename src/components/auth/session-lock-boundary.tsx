"use client";
import { usePathname } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { LockKeyhole } from 'lucide-react';
import { BrandLogo } from '@/components/brand/brand-logo';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';
import { useAuthStore } from '@/lib/store/auth-store';
import { leaveSecuritySession, securitySnapshot, serverSecuritySnapshot, subscribeSecurity, unlockSession } from '@/lib/session-security';

/** Keep mounted forms intact, but hide/inert all protected UI until the server grants a new session. */
export function SessionLockBoundary({ children }: { children: ReactNode }) {
    const security = useSyncExternalStore(subscribeSecurity, securitySnapshot, serverSecuritySnapshot);
    const user = useAuthStore(state => state.user);
    const queryClient = useQueryClient();
    const pathname = usePathname() ?? '';
    const authPage = /^\/(login|signup|forgot-password|reset-password|verify-email)(\/|$)/.test(pathname);
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const ended = security.status === 'revoked' || security.status === 'signed_out';
    const blocked = !authPage && (security.status === 'locked' || ended);
    useEffect(() => {
        if (!blocked) { setPassword(''); setError(''); return; }
        document.querySelectorAll('video').forEach(video => video.pause());
        window.dispatchEvent(new Event('pk-session-locked'));
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    }, [blocked]);
    useEffect(() => {
        if (!ended || authPage) return;
        // No interstitial and no auto-redirect back to a dashboard. Clear all
        // per-account caches before replacing the route with the login form.
        void queryClient.cancelQueries();
        queryClient.clear();
        useAuthStore.getState().clearSession();
        window.location.replace(security.status === 'signed_out' ? security.message || '/login' : `/login?reason=${security.redirectReason || 'session_revoked'}`);
    }, [ended, authPage, queryClient, security.status, security.redirectReason]);
    async function submit(event: FormEvent) {
        event.preventDefault(); if (busy || !password) return;
        setBusy(true); setError('');
        try {
            const profile = await unlockSession(password);
            if (profile) useAuthStore.getState().setUser({ ...useAuthStore.getState().user, ...profile });
            setPassword('');
        } catch (error) { setPassword(''); setError(error instanceof Error ? error.message : 'Could not unlock your session.'); }
        finally { setBusy(false); }
    }
    return <>
        <div data-session-content inert={blocked || undefined} aria-hidden={blocked || undefined} style={blocked ? { visibility: 'hidden' } : undefined}>{children}</div>
        <Dialog.Root open={blocked && !ended} onOpenChange={() => {}}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-[2147483646] bg-background/95 backdrop-blur-md" />
                <Dialog.Content role="alertdialog" onEscapeKeyDown={event => event.preventDefault()} onInteractOutside={event => event.preventDefault()} className="fixed left-1/2 top-1/2 z-[2147483647] w-[min(26rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-background p-6 text-foreground shadow-xl" data-testid="session-lock-modal">
                    <div className="mb-5 flex justify-center"><BrandLogo size="md" priority /></div>
                    <Dialog.Title className="text-xl font-semibold">Session timeout</Dialog.Title>
                    <Dialog.Description className="mt-2 text-sm text-muted-foreground">Your session timed out after inactivity. Enter your password to reauthenticate and continue where you left off.</Dialog.Description>
                    <form onSubmit={submit} className="mt-5 space-y-4">
                        <div className="space-y-1.5"><p id="session-email-label" className="text-sm font-medium">Email</p><div aria-labelledby="session-email-label" className="flex cursor-default items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-sm text-muted-foreground" data-testid="session-email"><span className="min-w-0 flex-1 break-all">{security.email || user?.email || ''}</span><LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" /></div></div>
                        <div className="space-y-1.5"><label htmlFor="session-password" className="text-sm font-medium">Password</label><PasswordInput id="session-password" value={password} onChange={event => setPassword(event.target.value)} maxLength={128} autoComplete="current-password" autoFocus disabled={busy} /></div>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                        <Button className="w-full" type="submit" disabled={busy || !password}>{busy ? 'Reauthenticating…' : 'Reauthenticate'}</Button>
                        <div className="flex justify-between gap-3 text-sm"><button type="button" className="underline underline-offset-4" onClick={() => void leaveSecuritySession()}>Sign out</button><button type="button" className="underline underline-offset-4" onClick={() => void leaveSecuritySession('/forgot-password')}>Forgot password?</button></div>
                    </form>
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    </>;
}
