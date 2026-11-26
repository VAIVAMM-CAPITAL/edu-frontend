import { expect, test, type Page } from "@playwright/test";
import { testToken } from "./support/session";

/**
 * Google One Tap on the sign-in page, and the development-only reset tab on
 * "Forgot password". The API and Google's script are stand-ins; nothing leaves the machine.
 */

const USER = { id: "u-1", email: "learner@example.com", firstName: "Lena", role: "LEARNER", country: "IN", publicId: "PHNTM-1" };
const ONE_TAP_TOKEN = "header.payload.signature";

/** A stand-in for accounts.google.com/gsi/client: prompt() "picks" the account at once. */
const FAKE_GSI = `
window.__oneTap = {};
window.google = { accounts: { id: {
  initialize(options) { window.__oneTap.options = options; },
  prompt() { window.__oneTap.prompted = true; setTimeout(() => window.__oneTap.options.callback({ credential: "${ONE_TAP_TOKEN}" }), 50); },
  cancel() {},
} } };`;

/** What a stand-in API answers: JSON (status 200 unless given), or null to use the defaults. */
type Answer = { json: unknown; status?: number } | null;

async function api(page: Page, handler: (path: string, body: () => unknown) => Answer | Promise<Answer>) {
    await page.route("https://accounts.google.com/gsi/client", (route) => route.fulfill({ contentType: "text/javascript", body: FAKE_GSI }));
    await page.route(/localhost:4000\/|\/api\//, async (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname.replace(/^\/api/, "");
        const answer = await handler(path, () => route.request().postDataJSON());
        if (answer) return route.fulfill({ status: answer.status ?? 200, json: answer.json });
        if (path === "/auth/me" || path === "/auth/refresh") return route.fulfill({ status: 401, json: { message: "Unauthorized" } });
        if (path === "/auth/providers") return ({ json: { password: true, google: false, googleClientId: null } });
        return ({ json: [] });
    });
}

test("Google One Tap signs in with this browser's nonce and opens the dashboard", async ({ page, baseURL }) => {
    let signedIn = false;
    let oneTapBody: Record<string, unknown> | null = null;
    await api(page, async (path, body) => {
        if (path === "/auth/providers") return ({ json: { password: true, google: true, googleClientId: "client-123.apps.googleusercontent.com" } });
        if (path === "/auth/google/one-tap/nonce") return ({ json: { nonce: "nonce-abc", clientId: "client-123.apps.googleusercontent.com" } });
        if (path === "/auth/google/one-tap") {
            oneTapBody = body() as Record<string, unknown>;
            signedIn = true;
            // What the real API's Set-Cookie does: the HTTP-only session cookie.
            await page.context().addCookies([{ name: "pk_at", value: testToken("LEARNER", USER.id), url: baseURL! }]);
            return ({ json: { redirect: "/learner/dashboard" } });
        }
        if (path === "/auth/me" && signedIn) return ({ json: USER });
        return null;
    });
    await page.goto("/login");
    await page.waitForURL("**/learner/dashboard", { timeout: 20_000 });
    expect(oneTapBody).toMatchObject({ credential: ONE_TAP_TOKEN });
});

test("One Tap stays away when Google sign-in is not configured", async ({ page }) => {
    let nonceRequested = false;
    await api(page, (path) => {
        if (path === "/auth/google/one-tap/nonce") nonceRequested = true;
        return null;
    });
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await page.waitForTimeout(500);
    expect(nonceRequested).toBe(false);
    expect(await page.evaluate(() => "__oneTap" in window)).toBe(false);
});

test("development: Forgot password opens the reset form in a new tab, with a fallback link", async ({ page, context, baseURL }) => {
    const link = `${baseURL}/reset-password?token=dev-token-1234567890`;
    await api(page, (path) => {
        if (path === "/auth/forgot-password") return ({ json: { message: "If an account exists with this email, a password reset link has been sent.", devResetUrl: link } });
        return null;
    });
    await context.route(/\/auth\/reset-password\/check/, (route) => route.fulfill({ json: { valid: true } }));
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("learner@example.com");
    const opened = context.waitForEvent("page");
    await page.getByRole("button", { name: "Send Reset Link" }).click();
    const tab = await opened;
    await tab.waitForLoadState();
    expect(tab.url()).toBe(link);
    await expect(tab.getByLabel(/confirm/i)).toBeVisible();
    await expect(page.getByTestId("dev-reset-link").getByRole("link", { name: /Open the reset form/ })).toHaveAttribute("href", link);
});

test("production-like: no reset link in the answer, so no tab and no development note", async ({ page, context }) => {
    await api(page, (path) => {
        if (path === "/auth/forgot-password") return ({ json: { message: "If an account exists with this email, a password reset link has been sent." } });
        return null;
    });
    await page.goto("/forgot-password");
    await page.getByLabel("Email").fill("learner@example.com");
    await page.getByRole("button", { name: "Send Reset Link" }).click();
    await expect(page.getByText("Check your email")).toBeVisible();
    await expect(page.getByTestId("dev-reset-link")).toHaveCount(0);
    expect(context.pages()).toHaveLength(1);
});

test("the reset form counts down the link's 2 minutes by the server's clock, then says it expired", async ({ page }) => {
    await page.route(/\/auth\/reset-password\/check/, (route) => route.fulfill({ json: { valid: true, expiresAt: null, secondsRemaining: 3 } }));
    await page.goto("/reset-password?token=dev-token-1234567890");
    await expect(page.getByTestId("reset-link-countdown")).toContainText(/0:0[23]/);
    await expect(page.getByLabel("Confirm new password")).toBeVisible();
    await expect(page.getByText("Link expired")).toBeVisible({ timeout: 6_000 });
    await expect(page.getByText(/works for 2 minutes/)).toBeVisible();
});

test('both signup and a recovered login page initialize One Tap and keep the explicit Google button', async ({ context, baseURL }) => {
    for (const path of ['/signup', '/login?reason=session_revoked']) {
        const page = await context.newPage();
        // Simulate a prompt available for user selection; do not auto-select an identity.
        await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({ contentType: 'text/javascript', body: `window.__prompted = false; window.google = { accounts: { id: { initialize(options) { window.__googleOptions = options; }, prompt() { window.__prompted = true; }, cancel() {} } } };` }));
        await page.route('**/api/**', route => {
            const path = new URL(route.request().url()).pathname;
            if (path === '/api/auth/providers') return route.fulfill({ json: { password: true, google: true, googleClientId: 'test.apps.googleusercontent.com' } });
            if (path === '/api/auth/google/one-tap/nonce') return route.fulfill({ json: { nonce: 'verified-test-nonce', clientId: 'test.apps.googleusercontent.com' } });
            return route.fulfill({ json: [] });
        });
        await page.goto(baseURL! + path);
        await expect(page.getByRole('link', { name: /^(Continue|Sign up) with Google$/ })).toHaveAttribute('href', '/api/auth/google');
        await expect.poll(() => page.evaluate(() => (window as any).__prompted)).toBe(true);
        expect(await page.evaluate(() => (window as any).__googleOptions.auto_select)).toBe(false);
        expect(await page.evaluate(() => (window as any).__googleOptions.nonce)).toBe('verified-test-nonce');
        await page.close();
    }
});
