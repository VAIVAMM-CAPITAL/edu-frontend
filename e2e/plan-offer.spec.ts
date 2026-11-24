import { expect, test, type Page } from "@playwright/test";
import { testToken } from "./support/session";

/** Three INR plans; the next plan up (Phantom Trader) carries an advertised coupon. */
const modules = [
    { courseId: "m1", title: "Introduction to Forex", videoCount: 22 },
    { courseId: "m2", title: "Support & Resistance + Market Structure", videoCount: 22 },
    { courseId: "m3", title: "Basic Risk Management", videoCount: 22 },
    { courseId: "m4", title: "Liquidity Concepts", videoCount: 24 },
];
const offer = { couponCode: "KINGSTART10", discountType: "PERCENTAGE", discountValue: "10.00", discountAmount: "2000.00", finalAmount: "18000.00", currency: "INR", endsAt: "2026-12-04T00:00:00.000Z" };
const plan = (planId: string, name: string, tier: number, price: string, included: typeof modules, all = false, withOffer = false) => ({
    planId, slug: planId, name, tier, tagline: `${name} tagline`, features: ["Live training", "Community access"], includesAllModules: all,
    price, compareAtPrice: null, upgradeCredit: "0.00", amountDue: price, lifetimeAccess: true, currency: "INR", purchasable: true,
    modules: included, videoCount: included.reduce((sum, item) => sum + item.videoCount, 0), owned: false, canBuy: true, offer: withOffer ? offer : null,
});
const plans = {
    market: "IN", currency: "INR", currentPlan: null,
    data: [
        plan("plan-phantom-trader", "Phantom Trader", 1, "20000.00", modules.slice(0, 3), false, true),
        plan("plan-kings-circle", "King's Circle", 2, "50000.00", modules.slice(0, 4)),
        plan("plan-elite-circle", "Elite Circle", 3, "100000.00", modules, true),
    ],
};
const suggestion = { suggestion: { planId: "plan-phantom-trader", name: "Phantom Trader", tier: 1, tagline: null, currency: "INR", purchasable: true, price: "20000.00", amountDue: "20000.00", upgradeCredit: "0.00", includesAllModules: false, reason: "START", currentPlan: null, ownsModules: false, newModules: modules.slice(0, 3), newVideoCount: 66, highlights: [], offer } };

async function mockPlans(page: Page) {
    await page.route("**/api/plans", (route) => route.fulfill({ json: plans }));
    await page.route("**/api/plans/suggestion", (route) => route.fulfill({ json: suggestion }));
}

test("home pop-up rolls through the plans, offers the coupon and expands to the comparison", async ({ page }) => {
    await mockPlans(page);
    await page.goto("/");
    const popup = page.getByTestId("plan-suggestion-popup");
    await expect(popup).toBeVisible();
    await expect(page.getByTestId("plan-popup-slide")).toHaveAttribute("data-plan", "plan-phantom-trader");
    await expect(page.getByTestId("plan-popup-coupon")).toContainText("Save ₹2,000 today");
    await expect(page.getByTestId("plan-popup-coupon")).toContainText("KINGSTART10");
    // Rolls on after about 3 seconds; the coupon belongs to Phantom Trader only.
    await expect(page.getByTestId("plan-popup-slide")).toHaveAttribute("data-plan", "plan-kings-circle", { timeout: 5000 });
    await expect(page.getByTestId("plan-popup-coupon")).toHaveCount(0);
    await page.screenshot({ path: "/tmp/phantom-plan-popup.png" });

    await page.getByTestId("plan-popup-expand").click();
    const dialog = page.getByTestId("plan-offer-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Limited time offer");
    await expect(dialog).toContainText("Save ₹2,000 on Phantom Trader");
    await expect(dialog.getByTestId("plan-benefits-table")).toContainText("Premium benefits");
    await expect(dialog.getByTestId("plan-benefits-table")).toContainText("Liquidity Concepts");
    await expect(dialog).toContainText("Offer ends 4 December 2026.");
    await expect(popup).toHaveCount(0); // the small card steps aside while the comparison is open
    await page.screenshot({ path: "/tmp/phantom-plan-offer-dialog.png" });

    // Claiming signs in first, then lands on the plan payment page with the coupon.
    await dialog.getByLabel(/Phantom Trader/).check();
    await dialog.getByRole("button", { name: "Claim offer" }).click();
    await expect(page).toHaveURL(/\/login\?redirect=/);
    expect(decodeURIComponent(page.url())).toContain("/learner/plan-payment/plan-phantom-trader?coupon=KINGSTART10");
});

test("the pop-up carries eligible plan coupons on catalogue pages", async ({ page }) => {
    await mockPlans(page);
    await page.goto("/courses");
    await expect(page.getByTestId("plan-suggestion-popup")).toBeVisible();
    await expect(page.getByTestId("plan-popup-coupon")).toContainText("KINGSTART10");
});

