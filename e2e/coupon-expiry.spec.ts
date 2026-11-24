import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { testToken } from "./support/session";

/** A coupon that ends a few seconds after the page opens. The server answers are simulated. */
const learner = { id: "expiry-qa", firstName: "QA", email: "learner@example.com", publicId: "PHNTM-QA", role: "LEARNER" as const, country: "IN" };

async function signIn(context: BrowserContext, baseURL: string) {
    await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", learner.id), url: baseURL }]);
    await context.addInitScript((value) => {
        localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 }));
        localStorage.setItem("pk-learner-tour:v1:" + value.id, "skipped");
    }, learner);
}

const endsIn = (ms: number) => new Date(Date.now() + ms).toISOString();

test("plan payment page: a coupon that ends while the page is open is dropped and never paid for", async ({ context, page, baseURL }) => {
    await signIn(context, baseURL!);
    const ends = Date.now() + 4000;
    let checkouts = 0;
    await page.route("**/api/**", (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname.replace(/^\/api/, "");
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: learner });
        if (path.endsWith("/quote")) {
            const live = Date.now() < ends;
            const coupon = url.searchParams.get("coupon");
            return route.fulfill({ json: {
                plan: { planId: "plan-phantom-trader", name: "Phantom Trader", tier: 1, tagline: null, features: [], includesAllModules: false, modules: [], videoCount: 66 },
                currentPlan: null, currency: "INR", price: "20000.00", upgradeCredit: "0.00", amountBeforeCoupon: "20000.00",
                coupon: coupon ? (live ? { valid: true, couponCode: coupon, discountType: "PERCENTAGE", discountValue: "25.00", discountAmount: "5000.00", finalAmount: "15000.00", endsAt: new Date(ends).toISOString() } : { valid: false, couponCode: coupon, discountAmount: "0.00", finalAmount: "20000.00", message: "This coupon has expired." }) : null,
                amountDue: coupon && live ? "15000.00" : "20000.00",
            } });
        }
        if (path.startsWith("/payments/plans/")) { checkouts += 1; return route.fulfill({ status: 400, json: { message: "should not be called" } }); }
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: path === "/cart" ? [] : { data: [] } });
    });
    await page.goto("/learner/plan-payment/plan-phantom-trader?coupon=CKRM25");
    await expect(page.getByTestId("plan-amount-due")).toHaveText("₹15,000.00");
    // At the coupon's end the page asks again on its own and shows the full price.
    await expect(page.getByTestId("plan-amount-due")).toHaveText("₹20,000.00", { timeout: 8000 });
    await expect(page.getByText("CKRM25: This coupon has expired.").first()).toBeVisible();
    // The rejected code is removed; Pay now starts an undiscounted checkout.
    await page.getByTestId("plan-pay").click();
    await expect.poll(() => checkouts).toBe(1);
    await expect(page).not.toHaveURL(/coupon=/);
});

test("cart: a coupon that has ended is removed before payment starts", async ({ context, page, baseURL }) => {
    await signIn(context, baseURL!);
    const ends = Date.now() + 4000;
    let payments = 0;
    const item = { cartItemId: "ci-1", userId: learner.id, courseId: "m1", itemType: "COURSE", price: "3500.00", currency: "INR", purchasable: true, course: { title: "Basic Risk Management" } };
    await page.route("**/api/**", async (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: learner });
        if (path === "/cart") return route.fulfill({ json: [item] });
        if (path === "/coupons/validate-bulk") {
            const live = Date.now() < ends;
            return route.fulfill({ json: live
                ? { valid: true, couponCode: "MOD10", endsAt: new Date(ends).toISOString(), discountType: "PERCENTAGE", discountValue: "10.00", appliedCount: 1, totalItems: 1, totals: { originalAmount: "3500.00", discountAmount: "350.00", finalAmount: "3150.00", currency: "INR" }, items: [], message: "Coupon applied to 1 item(s)" }
                : { valid: false, couponCode: "MOD10", appliedCount: 0, totalItems: 1, totals: { originalAmount: "0.00", discountAmount: "0.00", finalAmount: "0.00", currency: "INR" }, items: [], message: "This coupon has expired." } });
        }
        if (path.startsWith("/payments")) { payments += 1; return route.fulfill({ status: 400, json: { message: "should not be called" } }); }
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: { data: [] } });
    });
    await page.goto("/learner/cart");
    await page.getByLabel("Have a coupon?").fill("MOD10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText("You saved").first()).toBeVisible();
    await page.waitForTimeout(Math.max(0, ends - Date.now()) + 300);
    await page.getByRole("button", { name: /Continue to payment/ }).click();
    await expect(page.getByText("MOD10: This coupon has expired. It has been removed from your order.").first()).toBeVisible();
    await expect(page.getByText("You saved")).toHaveCount(0);
    expect(payments).toBe(0);
});
