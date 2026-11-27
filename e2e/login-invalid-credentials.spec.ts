import { test, expect } from '@playwright/test';
test('invalid credentials stay on the login form without a developer error overlay', async ({ page }) => {
 await page.route('**/api/**', route => {
  const path = new URL(route.request().url()).pathname;
  if (path.endsWith('/auth/login')) return route.fulfill({ status: 401, json: { message: 'Invalid credentials' } });
  if (path.endsWith('/auth/me') || path.endsWith('/auth/refresh')) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
  return route.fulfill({ json: {} });
 });
 const errors: string[] = [];
 page.on('console', message => { if(message.type() === 'error') errors.push(message.text()); });
 await page.goto('/login');
 await page.getByLabel('Email Address', { exact: true }).fill('test@example.com');
 await page.getByLabel('Password', { exact: true }).fill('Wrong-Pass1!');
 await page.getByRole('button', { name: /sign in/i, exact: true }).click();
 await expect(page.getByRole('alert').filter({ hasText: 'Invalid credentials' })).toBeVisible();
 await expect(page).toHaveURL(/\/login/);
 expect(errors.some(error => error.includes('Invalid credentials'))).toBe(false);
});
