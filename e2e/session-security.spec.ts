import { expect, test, type BrowserContext } from '@playwright/test';
import { testToken } from './support/session';

const FIRST = '11111111-1111-4111-8111-111111111111';
const SECOND = '22222222-2222-4222-8222-222222222222';
const KEY = 'pk-session-security:v1';
const user = { id: 'strict-session-qa', firstName: 'QA', lastName: 'Learner', role: 'LEARNER', email: 'strict@example.com', country: 'GB', address: '12 Original Example Road', state: null, emailVerified: true };
async function mockServer(context: BrowserContext, baseURL: string, now = Date.now(), idleMs = 300000) {
    const state = { profileUser: { ...user }, sid: FIRST, now, idleMs, locked: false, revoked: false, failures: 0, reauth: 0, heartbeats: 0, locks: 0, failNextProfile: false, signedOut: false, profileGate: null as Promise<void> | null, writes: [] as Record<string, unknown>[] };
    const profile = () => ({ ...state.profileUser, sessionId: state.sid, idleExpiresAt: new Date(state.now + state.idleMs).toISOString(), idleTimeoutMs: state.idleMs });
    await context.addCookies([{ name: 'pk_at', value: testToken('LEARNER', user.id), url: baseURL }, { name: 'pk_lock', value: 'test-browser-proof', url: baseURL, httpOnly: true }]);
    await context.addInitScript(user => { if (!localStorage.getItem('auth-storage')) localStorage.setItem('auth-storage', JSON.stringify({ state: { user }, version: 0 })); }, user);
    await context.route('**/api/**', async route => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
        const expired = () => route.fulfill({ status: 401, json: { code: 'SESSION_EXPIRED', message: 'Session locked.' } });
        const revoked = () => route.fulfill({ status: 401, headers: { 'set-cookie': 'pk_at=; Path=/; Max-Age=0; HttpOnly' }, json: { code: 'SESSION_REVOKED', message: 'Your account was signed in on another device.' } });
        if (path.startsWith('/auth/') && state.revoked) return revoked();
        if (path === '/auth/login') {
            state.signedOut = false;
            state.sid = SECOND; state.locked = false; state.revoked = false;
            return route.fulfill({ json: { user: state.profileUser, sessionId: state.sid, idleExpiresAt: new Date(state.now + state.idleMs).toISOString(), idleTimeoutMs: state.idleMs } });
        }
        if (path === '/auth/reauthenticate') {
            state.reauth++;
            if (route.request().postDataJSON().password !== 'Correct-Pass1!') {
                state.failures++;
                if (state.failures >= 5) { state.revoked = true; return revoked(); }
                return route.fulfill({ status: 401, json: { code: 'SESSION_EXPIRED', message: 'Incorrect password.', attemptsRemaining: 5 - state.failures } });
            }
            state.sid = SECOND; state.locked = false;
            return route.fulfill({ json: { user, sessionId: state.sid, idleExpiresAt: new Date(state.now + state.idleMs).toISOString(), idleTimeoutMs: state.idleMs } });
        }
        if (path === '/auth/lock') { state.locks++; state.locked = true; return route.fulfill({ json: { locked: true, sessionId: state.sid } }); }
        if (path === '/auth/lock-status') return route.fulfill({ json: { userId: user.id, email: user.email, sessionId: state.sid, locked: state.locked, idleExpiresAt: new Date(state.now + state.idleMs).toISOString(), idleTimeoutMs: state.idleMs } });
        if ((path === '/auth/me' || path === '/auth/refresh') && state.signedOut) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
        if (path === '/auth/me' || path === '/auth/refresh') return state.locked ? expired() : route.fulfill({ json: profile() });
        if (path === '/auth/heartbeat') { state.heartbeats++; return state.locked ? expired() : route.fulfill({ json: { sessionId: state.sid, idleExpiresAt: new Date(state.now + state.idleMs).toISOString(), idleTimeoutMs: state.idleMs } }); }
        // Like the real API: logging out ends the session until the next sign-in.
        if (path === '/auth/logout') { state.signedOut = true; return route.fulfill({ json: { success: true } }); }
        if (path === '/auth/profile') {
            if (state.failNextProfile) { state.failNextProfile = false; if (state.profileGate) await state.profileGate; return expired(); }
            if (state.locked) return expired();
            const body = route.request().postDataJSON(); state.writes.push(body);
            return route.fulfill({ json: { ...profile(), ...body } });
        }
        if (path === '/plans') return route.fulfill({ json: { data: [], currentPlan: null } });
        if (path === '/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
        if (path === '/plans/community') return route.fulfill({ json: { eligible: false, level: null, url: null } });
        return route.fulfill({ json: [] });
    });
    return state;
}

