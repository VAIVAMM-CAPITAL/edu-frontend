import { expect, test } from "@playwright/test";
import { testToken } from "./support/session";

const admin = { id: "admin-qa", firstName: "Ada", email: "admin@example.com", publicId: "PHNTM-ADM", role: "PLATFORM_ADMIN" as const, country: "IN" };
const day = 24 * 60 * 60 * 1000;
const coupon = (couponCode: string, extra: Record<string, unknown>) => ({
    couponId: couponCode.toLowerCase(), couponCode, discountType: "PERCENTAGE", discountValue: "25.00", maxDiscountAmount: null, minPurchaseAmount: null,
    validFrom: new Date(Date.now() - 7 * day).toISOString(), validTill: new Date(Date.now() + 20 * day).toISOString(),
    usageLimit: 6, usageLimitPerUser: 3, isScheduled: true, isActive: true, usageCount: 3, usedUp: false,
    advertisedUntil: null, plans: [], categories: [], courses: [], createdAt: new Date(Date.now() - 7 * day).toISOString(), ...extra,
});

test("coupons that ran out of uses or passed their end date read as Expired, and cannot be advertised", async ({ context, page, baseURL }) => {
    await context.addCookies([{ name: "pk_at", value: testToken("PLATFORM_ADMIN", admin.id), url: baseURL! }]);
    await context.addInitScript((value) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 })), admin);
    const rows = [
        coupon("LIVE25", { advertisedUntil: new Date(Date.now() + 2 * day).toISOString(), plans: [{ planId: "plan-phantom-trader", name: "Phantom Trader" }] }),
        coupon("USEDUP25", { usageCount: 6, usedUp: true, isActive: false }),
        coupon("ENDED25", { validTill: new Date(Date.now() - day).toISOString(), isActive: false }),
    ];
    await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: admin });
        if (path === "/admin/coupons") return route.fulfill({ json: { data: rows, pagination: { page: 1, limit: 20, total: rows.length, totalPages: 1 } } });
        if (path === "/admin/coupons/plan-links") return route.fulfill({ json: [] });
        if (path === "/plans/admin") return route.fulfill({ json: { modules: [], data: [{ planId: "plan-phantom-trader", name: "Phantom Trader", tier: 1, isActive: true }] } });
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: [] });
    });
    await page.goto("/admin/coupons");
    const row = (code: string) => page.getByRole("row", { name: new RegExp(code) }).or(page.getByRole("listitem").filter({ hasText: code })).first();
    await expect(row("LIVE25")).toContainText("Active");
    await expect(row("USEDUP25")).toContainText("Expired");
    await expect(row("USEDUP25")).toContainText("All uses taken");
    await expect(row("ENDED25")).toContainText("Expired");
    await expect(row("ENDED25")).toContainText("End date passed");
    await page.screenshot({ path: test.info().outputPath("phantom-admin-coupons.png"), fullPage: true });

    // The used-up coupon cannot be advertised.
    await row("USEDUP25").getByRole("button", { name: /Actions for USEDUP25/ }).click();
    await page.getByRole("menuitem", { name: /Advertise on website/ }).click();
    await expect(page.getByRole("dialog")).toContainText("Every use of this coupon is taken");
    await expect(page.getByRole("dialog").getByRole("button", { name: "Advertise" })).toBeDisabled();
});

for (const audience of [['PUBLIC'], ['INTERNAL'], ['PUBLIC', 'INTERNAL']]) {
    test(`new and edit coupon forms persist audience ${audience.join('+')}`, async ({ context, page, baseURL }) => {
        await context.addCookies([{ name: 'pk_at', value: testToken('PLATFORM_ADMIN', admin.id), url: baseURL! }]);
        await context.addInitScript(value => localStorage.setItem('auth-storage', JSON.stringify({ state: { user: value }, version: 0 })), admin);
        let saved: Record<string, unknown> | null = null;
        const elite = { planId: 'plan-elite-circle', name: 'Elite Circle', tier: 3, isActive: true };
        let payload: Record<string, unknown> | null = null;
        await page.route('**/api/**', route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith('/auth/me') || path.endsWith('/auth/refresh')) return route.fulfill({ json: admin });
            if (path === '/api/plans/admin') return route.fulfill({ json: { data: [elite], modules: [] } });
            if (path === '/api/admin/coupons' && route.request().method() === 'POST' || path === '/api/admin/coupons/qa' && route.request().method() === 'PUT') {
                payload = route.request().postDataJSON();
                saved = coupon('AUDIENCE10', { ...payload, couponId: 'qa', discountValue: '10.00', targetPlans: [elite] });
                return route.fulfill({ json: saved });
            }
            if (path === '/api/admin/coupons') return route.fulfill({ json: { data: saved ? [saved] : [], pagination: { page: 1, limit: 20, total: saved ? 1 : 0, totalPages: 1 } } });
            if (path === '/api/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
            return route.fulfill({ json: [] });
        });
        await page.goto('/admin/coupons');
        await page.getByRole('button', { name: 'Create coupon', exact: true }).click();
        const dialog = page.getByRole('dialog');
        await dialog.getByLabel('Coupon Code', { exact: true }).fill('AUDIENCE10');
        await dialog.getByTestId('coupon-plans').getByRole('button', { name: 'Elite Circle' }).click();
        for (const [value, label] of [['PUBLIC', 'Public site'], ['INTERNAL', 'Internal users']]) {
            if (!audience.includes(value)) await dialog.getByRole('button', { name: label, exact: true }).click();
        }
        await dialog.getByRole('button', { name: 'Create Coupon', exact: true }).click();
        await expect(dialog).toBeHidden();
        expect(payload).toMatchObject({ audiences: audience, planIds: ['plan-elite-circle'] });
        await page.getByRole('button', { name: 'Edit', exact: true }).click();
        await expect(dialog).toBeVisible();
        for (const [value, label] of [['PUBLIC', 'Public site'], ['INTERNAL', 'Internal users']]) {
            await expect(dialog.getByRole('button', { name: label, exact: true })).toHaveAttribute('aria-pressed', String(audience.includes(value)));
        }
        // Empty selection is rejected locally; editing supports changing to either or both.
        for (const label of ['Public site', 'Internal users']) {
            const button = dialog.getByRole('button', { name: label, exact: true });
            if (await button.getAttribute('aria-pressed') === 'true') await button.click();
        }
        await dialog.getByRole('button', { name: 'Update Coupon', exact: true }).click();
        await expect(dialog).toContainText('Choose at least one audience');
        await dialog.getByRole('button', { name: 'Internal users', exact: true }).click();
        await dialog.getByRole('button', { name: 'Update Coupon', exact: true }).click();
        await expect(dialog).toBeHidden();
        expect(payload).toMatchObject({ audiences: ['INTERNAL'], planIds: ['plan-elite-circle'] });
    });
}
