import { expect, test, type BrowserContext } from '@playwright/test';
import { testToken } from './support/session';
const learner = { id: 'coupon-limit-qa', role: 'LEARNER', firstName: 'QA', email: 'qa@example.com', country: 'IN' };
async function signIn(context: BrowserContext, baseURL: string) {
    await context.addCookies([{ name: 'pk_at', value: testToken('LEARNER', learner.id), url: baseURL }]);
    await context.addInitScript(user => {
        localStorage.setItem('auth-storage', JSON.stringify({ state: { user }, version: 0 }));
        const qaWindow = window as unknown as { __opened: number[]; Razorpay: unknown };
        qaWindow.__opened = [];
        qaWindow.Razorpay = class {
            constructor(private options: { amount: number; modal: { ondismiss: () => void } }) {}
            on() {}
            open() { qaWindow.__opened.push(this.options.amount); this.options.modal.ondismiss(); }
        };
    }, learner);
}
const quote = (code: string | null, valid: boolean, reason = 'This coupon has expired.', credit = 0) => {
    const due = 100000 - credit;
    return {
        plan: { planId: 'plan-elite-circle', name: 'Elite Circle', tier: 3, features: [], tagline: null, includesAllModules: true, modules: [], videoCount: 137 },
        currentPlan: credit ? { name: "King's Circle" } : null, currency: 'INR', price: '100000.00', upgradeCredit: credit.toFixed(2), amountBeforeCoupon: due.toFixed(2), amountDue: (code && valid ? due * .88 : due).toFixed(2),
        coupon: code ? valid ? { valid: true, couponCode: code, discountType: 'PERCENTAGE', discountValue: '12', discountAmount: (due * .12).toFixed(2), finalAmount: (due * .88).toFixed(2) } : { valid: false, couponCode: code, discountAmount: '0.00', finalAmount: due.toFixed(2), message: reason } : null,
    };
};
const order = (amount: number) => ({ paymentId: 'qa-payment', gateway: 'RAZORPAY', amount: (amount / 100).toFixed(2), currency: 'INR', razorpay: { keyId: 'rzp_test_qa', orderId: 'qa-order', amount, currency: 'INR', name: 'Phantom King', description: 'Elite Circle' } });
for (const [reason, credit] of [
    ['This coupon has expired for your account: you have used it the maximum number of times.', 0],
    ['This coupon has expired.', 0],
    ['This coupon has expired for your account: you have used it the maximum number of times.', 60000],
] as const) {
    test(`rejected coupon permits checkout without discount (${credit} credit, ${reason})`, async ({ context, page, baseURL }) => {
        await signIn(context, baseURL!);
        const bodies: Record<string, unknown>[] = [];
        await page.route('**/api/**', route => {
            const url = new URL(route.request().url());
            if (url.pathname.endsWith('/quote')) return route.fulfill({ json: quote(url.searchParams.get('coupon'), false, reason, credit) });
            if (url.pathname.startsWith('/api/payments/plans/')) { bodies.push(route.request().postDataJSON()); return route.fulfill({ json: order((100000 - credit) * 100) }); }
            if (url.pathname.endsWith('/auth/me') || url.pathname.endsWith('/auth/refresh')) return route.fulfill({ json: learner });
            if (url.pathname === '/api/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
            return route.fulfill({ json: [] });
        });
        await page.goto('/learner/plan-payment/plan-elite-circle?coupon=VCNT12&source=qa');
        await expect(page.getByTestId('plan-amount-due')).toHaveText(credit ? '₹40,000.00' : '₹1,00,000.00');
        await expect(page.locator('#plan-coupon-notice')).toContainText('It has been removed');
        await expect(page).not.toHaveURL(/coupon=/);
        expect(page.url()).toContain('source=qa');
        await page.getByTestId('plan-pay').click();
        await expect.poll(() => bodies.length).toBe(1);
        expect(bodies[0]).not.toHaveProperty('couponCode');
        expect(await page.evaluate(() => (window as unknown as { __opened: number[] }).__opened)).toEqual([(100000 - credit) * 100]);
        await expect(page.getByTestId('plan-payment-summary')).not.toContainText('Remove it or try another code');
    });
}

test('coupon expires during Pay: reviews the new amount before opening a full-price gateway', async ({ context, page, baseURL }) => {
    await signIn(context, baseURL!);
    let valid = true;
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/quote')) return route.fulfill({ json: quote(url.searchParams.get('coupon'), valid) });
        if (url.pathname.startsWith('/api/payments/plans/')) { bodies.push(route.request().postDataJSON()); return route.fulfill({ json: order(10000000) }); }
        if (url.pathname.endsWith('/auth/me') || url.pathname.endsWith('/auth/refresh')) return route.fulfill({ json: learner });
        if (url.pathname === '/api/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: [] });
    });
    await page.goto('/learner/plan-payment/plan-elite-circle?coupon=VCNT12');
    await expect(page.getByTestId('plan-amount-due')).toHaveText('₹88,000.00');
    valid = false;
    await page.getByTestId('plan-pay').click();
    await expect(page.getByTestId('plan-amount-due')).toHaveText('₹1,00,000.00');
    await expect(page.locator('#plan-coupon-notice')).toContainText('removed');
    expect(bodies).toHaveLength(0);
    await page.getByTestId('plan-pay').click();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0]).not.toHaveProperty('couponCode');
    expect(await page.evaluate(() => (window as unknown as { __opened: number[] }).__opened)).toEqual([10000000]);
});

test('a manually rejected code can be replaced with a valid coupon', async ({ context, page, baseURL }) => {
    await signIn(context, baseURL!);
    let body: Record<string, unknown> | null = null;
    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/quote')) return route.fulfill({ json: quote(url.searchParams.get('coupon'), url.searchParams.get('coupon') === 'GOOD12') });
        if (url.pathname.startsWith('/api/payments/plans/')) { body = route.request().postDataJSON(); return route.fulfill({ json: order(8800000) }); }
        if (url.pathname.endsWith('/auth/me') || url.pathname.endsWith('/auth/refresh')) return route.fulfill({ json: learner });
        if (url.pathname === '/api/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: [] });
    });
    await page.goto('/learner/plan-payment/plan-elite-circle');
    await page.getByLabel('Have a coupon?').fill('USED12');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.locator('#plan-coupon-notice')).toContainText('removed');
    await page.getByLabel('Have a coupon?').fill('GOOD12');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByTestId('plan-amount-due')).toHaveText('₹88,000.00');
    await expect(page.locator('#plan-coupon-notice')).toHaveCount(0);
    await page.getByTestId('plan-pay').click();
    await expect.poll(() => body).toMatchObject({ couponCode: 'GOOD12' });
});
