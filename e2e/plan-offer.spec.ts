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
    planId, slug: planId, name, tier, tagline: `${name} tagline`, features: ["Live training", tier === 3 ? "VIP Telegram Community Access" : "Strategy Discussions & Free Telegram Community Access"], includesAllModules: all,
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
    // Expanded cards roll after three seconds; this coupon belongs to Phantom Trader only.
    await page.waitForTimeout(1800);
    await expect(page.getByTestId("plan-popup-slide")).toHaveAttribute("data-plan", "plan-phantom-trader");
    await expect(page.getByTestId("plan-popup-slide")).toHaveAttribute("data-plan", "plan-kings-circle", { timeout: 5000 });
    await expect(page.getByTestId("plan-popup-coupon")).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("phantom-plan-popup.png") });

    await page.getByTestId("plan-popup-expand").click();
    const dialog = page.getByTestId("plan-offer-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Limited time offer");
    await expect(dialog).toContainText("Save ₹2,000 on Phantom Trader");
    await expect(dialog.getByTestId("plan-choice-discount")).toHaveCSS("white-space", "nowrap");
    await expect(dialog.getByTestId("plan-choice-discount")).toHaveCSS("flex-shrink", "0");
    await expect(dialog.getByTestId("plan-benefits-table")).toContainText("Premium benefits");
    await expect(dialog.getByTestId("plan-benefits-table")).toContainText("Liquidity Concepts");
    // The end date is shown in the visitor's own locale (as the browser formats it).
    const ends = await page.evaluate(() => new Date("2026-12-04T00:00:00.000Z").toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }));
    await expect(dialog).toContainText(`Offer ends ${ends}.`);
    await expect(popup).toHaveCount(0); // the small card steps aside while the comparison is open
    await page.screenshot({ path: test.info().outputPath("phantom-plan-offer-dialog.png") });

    // Claiming signs in first, then lands on the plan payment page with the coupon.
    await dialog.locator('input[name="plan-choice"][value="plan-phantom-trader"]').check();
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
    await page.screenshot({ path: test.info().outputPath("phantom-compare-plans.png"), fullPage: false });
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
    await page.screenshot({ path: test.info().outputPath("phantom-plan-payment.png") });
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
    await page.screenshot({ path: test.info().outputPath("phantom-dashboard-offer.png") });
    await page.getByRole("button", { name: "Claim offer" }).click();
    await expect(page).toHaveURL(/\/learner\/plan-payment\/plan-phantom-trader\?coupon=KINGSTART10$/);
});

test("the recommendation card minimises into a pill and opens again", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockPlans(page);
    await page.goto("/");
    const popup = page.getByTestId("plan-suggestion-popup");
    await expect(popup).toBeVisible();
    await expect(popup).toContainText("Recommended Bundle • 3 Modules");
    await expect(popup).toContainText("Picked for you");
    await expect(popup).toHaveCSS("opacity", "1");
    await page.screenshot({ path: test.info().outputPath("phantom-card-light.png") });

    await page.getByTestId("plan-popup-minimise").click();
    const pill = page.getByTestId("plan-suggestion-tab");
    await expect(pill).toBeVisible();
    await pill.hover();
    await expect(pill.getByTestId("plan-pill-final")).toBeVisible();
    await expect(popup).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("phantom-card-pill.png") });

    await pill.click();
    await expect(popup).toBeVisible();

    // Dark theme.
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    await page.getByTestId("plan-popup-slide").hover();
    await expect(popup).toHaveCSS("opacity", "1");
    await page.screenshot({ path: test.info().outputPath("phantom-card-dark.png") });
});

test("the recommendation card fits a phone screen", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await mockPlans(page);
    await page.goto("/");
    const popup = page.getByTestId("plan-suggestion-popup");
    await expect(popup).toBeVisible();
    const box = (await popup.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await expect(popup).toHaveCSS("opacity", "1");
    await page.screenshot({ path: test.info().outputPath("phantom-card-mobile.png") });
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
        await expect(dialog.locator('input[name="plan-choice"][value="plan-elite-circle"]')).toBeChecked();
        await expect(dialog).toContainText('Save ₹12,000 on Elite Circle');
        await dialog.getByRole('button', { name: 'Claim offer' }).click();
        await expect.poll(() => decodeURIComponent(page.url())).toContain('/learner/plan-payment/plan-elite-circle?coupon=ELITE12');

        // Multiple linked offers must never carry the first plan's code to another plan.
        multiple = true;
        await page.goto(signedIn ? "/learner/dashboard" : "/");
        await expect(popup).toBeVisible();
        await page.getByTestId('plan-popup-expand').click();
        await dialog.locator('input[name="plan-choice"][value="plan-kings-circle"]').check();
        await expect(dialog).toContainText('KINGS10');
        await dialog.getByRole('button', { name: 'Claim offer' }).click();
        await expect.poll(() => decodeURIComponent(page.url())).toContain('/learner/plan-payment/plan-kings-circle?coupon=KINGS10');
    });
}

