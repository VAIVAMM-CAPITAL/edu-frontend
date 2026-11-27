import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { testToken } from "./support/session";

/**
 * Admin module pages, signed in as an admin. Module data comes from the local
 * API's public catalogue; admin-only endpoints (prices, plans, coupons) answer
 * with sample data, so nothing is written anywhere.
 */
const SHOTS = process.env.ADMIN_SHOTS_DIR;
const API = process.env.E2E_API_URL ?? "http://localhost:4000";
const admin = { id: "admin-qa", firstName: "Ada", lastName: "Admin", email: "admin@example.com", publicId: "PHNTM-ADM", role: "PLATFORM_ADMIN" as const, country: "IN" };

async function signInAsAdmin(context: BrowserContext, page: Page, baseURL: string) {
    await context.addCookies([{ name: "pk_at", value: testToken("PLATFORM_ADMIN", admin.id), url: baseURL }]);
    await context.addInitScript((value) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 })), admin);
    await page.route("**/api/**", async (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname.replace(/^\/api/, "");
        if (route.request().method() !== "GET") return route.fulfill({ status: 200, json: {} });
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: admin });
        if (/\/prices$/.test(path)) return route.fulfill({ json: { prices: [{ market: "IN", currency: "INR", amount: "3500.00", compareAtAmount: "4999.00" }, { market: "US", currency: "USD", amount: "49.00", compareAtAmount: null }] } });
        if (path === "/plans/admin") return route.fulfill({ json: { modules: [], data: [] } });
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        if (path.startsWith("/admin/")) return route.fulfill({ json: [] });
        if (path.startsWith("/courses")) {
            // Public catalogue and module detail from the real local API.
            const real = await fetch(`${API}${path}${url.search}`, { headers: { "x-pk-market": "IN" } });
            return route.fulfill({ status: real.status, json: await real.json() });
        }
        return route.fulfill({ json: path.includes("categories") ? [] : { data: [] } });
    });
}


/** The page never scrolls sideways, and the phone menu button never covers the page title. */
async function checkLayout(page: Page) {
    if (process.env.DEBUG_OVERFLOW) console.log(await page.evaluate(() => [...document.querySelectorAll("body *")].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 8).map((el) => `${el.tagName}.${String((el as HTMLElement).className).slice(0, 80)} right=${Math.round(el.getBoundingClientRect().right)} w=${Math.round(el.getBoundingClientRect().width)}`).join("\n")));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    const menu = page.getByRole("button", { name: "Open menu" });
    if (await menu.isVisible().catch(() => false)) {
        const button = (await menu.boundingBox())!;
        const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
        expect(button.y + button.height <= title.y || button.x + button.width <= title.x).toBe(true);
    }
}

test("admin module list: stats, filters and a compact table", async ({ context, page, baseURL }) => {
    const errors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await signInAsAdmin(context, page, baseURL!);
    await page.goto("/admin/courses");
    await expect(page.getByRole("heading", { level: 1, name: "Modules" })).toBeVisible();
    await expect(page.getByTestId("module-stats")).toContainText("Video modules");
    const table = page.getByTestId("modules-table");
    await expect(table).toContainText("Introduction to Forex");
    await expect(table.getByRole("link", { name: /Manage/ }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await checkLayout(page);
    // Every row's Manage button is fully inside the table card.
    const card = (await page.getByTestId("modules-table").locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]").boundingBox())!;
    const manage = (await page.getByTestId("modules-table").getByRole("link", { name: /Manage/ }).first().boundingBox())!;
    expect(manage.x + manage.width).toBeLessThanOrEqual(card.x + card.width);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/list.png`, fullPage: true });
    await page.getByRole("tab", { name: "Video library" }).click();
    await expect(page.getByText("module → submodule → videos")).toBeVisible();
    if (SHOTS) {
        await page.getByRole("tab", { name: "Catalogue" }).click();
        await page.evaluate(() => document.documentElement.classList.add("dark"));
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: `${SHOTS}/list-dark.png` });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => document.documentElement.classList.remove("dark"));
        await page.evaluate(() => document.fonts.ready);
        await checkLayout(page);
        await page.screenshot({ path: `${SHOTS}/list-mobile.png`, fullPage: true });
    }
    expect(errors.filter((text) => !/favicon|Failed to load resource/.test(text))).toEqual([]);
});

test("admin module page: header and tabs, each reachable by link", async ({ context, page, baseURL }) => {
    const errors: string[] = [];
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await signInAsAdmin(context, page, baseURL!);
    const library = await (await fetch(`${API}/courses/video-library`)).json();
    const id = library.data.find((module: { title: string }) => module.title === "Introduction to Forex")?.courseId ?? library.data[0].courseId;
    await page.goto(`/admin/courses/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Introduction to Forex|.+/);
    await page.evaluate(() => document.fonts.ready);
    await checkLayout(page);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/detail-overview.png`, fullPage: true });
    for (const tab of ["Pricing", "Learner page", "Curriculum", "Review"]) {
        await page.getByRole("tab", { name: tab }).click();
        await expect(page).toHaveURL(new RegExp(`tab=${tab.toLowerCase().replace(" ", "-")}`));
        await page.evaluate(() => document.fonts.ready);
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/detail-${tab.toLowerCase().replace(" ", "-")}.png`, fullPage: true });
    }
    // Opening a tab by link lands on it.
    await page.goto(`/admin/courses/${id}?tab=pricing`);
    await expect(page.getByRole("tab", { name: "Pricing" })).toHaveAttribute("data-state", "active");
    if (SHOTS) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(`/admin/courses/${id}`);
        await page.evaluate(() => document.fonts.ready);
        await checkLayout(page);
        await page.screenshot({ path: `${SHOTS}/detail-mobile.png`, fullPage: true });
    }
    expect(errors.filter((text) => !/favicon|Failed to load resource/.test(text))).toEqual([]);
});
