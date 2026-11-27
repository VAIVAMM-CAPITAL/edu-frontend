"use client";
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isSignedInArea } from '@/lib/api/client';
import { useAuthStore } from '@/lib/store/auth-store';
import { bootstrapSecurity, connectSecurityTabs, hasActiveSessionVideo, lockSession, recordSessionActivity, reportVideoFrame, securitySnapshot, sendSessionHeartbeat, stopSessionVideo, syncSecurityFromStorage } from '@/lib/session-security';
import type { User } from '@/features/auth/types';

/** Wall-clock deadlines survive background throttling, sleep, route changes and tab changes. */
export function SessionKeepAlive() {
    const pathname = usePathname() ?? '';
    const hydrated = useAuthStore(s => s.isHydrated);
    const user = useAuthStore(s => s.user);
    const userId = user?.id;
    const privatePage = isSignedInArea(pathname);
    const authPage = /^\/(login|signup|forgot-password|reset-password|verify-email)/.test(pathname);
    useEffect(() => connectSecurityTabs(), []);
    useEffect(() => {
        if (!hydrated || authPage || (!userId && !privatePage)) return;
        let done = false;
        void bootstrapSecurity(userId, user?.email).then(profile => {
            if (!done && profile && securitySnapshot().status === 'active' && securitySnapshot().userId === profile.id) useAuthStore.getState().setUser(profile);
        });
        return () => { done = true; };
    }, [hydrated, userId, privatePage, authPage]);
    useEffect(() => {
        const update = (event: Event) => useAuthStore.getState().setUser((event as CustomEvent<User>).detail);
        window.addEventListener('pk-session-user', update);
        return () => window.removeEventListener('pk-session-user', update);
    }, []);
    useEffect(() => {
        if (!hydrated || (!userId && !privatePage) || authPage) return;
        let lastInteraction = 0, lastHeartbeat = 0, lastCheck = Date.now(), wasPlaying = false;
        let trailing: ReturnType<typeof setTimeout> | undefined;
        let focusCheck: ReturnType<typeof setTimeout> | undefined;
        const touchServer = () => { lastHeartbeat = Date.now(); void sendSessionHeartbeat(); };
        const activity = (event: Event) => {
            if (!event.isTrusted) return;
            const now = Date.now();
            if (now - lastInteraction < 250) return;
            lastInteraction = now;
            if (!recordSessionActivity()) return;
            if (now - lastHeartbeat >= 15000) touchServer();
            clearTimeout(trailing);
            trailing = setTimeout(touchServer, 1000); // Flush the last interaction after a burst.
        };
        const timeUpdate = (event: Event) => {
            const video = event.target as HTMLVideoElement;
            if (!video.matches?.('video[data-session-protected]')) return;
            if (!video.paused && !video.ended && video.readyState >= 3) reportVideoFrame(video.dataset.sessionProtected!, video.currentTime);
        };
        const stopped = (event: Event) => {
            const video = event.target as HTMLVideoElement;
            if (video.matches?.('video[data-session-protected]')) stopSessionVideo(video.dataset.sessionProtected!);
        };
        const tick = () => {
            syncSecurityFromStorage();
            const current = securitySnapshot();
            if (!current.verified || current.status !== 'active' || !current.userId) return;
            // Check expiry before handling focus/activity, so waking an old tab cannot silently unlock it.
            if (Date.now() >= current.expiresAt) { void lockSession(); return; }
            const playing = hasActiveSessionVideo();
            if (playing && (!wasPlaying || Date.now() - lastHeartbeat >= 60000)) touchServer();
            if (!playing && wasPlaying) { recordSessionActivity(); touchServer(); }
            wasPlaying = playing;
            if (Date.now() - lastCheck >= 60000) {
                lastCheck = Date.now();
                void bootstrapSecurity(current.userId, current.email); // Validation only: never extends lastActiveAt.
            }
        };
        const visible = () => {
            if (document.visibilityState === 'visible') {
                tick();
                const current = securitySnapshot();
                if (current.status === 'locked') void lockSession();
                else if (current.status === 'active') {
                    // Coalesce paired focus/visibility events, but never drop a security check.
                    clearTimeout(focusCheck);
                    focusCheck = setTimeout(() => {
                        lastCheck = Date.now();
                        void bootstrapSecurity(current.userId ?? undefined, current.email);
                    }, 100);
                }
            }
        };
        const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
        events.forEach(name => document.addEventListener(name, activity, { capture: true, passive: true }));
        document.addEventListener('timeupdate', timeUpdate, true);
        const stopEvents = ['pause', 'ended', 'waiting', 'stalled', 'emptied'];
        stopEvents.forEach(name => document.addEventListener(name, stopped, true));
        document.addEventListener('visibilitychange', visible);
        window.addEventListener('focus', visible);
        const timer = setInterval(tick, 1000);
        tick();
        return () => {
            clearInterval(timer); clearTimeout(trailing); clearTimeout(focusCheck);
            events.forEach(name => document.removeEventListener(name, activity, true));
            document.removeEventListener('timeupdate', timeUpdate, true);
            stopEvents.forEach(name => document.removeEventListener(name, stopped, true));
            document.removeEventListener('visibilitychange', visible); window.removeEventListener('focus', visible);
        };
    }, [hydrated, userId, privatePage, authPage]);
    return null;
}
