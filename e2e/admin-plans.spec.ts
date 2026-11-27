import { expect, test, type Page } from "@playwright/test";
import { mockApi } from "./support/api";
import { signIn } from "./support/session";
import plans from "./support/admin-plans.json";

/** Real plan structure (anonymised members): Phantom Trader gives parts of several modules. */
const trader = plans.data.find((plan) => plan.tier === 1)!;
const elite = plans.data.find((plan) => plan.includesAllModules)!;

async function open(page: Page) {
    const saves: Array<{ planId: string; body: Record<string, unknown> }> = [];
    await mockApi(page);
    await page.route("**/plans/admin", (route) => route.fulfill({ json: plans }));
    await page.route(/\/plans\/[^/]+$/, async (route) => {
        if (route.request().method() !== "PATCH") return route.fallback();
        const planId = decodeURIComponent(new URL(route.request().url()).pathname.split("/").pop()!);
        saves.push({ planId, body: route.request().postDataJSON() });
        return route.fulfill({ json: plans.data.find((plan) => plan.planId === planId) });
    });
    await page.goto("/admin/plans");
    await expect(page.getByTestId("plan-switch")).toHaveCount(3);
    return { saves, editor: page.locator("[data-testid=admin-plan]:visible") };
}

test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
});

test.describe("admin membership plans", () => {
    test("one plan at a time, chosen from cards with price, members and videos", async ({ page }) => {
        const { editor } = await open(page);
        const cards = page.getByTestId("plan-switch");
        await expect(cards.nth(0)).toHaveAttribute("aria-selected", "true");
        await expect(cards.nth(0)).toContainText("Phantom Trader");
        await expect(cards.nth(0)).toContainText("₹20,000.00");
        await expect(cards.nth(0)).toContainText(`${trader.videoCount} videos`);
        await expect(editor).toHaveCount(1);
        await expect(editor.getByRole("heading", { name: "Phantom Trader" })).toBeVisible();

        await cards.nth(1).click();
        await expect(cards.nth(1)).toHaveAttribute("aria-selected", "true");
        await expect(page.locator("[data-testid=admin-plan]:visible").getByRole("heading", { name: "King's Circle" })).toBeVisible();
        // Nothing to save, so no save bar.
        await expect(page.getByTestId("plan-save-bar")).toHaveCount(0);
    });

    test("content shows partial modules and saving keeps the exact submodule split", async ({ page }) => {
        const { editor, saves } = await open(page);
        await editor.getByRole("tab", { name: "Content" }).click();
        await expect(editor.getByTestId("content-summary")).toHaveText(`4 modules · ${trader.sectionIds.length} submodules · ${trader.videoCount} videos`);
        // A module the plan gives only part of reads as partly ticked.
        const partial = editor.getByRole("checkbox", { name: "Include all of Basic Risk Management" });
        expect(await partial.evaluate((input: HTMLInputElement) => input.indeterminate)).toBe(true);

        // Edit only the tagline and save: the submodule list must come back unchanged.
        await editor.getByRole("tab", { name: "Details" }).click();
        await editor.getByLabel("Tagline").fill("Build your trading fundamentals, step by step.");
        await expect(page.getByTestId("plan-save-bar")).toBeVisible();
        await expect(page.getByTestId("plan-switch").nth(0)).toContainText("Unsaved changes");
        await page.getByTestId("plan-save-bar").getByRole("button", { name: "Save plan" }).click();
        await expect.poll(() => saves.length).toBe(1);
        expect(saves[0].planId).toBe(trader.planId);
        expect([...(saves[0].body.sectionIds as string[])].sort()).toEqual([...trader.sectionIds].sort());
        expect(saves[0].body).not.toHaveProperty("courseIds");
        expect(saves[0].body.tagline).toBe("Build your trading fundamentals, step by step.");
    });

    test("adding one submodule saves exactly that one more", async ({ page }) => {
        const { editor, saves } = await open(page);
        await editor.getByRole("tab", { name: "Content" }).click();
        await editor.getByRole("button", { name: "Submodules" }).first().click();
        const extra = plans.sections.find((section) => section.courseTitle === "Basic Risk Management" && !trader.sectionIds.includes(section.sectionId))!;
        await editor.getByLabel(extra.title).check();
        await expect(editor.getByTestId("content-summary")).toContainText(`${trader.sectionIds.length + 1} submodules`);
        await page.getByTestId("plan-save-bar").getByRole("button", { name: "Save plan" }).click();
        await expect.poll(() => saves.length).toBe(1);
        expect([...(saves[0].body.sectionIds as string[])].sort()).toEqual([...trader.sectionIds, extra.sectionId].sort());
    });

    test("pricing: one table, a bad listed price is flagged and nothing is sent", async ({ page }) => {
        const { editor, saves } = await open(page);
        await editor.getByRole("tab", { name: /Pricing/ }).click();
        await expect(editor.getByRole("row")).toHaveCount(1 + trader.prices.length);
        await editor.getByLabel("Phantom Trader listed price in INR").fill("15000");
        await expect(editor.getByText("The listed price should be higher than the price.")).toBeVisible();
        await page.getByTestId("plan-save-bar").getByRole("button", { name: "Save plan" }).click();
        await page.waitForTimeout(300);
        expect(saves).toHaveLength(0);

        await editor.getByLabel("Phantom Trader listed price in INR").fill("25000");
        await expect(editor.getByText("Save 20%")).toBeVisible();
        await page.getByTestId("plan-save-bar").getByRole("button", { name: "Discard" }).click();
        await expect(page.getByTestId("plan-save-bar")).toHaveCount(0);
        await expect(editor.getByLabel("Phantom Trader listed price in INR")).toHaveValue("");
    });

    test("the all-modules plan has nothing to choose and never sends a submodule list", async ({ page }) => {
        const { saves } = await open(page);
        await page.getByTestId("plan-switch").nth(2).click();
        const editor = page.locator("[data-testid=admin-plan]:visible");
        await editor.getByRole("tab", { name: "Content" }).click();
        await expect(editor.getByText("Every published module")).toBeVisible();
        await editor.getByRole("tab", { name: "Details" }).click();
        await editor.getByLabel("Tagline").fill("Everything we teach, now and later.");
        await page.getByTestId("plan-save-bar").getByRole("button", { name: "Save plan" }).click();
        await expect.poll(() => saves.length).toBe(1);
        expect(saves[0].planId).toBe(elite.planId);
        expect(saves[0].body).not.toHaveProperty("sectionIds");
        expect(saves[0].body).not.toHaveProperty("courseIds");
    });

    test("fits a phone with no sideways scroll", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await open(page);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
    });
});
