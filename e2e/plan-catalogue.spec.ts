import { expect, test } from '@playwright/test';
import { testToken } from './support/session';

const section = (sectionId: string, title: string, duration: number) => ({ sectionId, title, videos: [{ lessonId: `video-${sectionId}`, title: `${title} video`, duration }] });
const moduleRow = (courseId: string, title: string, sections: ReturnType<typeof section>[]) => ({
    courseId, title, slug: courseId, sections, description: null, thumbnail: null, price: '100', currency: 'INR', purchasable: true, categoryId: 'old-academy', category: { id: 'old-academy', name: 'Gold Academy' },
    videoCount: sections.reduce((sum, item) => sum + item.videos.length, 0), duration: sections.reduce((sum, item) => sum + item.videos.reduce((s, video) => s + video.duration, 0), 0),
});
const library = [moduleRow('forex', 'Introduction to Forex', [section('foundation', 'Foundations', 60), section('advanced', 'Advanced', 120)]), moduleRow('gold', 'Order Blocks and Gold Today', [section('gold-1', 'Gold Today', 90)]), moduleRow('empty', 'Empty placeholder module', [])];
const makePlan = (planId: string, name: string, tier: number, modules: { courseId: string; title: string; videoCount: number; sectionIds: string[]; complete?: boolean }[], includesAllModules = false) => ({ planId, name, tier, modules, includesAllModules, slug: planId, features: [], tagline: '', price: '100', currency: 'INR', owned: false, canBuy: true, purchasable: true, videoCount: modules.reduce((sum, item) => sum + item.videoCount, 0) });
const plans = [
    makePlan('trader', 'Phantom Trader', 1, [{ courseId: 'forex', title: 'Introduction to Forex', videoCount: 1, sectionIds: ['foundation'], complete: false }]),
    makePlan('kings', "King's Circle", 2, [{ courseId: 'forex', title: 'Introduction to Forex', videoCount: 2, sectionIds: ['foundation', 'advanced'] }, { courseId: 'gold', title: 'Order Blocks and Gold Today', videoCount: 1, sectionIds: ['gold-1'] }]),
    makePlan('elite', 'Elite Circle', 3, [], true),
];
for (const signedIn of [false, true]) {
    test(`plan filtering respects partial submodules; empty modules show as coming soon only in the public catalogue (${signedIn ? 'learner' : 'public'})`, async ({ context, page, baseURL }) => {
        const user = { id: 'plan-browse-qa', role: 'LEARNER', firstName: 'QA', email: 'qa@example.com', country: 'IN' };
        if (signedIn) {
            await context.addCookies([{ name: 'pk_at', value: testToken('LEARNER', user.id), url: baseURL! }]);
            await context.addInitScript(value => localStorage.setItem('auth-storage', JSON.stringify({ state: { user: value }, version: 0 })), user);
        }
        await page.route('**/api/**', route => {
            const path = new URL(route.request().url()).pathname;
            if (path === '/api/plans') return route.fulfill({ json: { data: plans, currentPlan: null, market: 'IN', currency: 'INR' } });
            if (path === '/api/plans/suggestion') return route.fulfill({ json: { suggestion: null } });
            if (path === '/api/courses/video-library') return route.fulfill({ json: { data: library, totalVideos: 3 } });
            if (path.endsWith('/auth/me') || path.endsWith('/auth/refresh')) return route.fulfill({ json: user });
            return route.fulfill({ json: [] });
        });
        await page.goto(signedIn ? '/learner/courses' : '/courses');
        const browser = page.getByTestId('plan-library-browser');
        const videoLibrary = page.getByTestId('video-library');
        await expect(browser.getByRole('combobox', { name: 'Filter by plan' })).toHaveText('All plans');
        if (signedIn) {
            await expect(videoLibrary).toContainText('3 videos in 2 modules');
            await expect(browser).not.toContainText('Empty placeholder module');
        } else {
            await expect(videoLibrary).toContainText('3 videos in 3 modules');
            const upcoming = videoLibrary.getByTestId('module-card').filter({ hasText: 'Empty placeholder module' });
            await expect(upcoming).toContainText('Coming soon');
            await expect(upcoming).toContainText('Videos coming soon');
            await expect(upcoming).not.toContainText('One-time payment');
        }
        await expect(page.getByRole('combobox', { name: /category/i })).toHaveCount(0);
        const selectPlan = async (name: string) => {
            await browser.getByRole('combobox', { name: 'Filter by plan' }).click();
            await page.getByRole('option', { name, exact: true }).click();
        };
        await selectPlan('Phantom Trader');
        await expect(videoLibrary).toContainText('1 matching video in 1 module');
        await expect(videoLibrary).not.toContainText('Order Blocks and Gold Today');
        await expect(videoLibrary).toContainText('1 videos'); // Card totals use the selected plan's scope.
        await videoLibrary.getByRole('button', { name: 'Curriculum', exact: true }).click();
        await videoLibrary.getByRole('button', { name: 'Open Introduction to Forex', exact: true }).click();
        await expect(videoLibrary).toContainText('Foundations');
        await expect(videoLibrary).not.toContainText('Advanced');
        await selectPlan("King's Circle");
        await expect(videoLibrary).toContainText('3 matching videos in 2 modules');
        await expect(videoLibrary).toContainText('Advanced');
        await selectPlan('Elite Circle');
        await expect(videoLibrary).toContainText('3 matching videos in 2 modules');
        await expect(videoLibrary).not.toContainText('Empty placeholder module');
        if (signedIn) {
            await page.setViewportSize({ width: 390, height: 844 });
            await expect(browser.getByRole('combobox', { name: 'Filter by plan' })).toBeVisible();
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
            await page.screenshot({ path: test.info().outputPath('phantom-plan-catalogue-mobile.png') });
        }
    });
}

test('the landing page lists modules with videos first and upcoming modules as coming soon', async ({ page }) => {
    const requested: string[] = [];
    await page.route('**/api/**', route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/api/courses/video-library') {
            requested.push(url.search);
            return route.fulfill({ json: { data: [library[2], library[1], library[0]], totalVideos: 3 } });
        }
        if (url.pathname === '/api/plans') return route.fulfill({ json: { data: plans, currentPlan: null, market: 'IN', currency: 'INR' } });
        if (url.pathname.endsWith('/auth/me') || url.pathname.endsWith('/auth/refresh')) return route.fulfill({ status: 401, json: {} });
        return route.fulfill({ json: [] });
    });
    await page.goto('/');
    const cards = page.locator('#chapter-courses').getByTestId('module-card');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('Introduction to Forex');
    await expect(cards.nth(1)).toContainText('Order Blocks and Gold Today');
    await expect(cards.nth(2)).toContainText('Empty placeholder module');
    await expect(cards.nth(2)).toContainText('Videos coming soon');
    await expect(cards.nth(2)).not.toContainText('One-time payment');
    await expect(cards.nth(0)).toContainText('One-time payment');
    expect(requested).toContain('?includeUpcoming=true');
});
