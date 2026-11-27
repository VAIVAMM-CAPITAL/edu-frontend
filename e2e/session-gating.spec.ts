import { expect, test, type Page } from "@playwright/test";
import { testToken } from "./support/session";

/**
 * Who sees what, decided by the server's answer to /auth/me (stand-in API here):
 *  - /login and /signup while signed in: stay on the page, told to log out first;
 *  - /dashboard: the homepage when signed in, otherwise the sign-in (or sign-up) form;
 *  - a private page whose session has ended: the sign-in form, never a loading screen.
 */

const USER = { id: "u-1", email: "learner@example.com", firstName: "Lena", lastName: "Rao", role: "LEARNER", country: "IN", publicId: "PHNTM-1" };

async function api(page: Page, { signedIn }: { signedIn: () => boolean }) {
    await page.route(/\/api\//, (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
        if (path === "/auth/me") return signedIn() ? route.fulfill({ json: USER }) : route.fulfill({ status: 401, json: { message: "Unauthorized" } });
        if (path === "/auth/refresh") return route.fulfill({ status: 401, json: { message: "Unauthorized" } });
        if (path === "/auth/logout") return route.fulfill({ json: { success: true } });
        if (path === "/auth/providers") return route.fulfill({ json: { password: true, google: false, googleClientId: null } });
        if (path === "/plans/suggestion") return route.fulfill({ json: null });
        return route.fulfill({ json: [] });
    });
}

async function withSessionCookie(page: Page, baseURL: string) {
    await page.context().addCookies([{ name: "pk_at", value: testToken("LEARNER", USER.id), url: baseURL }]);
}

test("signed in: /login stays put, says so, and logging out shows the form", async ({ page, baseURL }) => {
    let signedIn = true;
    await withSessionCookie(page, baseURL!);
    await api(page, { signedIn: () => signedIn });
    await page.route(/\/api\/auth\/logout/, (route) => {
        signedIn = false;
        return route.fulfill({ json: { success: true } });
    });
    await page.goto("/login");
    const gate = page.getByTestId("signed-in-gate");
    await expect(gate).toContainText("You're already signed in");
    await expect(gate).toContainText("learner@example.com");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel("Email")).toHaveCount(0);
    await expect(gate.getByRole("link", { name: "Go to my dashboard" })).toHaveAttribute("href", "/learner/dashboard");
    await gate.getByRole("button", { name: "Log out" }).click();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByTestId("signed-in-gate")).toHaveCount(0);
});

test("signed in: /signup stays put and asks to log out first", async ({ page, baseURL }) => {
    await withSessionCookie(page, baseURL!);
    await api(page, { signedIn: () => true });
    await page.goto("/signup");
    await expect(page.getByTestId("signed-in-gate")).toContainText("To create an account with a different account, log out first");
    await expect(page).toHaveURL(/\/signup$/);
});

test("signed out or ended session: /login shows the form even with a leftover cookie", async ({ page, baseURL }) => {
    await withSessionCookie(page, baseURL!);
    await api(page, { signedIn: () => false });
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByTestId("signed-in-gate")).toHaveCount(0);
});

test("/dashboard opens the homepage when signed in", async ({ page, baseURL }) => {
    await withSessionCookie(page, baseURL!);
    await api(page, { signedIn: () => true });
    await page.goto("/dashboard");
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15_000 });
});

test("/dashboard without a session opens sign-in, or sign-up when coming from it", async ({ page }) => {
    await api(page, { signedIn: () => false });
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/dashboard", { referer: "http://localhost:3210/signup" });
    await expect(page).toHaveURL(/\/signup$/);
});

test("/dashboard with an ended session opens the sign-in form", async ({ page, baseURL }) => {
    await withSessionCookie(page, baseURL!);
    await api(page, { signedIn: () => false });
    await page.goto("/dashboard");
    await expect(page.getByLabel("Email")).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/login/);
});

test("a private page whose session ended goes to sign-in, not an endless loading screen", async ({ page, baseURL }) => {
    await withSessionCookie(page, baseURL!);
    await page.addInitScript((user) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user }, version: 0 })), USER);
    await api(page, { signedIn: () => false });
    await page.goto("/learner/dashboard");
    await expect(page.getByLabel("Email")).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("auth-storage") ?? "{}")?.state?.user ?? null)).toBeNull();
});

test("a live session is kept when this browser has no saved profile (e.g. Safari cleared it)", async ({ page, baseURL }) => {
    await withSessionCookie(page, baseURL!);
    await api(page, { signedIn: () => true });
    await page.goto("/learner/dashboard");
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/\/learner\/dashboard$/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("auth-storage") ?? "{}")?.state?.user?.email ?? null)).toBe("learner@example.com");
});

test("the mobile menu keeps keyboard focus inside and returns it on close", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await withSessionCookie(page, baseURL!);
    await page.addInitScript((user) => { localStorage.setItem("auth-storage", JSON.stringify({ state: { user }, version: 0 })); localStorage.setItem("pk-learner-tour:v1:" + user.id, "skipped"); }, USER);
    await api(page, { signedIn: () => true });
    await page.goto("/learner/dashboard");
    const opener = page.getByRole("button", { name: "Open menu" }).first();
    await opener.click();
    const drawer = page.getByRole("dialog", { name: "Menu" });
    await expect(drawer).toBeVisible();
    for (let i = 0; i < 25; i += 1) {
        await page.keyboard.press(i % 3 === 0 ? "Shift+Tab" : "Tab");
        expect(await drawer.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(opener).toBeFocused();
});

test("an unverified email at sign-in offers a new verification link", async ({ page }) => {
    await api(page, { signedIn: () => false });
    const resent: string[] = [];
    await page.route(/\/api\/auth\/login$/, (route) => route.fulfill({ status: 403, json: { statusCode: 403, code: "EMAIL_NOT_VERIFIED", message: "Please verify your email address first. We can send you a new link." } }));
    await page.route(/\/api\/auth\/resend-verification$/, (route) => {
        resent.push(route.request().postDataJSON().email);
        return route.fulfill({ json: { message: "If this account still needs verifying, a new link has been sent." } });
    });
    await page.goto("/login");
    await page.getByLabel("Email").fill("Learner@Example.com");
    await page.getByRole("textbox", { name: "Password" }).fill("StrongPass1!");
    await page.getByRole("button", { name: "Sign In" }).click();
    const notice = page.getByTestId("email-not-verified");
    await expect(notice).toContainText("learner@example.com");
    await notice.getByRole("button", { name: "Resend verification email" }).click();
    await expect(page.getByText("a new link has been sent")).toBeVisible();
    expect(resent).toEqual(["learner@example.com"]);
    await expect(page).toHaveURL(/\/login$/);
});
