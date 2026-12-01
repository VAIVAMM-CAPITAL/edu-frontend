import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./support/session";
import { mockApi } from "./support/api";

/** QA round 4 (v3) accessibility findings, checked with axe on the same rules. */

async function violations(page: import("@playwright/test").Page, rules: string[]) {
    // label-content-name-mismatch is an experimental axe rule: switch it on explicitly.
    const result = await new AxeBuilder({ page })
        .options({ rules: { "label-content-name-mismatch": { enabled: true } } })
        .withRules(rules)
        .exclude("iframe") // third-party market ticker
        .analyze();
    return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
}

for (const path of ["/courses", "/news", "/about", "/contact"]) {
    test(`${path}: readable contrast, landmarks and a working skip link`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await violations(page, ["color-contrast", "region", "skip-link"])).toEqual([]);
        await expect(page.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main-content");
        await expect(page.locator("main#main-content")).toHaveCount(1);
    });
}

test("home: headings in order", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(await violations(page, ["heading-order", "landmark-complementary-is-top-level"])).toEqual([]);
});

for (const path of ["/login", "/signup"]) {
    test(`${path}: control names contain their visible text`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await violations(page, ["label-content-name-mismatch"])).toEqual([]);
    });
}

for (const [role, path] of [["PLATFORM_ADMIN", "/admin/dashboard"], ["CORPORATE_ADMIN", "/corporate/dashboard"]] as const) {
    test(`${path}: control names contain their visible text`, async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role });
        await mockApi(page);
        await page.goto(path);
        await expect(page.getByRole("link", { name: /Phantom King Global Trading Intelligence/ }).first()).toBeAttached();
        expect(await violations(page, ["label-content-name-mismatch"])).toEqual([]);
    });
}
