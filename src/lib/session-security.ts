/** No tokens live here. These are display/idle coordinates shared by tabs; the API authorizes every request. */
/** Idle window used until the server says otherwise (it sends idleTimeoutMs, from SESSION_IDLE_MINUTES). */
export const IDLE_MS = 300_000;
let idleMs = IDLE_MS;
/** Adopt the server's idle window from any session payload. */
export function adoptIdleWindow(ms: unknown) {
    if (typeof ms === 'number' && Number.isFinite(ms) && ms >= 60_000) idleMs = ms;
}
export const SESSION_STORAGE_KEY = 'pk-session-security:v1';
const CHANNEL = 'pk-session-security:v1';
export type SecurityState = {
    userId: string | null; email: string; sessionId: string | null; expiresAt: number;
    status: 'active' | 'locked' | 'revoked' | 'signed_out'; serverLocked: boolean; message?: string; verified: boolean; redirectReason?: string;
};
const initial: SecurityState = { userId: null, email: '', sessionId: null, expiresAt: 0, status: 'active', serverLocked: false, verified: false };
let state = initial;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();
const waiters = new Set<{ resolve: () => void; reject: (error: Error) => void }>();
let locking: Promise<void> | null = null;
let heartbeat: Promise<void> | null = null;
let bootstrapping: Promise<any> | null = null;
const frames = new Map<string, { at: number; seconds: number }>();

