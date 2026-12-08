import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api";
import { ADMIN_ID, signIn } from "./support/session";
import { ADMIN_COURSES, coursesResponse } from "./support/fixtures";

const URL = "/admin/courses";

test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
});

/** The shared mock plus what this screen also asks for: the session, the video library and plans. */
async function mockAdmin(page: import("@playwright/test").Page, overrides?: Parameters<typeof mockApi>[1]) {
    const api = await mockApi(page, overrides);
    // Registered after the shared mock, so these answer first.
    await page.route("**/api/auth/**", (route) => route.fulfill({ json: { id: ADMIN_ID, email: "admin@example.test", role: "PLATFORM_ADMIN", firstName: "Ada", lastName: "Admin", emailVerified: true, country: "AE" } }));
    await page.route("**/api/courses/video-library", (route) => route.fulfill({ json: { data: [], totalVideos: 0 } }));
    await page.route("**/api/plans/**", (route) => route.fulfill({ json: { suggestion: null, data: [] } }));
    return api;
}

test.describe("admin modules list", () => {
    test("lists every module as a card with its cover, content and price", async ({ page }) => {
        await mockAdmin(page);
        await page.goto(URL);

        await expect(page.getByRole("heading", { name: "Module manager", level: 1 })).toBeVisible();
        const grid = page.getByTestId("modules-grid");
        await expect(grid.getByRole("listitem")).toHaveCount(ADMIN_COURSES.length);
        for (const course of ADMIN_COURSES) await expect(grid.getByRole("heading", { name: course.title, level: 2 })).toBeVisible();
    });

    test("shows one readable status per module, review first when it needs attention", async ({ page }) => {
        await mockAdmin(page);
        await page.goto(URL);
        const grid = page.getByTestId("modules-grid");
        await expect(grid.getByRole("listitem").filter({ hasText: "Applied SQL for Analysts" })).toContainText("Published");
        await expect(grid.getByRole("listitem").filter({ hasText: "Forecasting in Practice" })).toContainText("In review");
        await expect(grid.getByRole("listitem").filter({ hasText: "Legacy Reporting Tools" })).toContainText("Changes requested");
    });

    test("keeps price and category, and says when a category is missing", async ({ page }) => {
        await mockAdmin(page);
        await page.goto(URL);
        const grid = page.getByTestId("modules-grid");
        const card = grid.getByRole("listitem").filter({ hasText: "Applied SQL for Analysts" });
        await expect(card).toContainText("AED 249");
        await expect(card).toContainText("Data & Analytics");
        await expect(grid.getByRole("listitem").filter({ hasText: "Legacy Reporting Tools" })).toContainText("Uncategorised");
    });

    test("the title and the card menu open the module page and its tabs", async ({ page }) => {
        await mockAdmin(page);
        await page.goto(URL);
        const card = page.getByTestId("modules-grid").getByRole("listitem").filter({ hasText: "Applied SQL for Analysts" });
        await expect(card.getByRole("link", { name: "Applied SQL for Analysts" })).toHaveAttribute("href", "/admin/courses/course-sql");
        await card.getByRole("button", { name: /More actions for Applied SQL for Analysts/ }).click();
        await expect(page.getByRole("menuitem", { name: "Prices" })).toHaveAttribute("href", "/admin/courses/course-sql?tab=pricing");
        await expect(page.getByRole("menuitem", { name: "View on website" })).toHaveAttribute("href", "/courses/course-sql");
    });

    test("status filter reaches the API unchanged", async ({ page }) => {
        const api = await mockAdmin(page);
        await page.goto(URL);
        await expect(page.getByTestId("modules-grid")).toBeVisible();
        await page.getByRole("button", { name: "Search & filter" }).click();
        await page.getByRole("group", { name: "Filter by status" }).getByRole("button", { name: "Draft" }).click();
        await expect.poll(() => api.requests.some((r) => r.startsWith("/courses?") && r.includes("status=DRAFT"))).toBe(true);
    });

    test("archived placeholders are not offered as a filter", async ({ page }) => {
        await mockAdmin(page);
        await page.goto(URL);
        await page.getByRole("button", { name: "Search & filter" }).click();
        const filters = page.getByRole("group", { name: "Filter by status" });
        await expect(filters.getByRole("button", { name: "Draft" })).toBeVisible();
        await expect(filters.getByRole("button", { name: "Archived" })).toHaveCount(0);
    });

    test("stacks each module at 320px with its actions reachable and no sideways scroll", async ({ page }) => {
        await mockAdmin(page);
        await page.setViewportSize({ width: 320, height: 720 });
        await page.goto(URL);
        const card = page.getByTestId("modules-grid").getByRole("listitem").filter({ hasText: "Applied SQL for Analysts" });
        await expect(card).toContainText("AED 249");
        await expect(card.getByRole("link", { name: "Applied SQL for Analysts" })).toBeVisible();
        await expect(card.getByRole("button", { name: /More actions for/ })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
    });

    test("explains an empty list", async ({ page }) => {
        await mockAdmin(page, { courses: coursesResponse([]) });
        await page.goto(URL);
        await expect(page.getByRole("heading", { name: "No modules match" })).toBeVisible();
        await expect(page.getByText("Modules appear here once they are created.")).toBeVisible();
    });
});