for (const signedIn of [false, true]) {
    test(`Telegram benefits in popup and comparison (${signedIn ? "learner" : "public"})`, async ({ context, page, baseURL }) => {
        const user = { id: "community-qa", firstName: "QA", email: "qa@example.com", role: "LEARNER", country: "IN" };
        if (signedIn) {
            await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", user.id), url: baseURL! }]);
            await context.addInitScript(user => {
                localStorage.setItem("auth-storage", JSON.stringify({ state: { user }, version: 0 }));
                localStorage.setItem("pk-learner-tour:v1:" + user.id, "skipped");
            }, user);
        }
        await page.route("**/api/**", route => {
            const path = new URL(route.request().url()).pathname;
            if (path === "/api/plans") return route.fulfill({ json: plans });
            if (path === "/api/plans/suggestion") return route.fulfill({ json: suggestion });
            if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: user });
            if (path === "/api/plans/suggestions") return route.fulfill({ json: { data: [], allAccess: false } });
            return route.fulfill({ json: [] });
        });
        await page.goto(signedIn ? "/learner/dashboard" : "/");
        const popup = page.getByTestId("plan-suggestion-popup");
        await expect(popup).toBeVisible();
        await popup.hover();
        await popup.getByRole("tab", { name: "Phantom Trader", exact: true }).click();
        await expect(popup.getByTestId("plan-popup-community")).toHaveCount(0);
        await popup.getByRole("tab", { name: "King's Circle", exact: true }).click();
        await expect(popup.getByTestId("plan-popup-community")).toHaveText("Telegram Community Access");
        await popup.getByRole("tab", { name: "Elite Circle", exact: true }).click();
        await expect(popup.getByTestId("plan-popup-community")).toHaveText("VIP Telegram Community Access");
        await page.getByTestId("plan-popup-expand").click();
        const table = page.getByTestId("plan-offer-dialog").getByTestId("plan-benefits-table");
        const vip = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "VIP Telegram Community Access", exact: true }) });
        await expect(vip.getByLabel("Included", { exact: true })).toHaveCount(1);
        await expect(vip.getByLabel("Not included", { exact: true })).toHaveCount(2);
        const community = table.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Telegram Community Access", exact: true }) });
        await expect(community.getByLabel("Included", { exact: true })).toHaveCount(2);
        await expect(community.getByLabel("Not included", { exact: true })).toHaveCount(1);
    });
}