test('401 queues a profile write, locks without losing edits, then replays it once after password unlock', async ({ page, context, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    await page.goto('/learner/settings');
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await page.getByRole('textbox', { name: 'Address', exact: true }).fill('34 Unsaved Example Road');
    server.failNextProfile = true;
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    const modal = page.getByRole('alertdialog');
    await expect(modal).toBeVisible();
    await expect(modal.getByRole('heading', { name: 'Session timeout' })).toBeVisible();
    await expect(modal.getByTestId('session-email')).toHaveText(user.email);
    await expect(modal.getByTestId('session-email').locator('input')).toHaveCount(0);
    await expect(modal.getByLabel('Password', { exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(modal).toBeVisible();
    await expect(page.locator('[data-session-content]')).toHaveAttribute('inert', '');
    expect(server.writes).toHaveLength(0);
    await modal.getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await modal.getByRole('button', { name: 'Reauthenticate' }).click();
    await expect(modal).toBeHidden();
    await expect.poll(() => server.writes.length).toBe(1);
    expect(server.writes[0].address).toBe('34 Unsaved Example Road');
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue('34 Unsaved Example Road');
});

test('the exact idle deadline locks every tab and a single re-authentication unlocks both', async ({ context, baseURL }) => {
    const epoch = new Date('2030-01-01T00:00:00Z');
    const server = await mockServer(context, baseURL!, epoch.getTime());
    const first = await context.newPage();
    await first.clock.install({ time: epoch });
    await first.goto('/learner/settings');
    await expect(first.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await expect.poll(() => first.evaluate(key => JSON.parse(localStorage.getItem(key) || '{}').sessionId, KEY)).toBe(FIRST);
    const second = await context.newPage();
    await second.goto('/learner/settings');
    await expect(second.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await first.clock.setSystemTime(new Date(epoch.getTime() + 299000));
    await first.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(first.getByRole('alertdialog')).toHaveCount(0);
    server.now = epoch.getTime() + 300001;
    await first.clock.setSystemTime(new Date(epoch.getTime() + 300001));
    await first.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(first.getByRole('alertdialog')).toBeVisible();
    await expect(second.getByRole('alertdialog')).toBeVisible();
    await second.getByRole('alertdialog').getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await second.getByRole('button', { name: 'Reauthenticate' }).click();
    await expect(second.getByRole('alertdialog')).toBeHidden();
    await expect(first.getByRole('alertdialog')).toBeHidden();
    expect(server.reauth).toBe(1);
    expect(server.locks).toBe(1);
});

test('a revoked device goes directly to the login form without mounting an ended-session interstitial', async ({ context, page, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    await page.goto('/learner/settings');
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    server.revoked = true;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page).toHaveURL(/\/login\?reason=session_revoked/);
    await expect(page.getByRole('form', { name: 'Login form' })).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('five failed passwords hard-logout the locked browser', async ({ context, page, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    await page.goto('/learner/settings');
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    server.locked = true;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const modal = page.getByRole('alertdialog');
    await expect(modal).toBeVisible();
    for (let count = 1; count <= 5; count++) {
        await modal.getByLabel('Password', { exact: true }).fill('Wrong-Pass1!');
        await modal.getByRole('button', { name: 'Reauthenticate' }).click();
        if (count < 5) await expect(modal.getByRole('alert')).toContainText(`${5 - count} attempts remaining`);
    }
    await expect.poll(() => server.failures).toBe(5);
    await expect(page).toHaveURL(/\/login\?reason=session_revoked/);
});

test('advancing protected video frames keep both tabs active, but pausing starts the five-minute deadline', async ({ context, baseURL }) => {
    // Exercise the native media event bridge without downloading a paid video.
    const epoch = new Date('2030-01-02T00:00:00Z').getTime();
    const server = await mockServer(context, baseURL!, epoch);
    const first = await context.newPage();
    await first.clock.install({ time: new Date(epoch) });
    await first.goto('/learner/settings');
    await expect(first.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    const second = await context.newPage();
    await second.goto('/learner/settings');
    await expect(second.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await first.evaluate(() => {
        const video = document.createElement('video');
        video.id = 'session-test-video'; video.dataset.sessionProtected = 'test-video';
        Object.defineProperties(video, { paused: { value: false, configurable: true }, ended: { value: false }, readyState: { value: 4 } });
        document.body.append(video);
    });
    let previousDeadline = 0;
    for (let minute = 1; minute <= 6; minute++) {
        server.now = epoch + minute * 61000;
        await first.clock.setSystemTime(new Date(server.now));
        await first.evaluate(seconds => {
            const video = document.querySelector('#session-test-video') as HTMLVideoElement;
            video.currentTime = seconds; video.dispatchEvent(new Event('timeupdate', { bubbles: true }));
        }, minute * 60);
        await first.clock.runFor(1100);
        await expect(first.getByRole('alertdialog')).toHaveCount(0);
        const deadline = await first.evaluate(key => JSON.parse(localStorage.getItem(key)!).expiresAt, KEY);
        expect(deadline).toBeGreaterThan(previousDeadline); previousDeadline = deadline;
        await expect.poll(() => second.evaluate(key => JSON.parse(localStorage.getItem(key)!).expiresAt, KEY)).toBe(deadline);
    }
    await expect.poll(() => server.heartbeats).toBeGreaterThanOrEqual(6);
    await first.evaluate(() => {
        const video = document.querySelector('#session-test-video') as HTMLVideoElement;
        Object.defineProperty(video, 'paused', { value: true, configurable: true });
        video.dispatchEvent(new Event('pause', { bubbles: true }));
    });
    const pausedDeadline = await first.evaluate(key => JSON.parse(localStorage.getItem(key)!).expiresAt, KEY);
    server.now = pausedDeadline + 1;
    await first.clock.setSystemTime(new Date(server.now));
    await first.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(first.getByRole('alertdialog')).toBeVisible();
    await expect(second.getByRole('alertdialog')).toBeVisible();
});

test('storage events synchronize the lock when BroadcastChannel is unavailable', async ({ context, baseURL }) => {
    await context.addInitScript(() => { Object.defineProperty(window, 'BroadcastChannel', { value: undefined }); });
    const server = await mockServer(context, baseURL!);
    const first = await context.newPage(); const second = await context.newPage();
    await first.goto('/learner/settings'); await second.goto('/learner/settings');
    await expect(first.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await expect(second.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    server.locked = true;
    await first.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(first.getByRole('alertdialog')).toBeVisible();
    await expect(second.getByRole('alertdialog')).toBeVisible();
    await second.getByRole('alertdialog').getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await second.getByRole('button', { name: 'Reauthenticate' }).click();
    await expect(first.getByRole('alertdialog')).toBeHidden();
    await expect(second.getByRole('alertdialog')).toBeHidden();
});


test('a late 401 from the old session replays after unlock without locking the new session again', async ({ context, page, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    await page.goto('/learner/settings');
    const address = page.getByRole('textbox', { name: 'Address', exact: true });
    await expect(address).toHaveValue(user.address);
    await address.fill('56 Preserved Late Response Road');
    let release!: () => void;
    server.profileGate = new Promise<void>(resolve => { release = resolve; });
    server.failNextProfile = true;
    const pending = page.waitForRequest(request => request.url().endsWith('/auth/profile'));
    await page.getByRole('button', { name: 'Save profile', exact: true }).click();
    await pending;
    server.locked = true;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const modal = page.getByRole('alertdialog');
    await expect(modal).toBeVisible();
    await modal.getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await modal.getByRole('button', { name: 'Reauthenticate' }).click();
    await expect(modal).toBeHidden();
    release();
    await expect.poll(() => server.writes.length).toBe(1);
    expect(server.writes[0].address).toBe('56 Preserved Late Response Road');
    await expect(modal).toBeHidden();
    expect(server.reauth).toBe(1);
});


test('stale other-account storage cannot loop the login page back into a dashboard', async ({ context, page, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    server.revoked = true;
    await context.addInitScript(key => {
        localStorage.setItem(key, JSON.stringify({ userId: 'some-other-account', email: 'other@example.com', sessionId: 'other-session', status: 'active', expiresAt: Date.now() + 300000, serverLocked: false, verified: true }));
    }, KEY);
    const privateRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/api/') && !request.url().includes('/auth/') && !request.url().includes('/markets')) privateRequests.push(request.url()); });
    await page.goto('/learner/dashboard');
    await expect(page).toHaveURL(/\/login\?reason=session_revoked/);
    await expect(page.getByRole('form', { name: 'Login form' })).toBeVisible();
    await page.waitForTimeout(3500);
    await expect(page).toHaveURL(/\/login\?reason=session_revoked/);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(privateRequests.filter(url => /\/(analytics|enrollments|progress|payments|plans)/.test(url))).toHaveLength(0);
});

test('signed in: /login stays on /login, says so, and shows the form only after logging out', async ({ context, page, baseURL }) => {
    await mockServer(context, baseURL!);
    await page.goto('/login');
    await expect(page.getByTestId('signed-in-gate')).toContainText("You're already signed in");
    await page.waitForTimeout(2000);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('form', { name: 'Login form' })).toHaveCount(0);
    await page.getByTestId('signed-in-gate').getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('form', { name: 'Login form' })).toBeVisible();
});

test('a new browser without cookies goes to login and never mounts protected content', async ({ page }) => {
    const protectedRequests: string[] = [];
    page.on('request', request => { if (request.url().includes('/api/')) protectedRequests.push(request.url()); });
    await page.goto('/learner/dashboard');
    await expect(page).toHaveURL(/\/login\?redirect=/);
    await expect(page.getByRole('form', { name: 'Login form' })).toBeVisible();
    expect(protectedRequests.filter(url => /\/(analytics|enrollments|progress|payments)/.test(url))).toHaveLength(0);
});

test('server-verified identity replaces a stale other-user profile before settings can mount', async ({ context, page, baseURL }) => {
    await mockServer(context, baseURL!);
    await context.addInitScript(({ key, user }) => {
        localStorage.setItem('auth-storage', JSON.stringify({ state: { user: { ...user, id: 'old-user', email: 'old@example.com', address: 'STALE PRIVATE ADDRESS' } }, version: 0 }));
        localStorage.setItem(key, JSON.stringify({ userId: 'old-user', email: 'old@example.com', sessionId: 'old-session', status: 'active', expiresAt: Date.now() + 300000, serverLocked: false, verified: true }));
    }, { key: KEY, user });
    await page.goto('/learner/settings');
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('auth-storage')!).state.user.id)).toBe(user.id);
});


test('switching accounts in another tab redirects the old tab once without revoking the new account', async ({ context, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    const first = await context.newPage();
    await first.goto('/learner/settings');
    await expect(first.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    const second = await context.newPage();
    await second.goto('/login?redirect=/learner/settings');
    // Still signed in: to use another account, log out first.
    await second.getByTestId('signed-in-gate').getByRole('button', { name: 'Log out' }).click();
    await expect(second.getByRole('form', { name: 'Login form' })).toBeVisible();
    server.profileUser = { ...user, id: 'different-verified-user', email: 'new@example.com', address: '88 New Account Road' };
    await second.getByLabel('Email Address', { exact: true }).fill(server.profileUser.email);
    await second.getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await second.getByRole('button', { name: 'Sign In', exact: true }).click();
    await expect(second.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(server.profileUser.address);
    await expect(first).toHaveURL(/\/login\?reason=account_changed/);
    // The browser is now signed in as the new account: the old tab says so instead of offering the form.
    await expect(first.getByTestId('signed-in-gate')).toContainText(server.profileUser.email);
    await first.waitForTimeout(3500);
    await expect(first).toHaveURL(/\/login\?reason=account_changed/);
    await expect(second).toHaveURL(/\/learner\/settings$/);
    await expect(second.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(server.profileUser.address);
    await expect(second.getByRole('alertdialog')).toHaveCount(0);
});

test('after a reload, an idle-locked session asks for the password instead of the sign-in form', async ({ context, baseURL }) => {
    const server = await mockServer(context, baseURL!);
    server.locked = true;
    const page = await context.newPage();
    await page.goto('/learner/settings');
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect(page).not.toHaveURL(/\/login/);
    await dialog.getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await page.getByRole('button', { name: 'Reauthenticate' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    expect(server.reauth).toBe(1);
});

test('the idle lock follows the window the server sends (30 minutes here, not five)', async ({ context, baseURL }) => {
    const epoch = new Date('2030-01-01T00:00:00Z');
    const server = await mockServer(context, baseURL!, epoch.getTime(), 30 * 60_000);
    const page = await context.newPage();
    await page.clock.install({ time: epoch });
    await page.goto('/learner/settings');
    await expect(page.getByRole('textbox', { name: 'Address', exact: true })).toHaveValue(user.address);
    await page.clock.setSystemTime(new Date(epoch.getTime() + 6 * 60_000));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    expect(server.locks).toBe(0);
    server.now = epoch.getTime() + 30 * 60_000 + 1;
    await page.clock.setSystemTime(new Date(server.now));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('alertdialog')).toBeVisible();
});