test("Compare plans on the home page shows each eligible plan coupon", async ({ page }) => {
    await mockPlans(page);
    await page.goto("/#chapter-plans");
    await page.getByRole("button", { name: "Compare plans" }).click();
    const comparison = page.getByTestId("plan-comparison");
    await expect(comparison.getByTestId("plan-benefits-table")).toBeVisible();
    await expect(comparison).toContainText("KINGSTART10");
    await comparison.scrollIntoViewIfNeeded();
    await page.screenshot({ path: "/tmp/phantom-compare-plans.png", fullPage: false });
});

test("the plan payment page applies the carried coupon and shows GST", async ({ context, page, baseURL }) => {
    const user = { id: "offer-qa", firstName: "QA", email: "learner@example.com", publicId: "PHNTM-QA", role: "LEARNER" as const, country: "IN" };
    await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", user.id), url: baseURL! }]);
    await context.addInitScript((value) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 })), user);
    let checkoutBody: Record<string, unknown> | null = null;
    await page.route("**/api/**", (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith("/quote")) {
            const coupon = url.searchParams.get("coupon");
            const applied = coupon === "KINGSTART10";
            return route.fulfill({ json: {
                plan: { ...plans.data[0], modules: modules.slice(0, 3) }, currentPlan: null, currency: "INR", price: "20000.00", upgradeCredit: "0.00", amountBeforeCoupon: "20000.00",
                coupon: coupon ? (applied ? { valid: true, couponCode: "KINGSTART10", discountType: "PERCENTAGE", discountValue: "10.00", discountAmount: "2000.00", finalAmount: "18000.00" } : { valid: false, couponCode: coupon, discountAmount: "0.00", finalAmount: "20000.00", message: "This coupon is for a different plan." }) : null,
                amountDue: applied ? "18000.00" : "20000.00",
                gst: applied ? { applies: true, ratePercent: 18, sac: "999293", taxableValue: "15254.24", cgst: "1372.88", sgst: "1372.88", igst: "0.00", totalGst: "2745.76", total: "18000.00" } : { applies: true, ratePercent: 18, sac: "999293", taxableValue: "16949.15", cgst: "1525.42", sgst: "1525.43", igst: "0.00", totalGst: "3050.85", total: "20000.00" },
            } });
        }
        if (url.pathname.includes("/payments/plans/")) {
            checkoutBody = route.request().postDataJSON();
            return route.fulfill({ status: 400, json: { message: "Stopped by the test before the gateway." } });
        }
        if (url.pathname.endsWith("/auth/me") || url.pathname.endsWith("/auth/refresh")) return route.fulfill({ json: user });
        if (url.pathname === "/api/plans") return route.fulfill({ json: plans });
        if (url.pathname === "/api/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: url.pathname === "/api/cart" ? [] : { data: [] } });
    });
    await page.goto("/learner/plan-payment/plan-phantom-trader?coupon=KINGSTART10");
    const summary = page.getByTestId("plan-payment-summary");
    await expect(summary).toContainText("Offer applied automatically");
    await expect(summary).toContainText("Coupon KINGSTART10 (10%)");
    await expect(page.getByTestId("plan-amount-due")).toHaveText("₹18,000.00");
    await expect(summary).toContainText("CGST @ 9%");
    await page.screenshot({ path: "/tmp/phantom-plan-payment.png" });
    await page.getByTestId("plan-pay").click();
    await expect(summary).toContainText("Stopped by the test before the gateway.");
    expect(checkoutBody).toMatchObject({ couponCode: "KINGSTART10" });

    // Removing the coupon goes back to the full price.
    await page.getByRole("button", { name: "Remove coupon" }).click();
    await expect(page.getByTestId("plan-amount-due")).toHaveText("₹20,000.00");
});

test("a signed-in learner sees the plan coupon on their dashboard and claims it", async ({ context, page, baseURL }) => {
    const user = { id: "offer-qa-2", firstName: "QA", email: "learner@example.com", publicId: "PHNTM-QA2", role: "LEARNER" as const, country: "IN" };
    await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", user.id), url: baseURL! }]);
    await context.addInitScript((value) => {
        localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 }));
        localStorage.setItem("pk-learner-tour:v1:" + value.id, "skipped"); // this learner has already seen the quick tour
    }, user);
    await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === "/api/plans") return route.fulfill({ json: plans });
        if (path === "/api/plans/suggestion") return route.fulfill({ json: suggestion });
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: user });
        if (path === "/api/plans/suggestions") return route.fulfill({ json: { data: [], allAccess: false, suggestedUpgrade: null } });
        // Everything else on the dashboard is a list: an empty account.
        return route.fulfill({ json: [] });
    });
    await page.goto("/learner/dashboard");
    await expect(page.getByTestId("plan-suggestion-popup")).toBeVisible();
    await expect(page.getByTestId("plan-popup-coupon")).toContainText("KINGSTART10");
    await page.screenshot({ path: "/tmp/phantom-dashboard-offer.png" });
    await page.getByRole("button", { name: "Claim offer" }).click();
    await expect(page).toHaveURL(/\/learner\/plan-payment\/plan-phantom-trader\?coupon=KINGSTART10$/);
});

