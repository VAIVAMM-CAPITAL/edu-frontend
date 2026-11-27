import { test, expect } from '@playwright/test';

test('signup requires an emailed OTP, preserves its proof, and sends it with the final registration', async ({ page, context }) => {
    let signup: any = null;
    const requests: any[] = [];
    await context.route('**/api/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/api/auth/providers') return route.fulfill({ json: { google: false, signupOtpRequired: true } });
        if (path === '/api/auth/me' || path === '/api/auth/refresh') return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
        if (path === '/api/auth/signup-otp/request') { requests.push(route.request().postDataJSON()); return route.fulfill({ json: { challengeId: '11111111-1111-4111-8111-111111111111', expiresAt: new Date(Date.now()+60000).toISOString(), resendAt: new Date(Date.now()+60000).toISOString() } }); }
        if (path === '/api/auth/signup-otp/verify') return route.fulfill({ json: { verificationProof: 'test-proof-from-backend', verifiedEmail: 'qa@example.com' } });
        if (path === '/api/auth/register') { signup = route.request().postDataJSON(); return route.fulfill({ json: { email: 'qa@example.com', message: 'Created', verificationRequired: false } }); }
        return route.fulfill({ json: [] });
    });
    await page.goto('/signup');
    await page.getByLabel('Full Name', { exact: true }).fill('Quality Learner');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByLabel('Email Address', { exact: true }).fill('qa@example.com');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByLabel('Email Address', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Send verification code' }).click();
    await expect(page.getByRole('button', { name: 'Resend verification code' })).toBeDisabled();
    await page.getByLabel('Email verification code', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Verify email', exact: true }).click();
    await expect(page.getByText('Email verified. Continue to create your account.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
    await page.getByLabel('Password', { exact: true }).fill('Correct-Pass1!');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await expect(page.getByLabel('Phone Number', { exact: true })).toBeFocused();
    await page.getByLabel('Phone Number', { exact: true }).fill('2025550123');
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
    await page.getByLabel('Billing Country', { exact: true }).selectOption('US');
    await page.getByLabel('Address', { exact: true }).fill('12 Authorized QA Street');
    await page.getByRole('button', { name: 'Create Account', exact: true }).click();
    await expect.poll(() => signup).not.toBeNull();
    expect(signup).toMatchObject({ email: 'qa@example.com', verificationProof: 'test-proof-from-backend', address: '12 Authorized QA Street' });
    expect(signup).not.toHaveProperty('code');
    expect(requests).toEqual([{ email: 'qa@example.com' }]);
});

test('forgot password never opens or exposes a browser reset link, even from an old server response', async ({ page, context }) => {
    await context.route('**/api/**', route => {
        if (route.request().url().includes('/auth/forgot-password')) return route.fulfill({ json: { message: 'Check your email', devResetUrl: 'http://localhost:3210/reset-password?token=must-never-be-shown' } });
        if (route.request().url().includes('/auth/me') || route.request().url().includes('/auth/refresh')) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
        return route.fulfill({ json: [] });
    });
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill('qa@example.com');
    await page.getByRole('button', { name: 'Send Reset Link' }).click();
    await expect(page.getByText('Check your email', { exact: true })).toBeVisible();
    await expect(page.getByTestId('dev-reset-link')).toHaveCount(0);
    expect(context.pages()).toHaveLength(1);
    await expect(page.locator('body')).not.toContainText('must-never-be-shown');
});
