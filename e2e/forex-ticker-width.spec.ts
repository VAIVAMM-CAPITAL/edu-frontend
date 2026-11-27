import { expect, test } from '@playwright/test';

for (const width of [390, 1440, 2560]) {
    test(`ticker fills the available width after TradingView rewrites its container at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        // Reproduce the vendor's inline width assignment without depending on market-data network access.
        await page.route('https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js', route => route.fulfill({
            contentType: 'application/javascript',
            body: `(()=>{const host=document.currentScript.parentElement;host.style.width='100%';host.style.height='84px';const frame=document.createElement('iframe');frame.style.cssText='width:100%;height:100%;display:block;border:0';host.appendChild(frame);})();`,
        }));
        await page.goto('/');
        const ticker = page.getByTestId('forex-ticker');
        const frame = ticker.locator('iframe');
        await expect(frame).toBeVisible();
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
