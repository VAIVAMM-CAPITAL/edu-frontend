import { expect, test } from '@playwright/test';

for (const width of [390, 1440, 2560]) {
    test(`ticker iframe fills the available width at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        // No market-data network access: serve a blank widget document.
        await page.route('https://www.tradingview-widget.com/**', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>ticker</title>' }));
        await page.goto('/');
        const ticker = page.getByTestId('forex-ticker');
        const frame = ticker.locator('iframe');
        await expect(frame).toBeVisible();
        await expect(frame).toHaveAttribute('sandbox', /allow-scripts/);
        expect(await frame.getAttribute('src')).toMatch(/^https:\/\/www\.tradingview-widget\.com\/embed-widget\/ticker-tape\/\?locale=en#/);
        // The vendor loader script is no longer injected into our page.
        expect(await page.locator('script[src*="tradingview"]').count()).toBe(0);
        for (const dark of [false, true]) {
            await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), dark);
            const trackBox = (await page.getByTestId('forex-ticker-track').boundingBox())!;
            const frameBox = (await frame.boundingBox())!;
            const tickerBox = (await ticker.boundingBox())!;
            expect(Math.abs(tickerBox.width - width)).toBeLessThan(1);
            expect(Math.abs(frameBox.x - trackBox.x)).toBeLessThan(1);
            expect(Math.abs(frameBox.width - trackBox.width)).toBeLessThan(1);
            expect(Math.abs(frameBox.x + frameBox.width - width)).toBeLessThan(1);
            expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        }
    });
}