for (const tier of [1, 2, 3]) {
    test(`Telegram icon enforces membership tier ${tier}`, async ({ context, page, baseURL }) => {
        const user = { id: `telegram-tier-${tier}`, firstName: 'QA', role: 'LEARNER', email: 'qa@example.com', country: 'IN' };
        await context.addCookies([{ name: 'pk_at', value: testToken('LEARNER', user.id), url: baseURL! }]);
        await context.addInitScript(user => {
            localStorage.setItem('auth-storage', JSON.stringify({ state: { user }, version: 0 }));
            localStorage.setItem('pk-learner-tour:v1:' + user.id, 'skipped');
            window.open = (...args: Parameters<typeof window.open>) => { (window as unknown as { communityOpened: unknown }).communityOpened = args; return null; };
        }, user);
        await page.route('**/api/**', route => {
            const path = new URL(route.request().url()).pathname;
            if (path === '/api/plans/community') return route.fulfill({ json: { eligible: tier > 1, level: tier === 3 ? 'VIP' : tier === 2 ? 'STANDARD' : null, url: tier > 1 ? `https://t.me/+test-${tier}` : null } });
            if (path === '/api/plans') return route.fulfill({ json: plans });
            if (path.endsWith('/auth/me') || path.endsWith('/auth/refresh')) return route.fulfill({ json: user });
            if (path === '/api/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
            if (path === '/api/plans/suggestions') return route.fulfill({ json: { data: [], allAccess: false } });
            return route.fulfill({ json: [] });
        });
        await page.goto('/learner/dashboard');
        const icon = page.getByRole('contentinfo').getByRole('button', { name: /Telegram/ });
        if (tier === 1) {
            await expect(icon).toBeDisabled();
            await expect(icon).toHaveAttribute('title', "Telegram requires King's Circle or Elite Circle");
            await icon.dispatchEvent('click');
            expect(await page.evaluate(() => (window as unknown as { communityOpened?: unknown }).communityOpened)).toBeUndefined();
        } else {
            await expect(icon).toBeEnabled();
            await icon.click();
            expect(await page.evaluate(() => (window as unknown as { communityOpened?: unknown[] }).communityOpened?.[0])).toBe(`https://t.me/+test-${tier}`);
        }
    });
}


for (const width of [1440, 390]) {
    test(`collapsed plan pill cycles every 1.5 seconds with matching prices at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 });
        const response = { ...plans, data: plans.data.map(plan => plan.tier === 3 ? { ...plan, offer: { ...offer, couponCode: "ELITE12", discountValue: "12.00", discountAmount: "12000.00", finalAmount: "88000.00" } } : plan) };
        await page.route("**/api/plans", route => route.fulfill({ json: response }));
        await page.route("**/api/plans/suggestion", route => route.fulfill({ json: suggestion }));
        await page.goto("/");
        const popup = page.getByTestId("plan-suggestion-popup");
        await expect(popup).toBeVisible();
        await popup.hover();
        await popup.getByRole("tab", { name: "Phantom Trader", exact: true }).click();
        await page.getByTestId("plan-popup-minimise").click();
        const pill = page.getByTestId("plan-suggestion-tab");
        await expect(pill).toBeVisible();
        await pill.hover();
        await expect(pill).toHaveAttribute("data-plan", "plan-phantom-trader");
        await expect(pill.getByTestId("plan-pill-original")).toHaveText("₹20,000");
        await expect(pill.getByTestId("plan-pill-discount")).toHaveText("10% off");
        await expect(pill.getByTestId("plan-pill-final")).toHaveText("₹18,000");
        for (const id of ["plan-kings-circle", "plan-elite-circle", "plan-phantom-trader"]) {
            const previous = await pill.getAttribute("data-plan");
            await page.mouse.move(0, 0);
            await page.waitForTimeout(1100);
            await expect(pill).toHaveAttribute("data-plan", previous!);
            await expect(pill).toHaveAttribute("data-plan", id, { timeout: 900 });
            await pill.hover();
            if (id === "plan-kings-circle") {
                await expect(pill.getByTestId("plan-pill-discount")).toHaveCount(0);
                await expect(pill.getByTestId("plan-pill-original")).toHaveCount(0);
                await expect(pill.getByTestId("plan-pill-final")).toHaveText("₹50,000");
            } else if (id === "plan-elite-circle") {
                await expect(pill.getByTestId("plan-pill-original")).toHaveText("₹1,00,000");
                await expect(pill.getByTestId("plan-pill-discount")).toHaveText("12% off");
                await expect(pill.getByTestId("plan-pill-final")).toHaveText("₹88,000");
            }
        }
        const box = (await pill.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        await page.screenshot({ path: test.info().outputPath(`phantom-priced-pill-${width}.png`) });
        await pill.click();
        await expect(page.getByTestId("plan-popup-slide")).toHaveAttribute("data-plan", "plan-phantom-trader");
    });
}

for (const market of [
    { currency: 'USD', flag: '🇺🇸', name: 'United States' },
    { currency: 'GBP', flag: '🇬🇧', name: 'United Kingdom' },
    { currency: 'AED', flag: '🇦🇪', name: 'United Arab Emirates' },
    { currency: 'INR', flag: '🇮🇳', name: 'India' },
    { currency: 'SGD', flag: '🇸🇬', name: 'Singapore' },
    { currency: 'MYR', flag: '🇲🇾', name: 'Malaysia' },
]) {
    test(`comparison prices show ${market.name} flags without adding them to the popup`, async ({ page }) => {
        const data = { ...plans, currency: market.currency, data: plans.data.map(plan => ({ ...plan, currency: market.currency, offer: plan.offer ? { ...plan.offer, currency: market.currency } : null })) };
        await page.route('**/api/plans', route => route.fulfill({ json: data }));
        await page.route('**/api/plans/suggestion', route => route.fulfill({ json: suggestion }));
        await page.goto('/');
        const popup = page.getByTestId('plan-suggestion-popup');
        await expect(popup).toBeVisible();
        await expect(popup.getByTestId('comparison-price-flag')).toHaveCount(0);
        await page.getByTestId('plan-popup-expand').click();
        const comparison = page.getByTestId('plan-offer-dialog');
        const flags = comparison.getByTestId('comparison-price-flag');
        await expect(flags).toHaveCount(6); // Three selector prices and three table-column prices.
        for (const flag of await flags.all()) {
            await expect(flag).toHaveText(market.flag);
            await expect(flag).toHaveAttribute('aria-label', market.name);
        }
        const prices = comparison.getByTestId('plan-benefits-table').locator('thead th').nth(1);
        await expect(prices).toContainText(market.currency === 'INR' ? '₹18,000' : market.currency === 'GBP' ? '£18,000' : market.currency === 'USD' ? '$18,000' : market.currency === 'AED' ? 'AED' : market.currency === 'SGD' ? 'SGD' : 'MYR');
    });
}