test("the recommendation card minimises into a pill and opens again", async ({ page }) => {
    await mockPlans(page);
    await page.goto("/");
    const popup = page.getByTestId("plan-suggestion-popup");
    await expect(popup).toBeVisible();
    await expect(popup).toContainText("Recommended Bundle • 3 Modules");
    await expect(popup).toContainText("Picked for you");
    await page.waitForTimeout(800); // let the entrance animation finish
    await page.screenshot({ path: "/tmp/phantom-card-light.png" });

    await page.getByTestId("plan-popup-minimise").click();
    const pill = page.getByTestId("plan-suggestion-tab");
    await expect(pill).toBeVisible();
    await expect(pill).toContainText("Save ₹2,000");
    await expect(popup).toHaveCount(0);
    await page.screenshot({ path: "/tmp/phantom-card-pill.png" });

    await pill.click();
    await expect(popup).toBeVisible();

    // Dark theme.
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.getByTestId("plan-popup-slide").hover();
    await page.waitForTimeout(800); // let the entrance animation finish
    await page.screenshot({ path: "/tmp/phantom-card-dark.png" });
});

test("the recommendation card fits a phone screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockPlans(page);
    await page.goto("/");
    const popup = page.getByTestId("plan-suggestion-popup");
    await expect(popup).toBeVisible();
    const box = (await popup.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await page.waitForTimeout(800); // let the entrance animation finish
    await page.screenshot({ path: "/tmp/phantom-card-mobile.png" });
});

for (const signedIn of [false, true]) {
    test(`Elite-only and multiple plan offers stay attached to the chosen plan (${signedIn ? 'learner' : 'public'})`, async ({ context, page, baseURL }) => {
        const user = { id: "elite-offer-qa", firstName: "QA", email: "qa@example.com", role: "LEARNER" as const, country: "IN" };
        if (signedIn) {
            await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", user.id), url: baseURL! }]);
            await context.addInitScript((value) => {
                localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 }));
                localStorage.setItem("pk-learner-tour:v1:" + value.id, "skipped");
            }, user);
        }
        const eliteOffer = { ...offer, couponCode: "ELITE12", discountValue: "12", discountAmount: "12000.00", finalAmount: "88000.00" };
        let multiple = false;
        await page.route("**/api/**", route => {
            const path = new URL(route.request().url()).pathname;
            if (path === "/api/plans") return route.fulfill({ json: { ...plans, data: plans.data.map((plan, index) => ({ ...plan, offer: index === 2 ? eliteOffer : multiple ? { ...offer, couponCode: index === 0 ? 'TRADER10' : 'KINGS10', finalAmount: String(Number(plan.price) * .9) } : null })) } });
            if (path === "/api/plans/suggestion") return route.fulfill({ json: suggestion });
            if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: user });
            return route.fulfill({ json: [] });
        });
        await page.goto(signedIn ? "/learner/dashboard" : "/");
        const popup = page.getByTestId('plan-suggestion-popup');
        await expect(popup).toBeVisible();
        await popup.getByRole('tab', { name: 'Elite Circle', exact: true }).click();
        await expect(page.getByTestId('plan-popup-coupon')).toContainText('ELITE12');
        await expect(popup).toContainText('₹88,000');
        await page.getByTestId('plan-popup-expand').click();
        const dialog = page.getByTestId('plan-offer-dialog');
        await expect(dialog.getByLabel(/Elite Circle/)).toBeChecked();
        await expect(dialog).toContainText('Save ₹12,000 on Elite Circle');
        await dialog.getByRole('button', { name: 'Claim offer' }).click();
        await expect.poll(() => decodeURIComponent(page.url())).toContain('/learner/plan-payment/plan-elite-circle?coupon=ELITE12');

        // Multiple linked offers must never carry the first plan's code to another plan.
        multiple = true;
        await page.goto(signedIn ? "/learner/dashboard" : "/");
        await expect(popup).toBeVisible();
        await page.getByTestId('plan-popup-expand').click();
        await dialog.getByLabel(/King's Circle/).check();
        await expect(dialog).toContainText('KINGS10');
        await dialog.getByRole('button', { name: 'Claim offer' }).click();
        await expect.poll(() => decodeURIComponent(page.url())).toContain('/learner/plan-payment/plan-kings-circle?coupon=KINGS10');
    });
}
