import { expect, test, type Page, type Route } from "@playwright/test";
import { testToken } from "./support/session";

const admin = { id: "admin-qa", firstName: "Ada", email: "admin@example.com", publicId: "PHNTM-ADM", role: "PLATFORM_ADMIN" as const, country: "IN" };
const day = 24 * 60 * 60 * 1000;
const PLANS = [
    { planId: "plan-phantom-trader", name: "Phantom Trader", tier: 1, isActive: true },
    { planId: "plan-kings-circle", name: "King's Circle", tier: 2, isActive: true },
    { planId: "plan-elite-circle", name: "Elite Circle", tier: 3, isActive: true },
];
const coupon = (couponCode: string, extra: Record<string, unknown> = {}) => ({
    couponId: couponCode.toLowerCase(), couponCode, discountType: "PERCENTAGE", discountValue: "12.00", maxDiscountAmount: null, minPurchaseAmount: null,
    validFrom: new Date(Date.now() - day).toISOString(), validTill: new Date(Date.now() + 30 * day).toISOString(),
    usageLimit: 10, usageLimitPerUser: 1, isScheduled: true, isActive: true, usageCount: 0, usedUp: false, audiences: ["PUBLIC", "INTERNAL"], markets: null,
    advertisedUntil: null, plans: [], targetPlans: PLANS, categories: [], courses: [], createdAt: new Date().toISOString(), ...extra,
});

async function signIn(page: Page, baseURL: string) {
    await page.context().addCookies([{ name: "pk_at", value: testToken("PLATFORM_ADMIN", admin.id), url: baseURL }]);
    await page.context().addInitScript((value) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 })), admin);
}

test("a coupon can be limited to chosen countries and one plan, and back to every country", async ({ page, baseURL }) => {
    await signIn(page, baseURL!);
    let payload: Record<string, unknown> | null = null;
    let saved: ReturnType<typeof coupon> | null = null;
    await page.route("**/api/**", (route: Route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
        const method = route.request().method();
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: admin });
        if (path === "/plans/admin") return route.fulfill({ json: { data: PLANS, modules: [] } });
        if ((path === "/admin/coupons" && method === "POST") || (path === "/admin/coupons/india12" && method === "PUT")) {
            payload = route.request().postDataJSON();
            saved = coupon("INDIA12", { ...payload, targetPlans: PLANS.filter((plan) => (payload!.planIds as string[]).includes(plan.planId)) });
            return route.fulfill({ json: saved });
        }
        if (path === "/admin/coupons") return route.fulfill({ json: { data: saved ? [saved] : [], pagination: { page: 1, limit: 20, total: saved ? 1 : 0, totalPages: 1 } } });
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: [] });
    });
    await page.goto("/admin/coupons");
    await page.getByRole("button", { name: "Create coupon", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Coupon Code", { exact: true }).fill("INDIA12");

    // Every country by default.
    const countries = dialog.getByTestId("coupon-countries");
    await expect(countries.getByRole("button", { name: "All countries" })).toHaveAttribute("aria-pressed", "true");
    await countries.getByRole("button", { name: /India/ }).click();
    await countries.getByRole("button", { name: /United Arab Emirates/ }).click();
    await expect(countries.getByRole("button", { name: "All countries" })).toHaveAttribute("aria-pressed", "false");
    await expect(dialog).toContainText("Only buyers in United Arab Emirates, India see and can use it.");

    // One plan only.
    await dialog.getByTestId("coupon-plans").getByRole("button", { name: "King's Circle" }).click();
    await dialog.getByRole("button", { name: "Create Coupon", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(payload).toMatchObject({ planIds: ["plan-kings-circle"] });
    expect([...(payload!.markets as string[])].sort()).toEqual(["AE", "IN"]);

    // The list says where it works: a short pill, the full names on hover.
    await expect(page.getByTestId("coupon-website-pill").first()).toContainText("All • AE, IN");
    await page.getByTestId("coupon-website-pill").first().hover();
    await expect(page.getByRole("tooltip").filter({ hasText: "India" })).toContainText("India");
    await page.mouse.move(0, 0);

    // Back to every country, and every plan with one click.
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(countries.getByRole("button", { name: /India/ })).toHaveAttribute("aria-pressed", "true");
    await countries.getByRole("button", { name: "All countries" }).click();
    await dialog.getByTestId("coupon-plans").getByRole("button", { name: "All plans" }).click();
    await dialog.getByRole("button", { name: "Update Coupon", exact: true }).click();
    await expect(dialog).toBeHidden();
    expect(payload!.markets).toBeNull();
    expect([...(payload!.planIds as string[])].sort()).toEqual(PLANS.map((plan) => plan.planId).sort());
});

test("advertising starts with every plan the coupon is for, and only a live offer blocks a plan", async ({ page, baseURL }) => {
    await signIn(page, baseURL!);
    // The real case: works for all three plans, so far advertised on Elite only.
    const vcnt = coupon("VCNT12", { advertisedUntil: new Date(Date.now() + 6 * day).toISOString(), plans: [PLANS[2]] });
    let advertised: Record<string, unknown> | null = null;
    await page.route("**/api/**", (route: Route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: admin });
        if (path === "/plans/admin") return route.fulfill({ json: { data: PLANS, modules: [] } });
        if (path === "/admin/coupons") return route.fulfill({ json: { data: [vcnt], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } } });
        if (path === "/admin/coupons/plan-links") {
            return route.fulfill({ json: [
                // An ended coupon still listed on Phantom Trader: must not block.
                { planId: "plan-phantom-trader", couponId: "ckrm25", couponCode: "CKRM25", audiences: ["PUBLIC", "INTERNAL"], markets: null, advertisedUntil: null, onShow: false },
                { planId: "plan-elite-circle", couponId: "vcnt12", couponCode: "VCNT12", audiences: ["PUBLIC", "INTERNAL"], markets: null, advertisedUntil: vcnt.advertisedUntil, onShow: true },
            ] });
        }
        if (path === "/admin/coupons/vcnt12/advertise") {
            advertised = route.request().postDataJSON();
            return route.fulfill({ json: { ...vcnt, plans: PLANS } });
        }
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: [] });
    });
    await page.goto("/admin/coupons");
    const row = page.getByRole("row", { name: /VCNT12/ }).or(page.getByRole("listitem").filter({ hasText: "VCNT12" })).first();
    await row.getByRole("button", { name: /Actions for VCNT12/ }).click();
    await page.getByRole("menuitem", { name: /Advertise|advertising/i }).first().click();
    const dialog = page.getByRole("dialog");
    const plans = dialog.getByTestId("advertise-plan");
    await expect(plans).toHaveCount(3);
    for (const name of ["Phantom Trader", "King's Circle", "Elite Circle"]) {
        await expect(plans.filter({ hasText: name }).getByRole("checkbox")).toBeChecked();
    }
    await expect(dialog).not.toContainText("CKRM25");
    await dialog.getByRole("button", { name: /Update advertising|Advertise/ }).last().click();
    await expect.poll(() => advertised).not.toBeNull();
    expect([...((advertised as unknown as { planIds: string[] }).planIds)].sort()).toEqual(PLANS.map((plan) => plan.planId).sort());
});
