import { expect, test } from '@playwright/test';
import { testToken } from './support/session';
for (const country of ['IN', 'GB']) {
    test(`billing profile saves address and conditional state for ${country}`, async ({ context, page, baseURL }) => {
        const user = { id: 'billing-location-qa', role: 'LEARNER', firstName: 'QA', lastName: 'Learner', email: 'qa@example.com', phone: '+919876543210', country, state: country === 'IN' ? 'Telangana' : null, address: '12 Original Example Road', emailVerified: false };
        await context.addCookies([{ name: 'pk_at', value: testToken('LEARNER', user.id), url: baseURL! }]);
        await context.addInitScript(user => localStorage.setItem('auth-storage', JSON.stringify({ state: { user }, version: 0 })), user);
        let body: Record<string, unknown> | null = null;
        await page.route('**/api/**', route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith('/auth/profile')) { body = route.request().postDataJSON(); return route.fulfill({ json: { ...user, ...body } }); }
            if (path.endsWith('/auth/me') || path.endsWith('/auth/refresh')) return route.fulfill({ json: user });
            if (path.endsWith('/auth/sessions')) return route.fulfill({ json: [] });
            if (path.endsWith('/plans/suggestion')) return route.fulfill({ json: { suggestion: null } });
            return route.fulfill({ json: { data: [] } });
        });
        await page.goto('/learner/settings');
        const state = page.getByRole('combobox', { name: 'State / Union Territory', exact: true });
        if (country === 'IN') {
            await expect(state).toHaveValue('Telangana');
            await state.selectOption('Karnataka');
            await expect(state.locator('option')).toHaveCount(37);
        } else await expect(state).toHaveCount(0);
        await page.getByRole('textbox', { name: 'Address', exact: true }).fill('34 Updated Example Road');
        await page.getByRole('button', { name: 'Save profile', exact: true }).click();
        await expect.poll(() => body).toMatchObject({ address: '34 Updated Example Road' });
        if (country === 'IN') expect(body).toMatchObject({ state: 'Karnataka' });
        else expect(body).not.toHaveProperty('state');
        expect(body).not.toHaveProperty('country'); // Country remains locked.
        await expect(page.getByRole('button', { name: 'Save profile', exact: true })).toBeDisabled();
    });
}