export const securitySnapshot = () => state;
export const serverSecuritySnapshot = () => initial;
export const subscribeSecurity = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
function saved(): SecurityState | null {
    try { return JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null'); } catch { return null; }
}
function settle(ok: boolean) {
    for (const waiter of waiters) ok ? waiter.resolve() : waiter.reject(new Error('Session ended; the request was not replayed.'));
    waiters.clear();
}
function publish(next: SecurityState, kind?: string) {
    state = next;
    if (kind && typeof window !== 'undefined') {
        try { localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next)); } catch { /* BroadcastChannel still works. */ }
        channel?.postMessage({ kind, state: next });
    }
    listeners.forEach(listener => listener());
    if (next.status === 'revoked' || next.status === 'signed_out') settle(false);
}
async function raw(path: string, body?: unknown) {
    return fetch(`/api/auth/${path}`, { signal: AbortSignal.timeout(15000), method: body === undefined ? 'GET' : 'POST', credentials: 'include', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
export function sessionRevoked(message = 'Your account was signed in on another device or this session was revoked.', broadcast = true, redirectReason = 'session_revoked') {
    if (state.status === 'revoked') return;
    frames.clear();
    publish({ ...state, status: 'revoked', message, serverLocked: true, verified: false, redirectReason }, broadcast ? 'REVOKED' : undefined);
}
export async function sessionFailure(response: Response) {
    if (response.status !== 401) return false;
    const body = await response.clone().json().catch(() => ({}));
    if (body.code === 'SESSION_EXPIRED') { void lockSession(); return true; }
    sessionRevoked(body.message);
    return true;
}
async function exclusive<T>(name: string, action: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(name, action);
    return action();
}
async function ensureServerLock() {
    if (locking) return locking;
    locking = exclusive('pk-session-lock', async () => {
        const shared = saved();
        if (shared?.sessionId === state.sessionId && shared.status === 'locked' && shared.serverLocked) { publish({ ...shared, verified: state.verified }); return; }
        if (state.status !== 'locked' || state.serverLocked) return;
        const sessionId = state.sessionId;
        try {
            const response = await raw('lock', { sessionId: sessionId ?? undefined });
            if (state.status !== 'locked' || state.sessionId !== sessionId) return;
            if (await sessionFailure(response)) return;
            if (!response.ok) return;
            const data = await response.json();
            if (data.sessionChanged) { await verifySharedUnlock(); return; }
            publish({ ...state, serverLocked: true }, 'LOCK');
        } catch { /* Stay locked offline; retry on focus or before submitting the password. */ }
    }).finally(() => { locking = null; });
    return locking;
}
export function lockSession() {
    if (!state.userId || state.status === 'revoked' || state.status === 'signed_out') return Promise.resolve();
    frames.clear();
    if (state.status !== 'locked') publish({ ...state, status: 'locked', serverLocked: false }, 'LOCK');
    return ensureServerLock();
}
export function waitForSessionUnlock(): Promise<void> {
    if (state.status === 'revoked' || state.status === 'signed_out') return Promise.reject(new Error('Session ended.'));
    const waiting = new Promise<void>((resolve, reject) => waiters.add({ resolve, reject }));
    void lockSession();
    return waiting;
}
export function startSecuritySession(userId: string, email: string, sessionId?: string | null, idleExpiresAt?: string, broadcast = false) {
    const stored = saved();
    if (!broadcast && stored?.userId === userId && stored.sessionId === sessionId && (stored.status === 'active' || stored.status === 'locked')) { publish({ ...stored, verified: true }); return; }
    publish({ userId, email, sessionId: sessionId ?? null, expiresAt: idleExpiresAt && Number.isFinite(Date.parse(idleExpiresAt)) ? Date.parse(idleExpiresAt) : Date.now() + idleMs, status: 'active', serverLocked: false, verified: true }, broadcast ? 'UNLOCK' : sessionId ? 'ACTIVITY' : undefined);
    if (broadcast) settle(true);
}
async function verifySharedUnlock() {
    try {
        const response = await raw('me');
        if (await sessionFailure(response) || !response.ok) return;
        const user = await response.json();
        adoptIdleWindow(user.idleTimeoutMs);
        if (securitySnapshot().status === 'revoked' || securitySnapshot().status === 'signed_out') return;
        if (state.userId && user.id !== state.userId) { sessionRevoked('Another account signed in in this browser. Please reopen your account.', false, 'account_changed'); return; }
        if (state.status === 'locked' && state.sessionId === user.sessionId) return;
        publish({ userId: user.id, email: user.email, sessionId: user.sessionId, expiresAt: Number.isFinite(Date.parse(user.idleExpiresAt)) ? Date.parse(user.idleExpiresAt) : Date.now() + idleMs, status: 'active', serverLocked: false, verified: true });
        settle(true);
        window.dispatchEvent(new CustomEvent('pk-session-user', { detail: user }));
    } catch { /* Do not unlock without a successful server check. */ }
}
function receive(next: SecurityState) {
    if (!next?.userId || !next.status || !state.verified || state.status === 'revoked' || state.status === 'signed_out') return;
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    if (state.userId && state.userId !== next.userId) { sessionRevoked('A different account signed in in this browser.', false, 'account_changed'); return; }
    if (state.sessionId && next.sessionId !== state.sessionId && next.status !== 'active') return;
    if (state.status === 'locked' && next.status === 'active' && next.sessionId === state.sessionId) return;
    if (next.status === 'active' && (state.status === 'locked' || (state.sessionId && next.sessionId !== state.sessionId))) { void verifySharedUnlock(); return; }
    if (next.status === 'active' && state.status !== 'active') return;
    if (next.status === 'active' && next.expiresAt < state.expiresAt) return;
    publish({ ...next, verified: state.verified });
    if (next.status === 'locked' && !next.serverLocked) void ensureServerLock();
}
export function syncSecurityFromStorage() { const shared = saved(); if (shared) receive(shared); }
export function connectSecurityTabs() {
    if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(CHANNEL);
        channel.onmessage = event => receive(event.data?.state);
    }
    const onStorage = (event: StorageEvent) => {
        if (event.key !== SESSION_STORAGE_KEY || !event.newValue) return;
        try { receive(JSON.parse(event.newValue)); } catch { /* Ignore unrelated storage. */ }
    };
    window.addEventListener('storage', onStorage);
    return () => { channel?.close(); channel = null; window.removeEventListener('storage', onStorage); };
}
export function recordSessionActivity() {
    if (!state.userId || state.status !== 'active') return false;
    if (Date.now() >= state.expiresAt) { void lockSession(); return false; }
    publish({ ...state, expiresAt: Date.now() + idleMs }, 'ACTIVITY');
    return true;
}
export async function sendSessionHeartbeat() {
    if (state.status !== 'active' || !state.userId || heartbeat) return heartbeat;
    if (Date.now() >= state.expiresAt) { await lockSession(); return; }
    const sessionId = state.sessionId;
    heartbeat = (async () => {
        try {
            let response = await raw('heartbeat', {});
            if (response.status === 401) {
                const error = await response.clone().json().catch(() => ({}));
                if (!error.code) { const refresh = await raw('refresh', {}); if (refresh.ok) response = await raw('heartbeat', {}); else response = refresh; }
            }
            if (state.sessionId !== sessionId || state.status !== 'active') return;
            if (await sessionFailure(response) || !response.ok) return;
            const data = await response.json();
            adoptIdleWindow(data.idleTimeoutMs);
            if (sessionId && data.sessionId !== sessionId) { sessionRevoked(); return; }
            publish({ ...state, sessionId: data.sessionId, expiresAt: Math.max(state.expiresAt, Number.isFinite(Date.parse(data.idleExpiresAt)) ? Date.parse(data.idleExpiresAt) : state.expiresAt) }, 'ACTIVITY');
        } catch { /* The absolute deadline still expires offline. */ }
    })().finally(() => { heartbeat = null; });
    return heartbeat;
}
export function reportVideoFrame(id: string, seconds: number) {
    const previous = frames.get(id);
    if (previous?.seconds === seconds) return;
    frames.set(id, { at: Date.now(), seconds });
    recordSessionActivity();
}
export function stopSessionVideo(id: string) {
    if (!frames.delete(id)) return;
    if (recordSessionActivity()) void sendSessionHeartbeat();
}
export const hasActiveSessionVideo = () => [...frames.values()].some(frame => Date.now() - frame.at < 3000);

export async function unlockSession(password: string) {
    return exclusive('pk-session-reauthenticate', async () => {
        const shared = saved();
        if (state.status === 'active' || (shared?.status === 'active' && shared.sessionId !== state.sessionId)) { await verifySharedUnlock(); return null; }
        await ensureServerLock();
        if (!state.serverLocked) throw new Error('Connection unavailable. Reconnect to unlock your session.');
        const response = await raw('reauthenticate', { password });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (data.code === 'SESSION_REVOKED') sessionRevoked(data.message);
            throw new Error(data.attemptsRemaining === undefined ? data.message ?? 'Could not unlock your session.' : `${data.message} ${data.attemptsRemaining} attempts remaining.`);
        }
        adoptIdleWindow(data.idleTimeoutMs);
        startSecuritySession(data.user.id, data.user.email, data.sessionId, data.idleExpiresAt, true);
        return data.user;
    });
}
/** One identity check for the whole app. Persisted profiles never authorize a page. */
export function bootstrapSecurity(_userId?: string, _email?: string): Promise<any> {
    if (state.status === 'revoked' || state.status === 'signed_out') return Promise.resolve(null);
    if (bootstrapping) return bootstrapping;
    bootstrapping = checkSession().finally(() => { bootstrapping = null; });
    return bootstrapping;
}
async function checkSession() {
    try {
        let response = await raw('me');
        if (response.status === 401 && !(await response.clone().json().catch(() => ({}))).code) {
            const refreshed = await raw('refresh', {});
            if (refreshed.ok) response = await raw('me'); else response = refreshed;
        }
        // A late response may not resurrect a session that has already ended.
        if (securitySnapshot().status === 'revoked' || securitySnapshot().status === 'signed_out') return null;
        if (response.ok) {
            const user = await response.json();
            adoptIdleWindow(user.idleTimeoutMs);
            if (state.verified && state.userId && user.id !== state.userId) {
                sessionRevoked('A different account signed in in this browser.', false, 'account_changed'); return null;
            }
            if (state.status === 'locked' && state.sessionId === user.sessionId) { await ensureServerLock(); return null; }
            startSecuritySession(user.id, user.email, user.sessionId, user.idleExpiresAt, !!state.sessionId && state.sessionId !== user.sessionId);
            return user;
        }
        const error = await response.clone().json().catch(() => ({}));
        if (error.code === 'SESSION_REVOKED') { sessionRevoked(error.message); return null; }
        // An idle-locked session opens the password unlock, also after a reload or in a
        // new tab: lock-status only answers this browser's own HTTP-only lock proof, so
        // another browser, missing cookies or stale localStorage still go to sign-in.
        if (error.code === 'SESSION_EXPIRED') {
            const proof = await raw('lock-status');
            if (proof.ok) {
                const locked = await proof.json();
                adoptIdleWindow(locked.idleTimeoutMs);
                if (state.userId && locked.userId !== state.userId) { sessionRevoked('Account changed.', false, 'account_changed'); return null; }
                publish({ userId: locked.userId, email: locked.email, sessionId: locked.sessionId, expiresAt: Date.parse(locked.idleExpiresAt), status: 'locked', serverLocked: locked.locked, verified: true }, 'LOCK');
                void lockSession(); return null;
            }
        }
        sessionRevoked('Your session has ended. Please sign in again.');
    } catch {
        // Fail closed on entry; no dashboard queries are mounted while offline.
        if (!state.verified) sessionRevoked('Could not verify your session. Please sign in again.');
        else if (Date.now() >= state.expiresAt) void lockSession();
    }
    return null;
}
export function endSecuritySession(path = "/login") {
    frames.clear();
    publish({ ...state, status: 'signed_out', message: path }, 'LOGOUT');
}
export async function leaveSecuritySession(path = '/login') {
    await raw('logout', {}).catch(() => {});
    endSecuritySession(path);
    window.location.assign(path);
}
