import { test, expect } from '@playwright/test';
test('reset page displays brand, password visibility controls and enforces strength', async ({ page }) => {
 await page.route('**/api/auth/reset-password/check', route => route.fulfill({ json: { valid: true, secondsRemaining: 300 } }));
 let submitted = false;
 await page.route('**/api/auth/reset-password', route => { submitted = true; return route.fulfill({ json: { message: 'Password reset successful' } }); });
 await page.goto('/reset-password?token=presentation-test-token');
 await expect(page.getByText('PHANTOM KING', { exact: true })).toBeVisible();
 await expect(page.locator('img[src*="phantom-king-crown"]')).toBeVisible();
 await expect(page.getByRole('button', { name: 'Show password', exact: true })).toHaveCount(2);
 await page.getByLabel('New password', { exact: true }).fill('weak');
 await page.getByLabel('Confirm new password', { exact: true }).fill('weak');
 await page.getByRole('button', { name: 'Set new password' }).click();
 await expect(page.getByText('Password must be at least 8 characters long')).toBeVisible();
 expect(submitted).toBe(false);
 await page.getByRole('button', { name: 'Show password', exact: true }).first().click();
 await expect(page.getByLabel('New password', { exact: true })).toHaveAttribute('type', 'text');
 await page.screenshot({ path: '/tmp/phantom-reset-password-verified.png' });
});
