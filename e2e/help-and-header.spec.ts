import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api";
import { LEARNER_ID, signIn } from "./support/session";
import type { Page } from "@playwright/test";

const learner = { id: LEARNER_ID, userId: LEARNER_ID, email: "learner@example.com", firstName: "Test", lastName: "Learner", role: "LEARNER", country: "IN", publicId: "PHNTM-QA", isEmailVerified: true };

/** Shared API mocks plus the signed-in account (registered last, so it wins). */
async function learnerApi(page: Page) {
    await mockApi(page);
    await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: learner });
        return route.fallback();
    });
}

const WHATSAPP = "https://wa.me/919398981886";

test.describe("WhatsApp help button", () => {
    test("is on the public site and opens WhatsApp with the page in the message", async ({ page }) => {
        await page.goto("/about");
        const link = page.getByRole("link", { name: /Chat with Phantom King on WhatsApp/ });
        await expect(link).toBeVisible();
        const href = await link.getAttribute("href");
        expect(href?.startsWith(`${WHATSAPP}?text=`)).toBe(true);
        // The page address is the one actually open (never a localhost default on the live site).
        await expect.poll(async () => decodeURIComponent((await link.getAttribute("href"))!.split("text=")[1])).toContain(`(Page: ${new URL(page.url()).origin}/about)`);
        await expect(link).toHaveAttribute("target", "_blank");
    });

    test.describe("signed in", () => {
        test.beforeEach(async ({ context, page, baseURL }) => {
            await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
            await learnerApi(page);
        });

        test("is on learner pages", async ({ page }) => {
            await page.goto("/learner/settings");
            await expect(page.getByRole("banner").getByRole("button", { name: "Open account menu" })).toBeVisible();
            await expect(page.getByTestId("whatsapp-help")).toBeVisible();
        });

        for (const path of ["/learner/plan-payment/plan-1", "/learner/checkout", "/learner/cart"]) {
            test(`is not on the payment step ${path}`, async ({ page }) => {
                await page.goto(path);
                await page.waitForLoadState("networkidle");
                await expect(page.getByTestId("whatsapp-help")).toHaveCount(0);
            });
        }
    });
});

test.describe("learner header", () => {
    test.beforeEach(async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
        await learnerApi(page);
    });

    test("shows Log out beside the profile icon, and the menu has no website or log out items", async ({ page }) => {
        await page.goto("/learner/settings");
        const header = page.getByRole("banner");
        const logout = header.getByRole("button", { name: "Log out" });
        await expect(logout).toBeVisible();

        // Log out sits to the right of the profile icon.
        const account = header.getByRole("button", { name: "Open account menu" });
        const [accountBox, logoutBox] = [await account.boundingBox(), await logout.boundingBox()];
        expect(logoutBox!.x).toBeGreaterThan(accountBox!.x);

        await account.click();
        const menu = page.getByRole("menu");
        await expect(menu).toBeVisible();
        await expect(menu.getByText("Phantom King website")).toHaveCount(0);
        await expect(menu.getByRole("menuitem", { name: /Log out/ })).toHaveCount(0);
        await expect(menu.getByRole("menuitem", { name: /Settings/ })).toBeVisible();
    });
});
