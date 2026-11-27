import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import invoice from "../tests/fixtures/paid-invoice.json";
import { testToken } from "./support/session";

const pdfBytes = Buffer.from("%PDF-1.4\n% QA download transport payload\n%%EOF");
for (const width of [1440, 1024, 390]) {
    test(`native invoice zoom, download and print at ${width}px`, async ({ context, page, baseURL }) => {
        await page.setViewportSize({ width, height: 1000 });
        const user = { id: "invoice-qa", firstName: "QA", email: "learner@example.com", publicId: "PHNTM-QA", role: "LEARNER" as const, country: "IN" };
        await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", user.id), url: baseURL! }]);
        await context.addInitScript(user => {
            localStorage.setItem("auth-storage", JSON.stringify({ state: { user }, version: 0 }));
            (window as unknown as { invoicePrintCount: number }).invoicePrintCount = 0;
            window.print = () => { (window as unknown as { invoicePrintCount: number }).invoicePrintCount++; };
        }, user);
        let pdfRequests = 0;
        await page.route("**/api/**", route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/invoice/pdf")) { pdfRequests++; return route.fulfill({ contentType: "application/pdf", body: pdfBytes, headers: { "Content-Disposition": 'attachment; filename="Phantom-King-PK-QA-001.pdf"' } }); }
            const data = path.endsWith("/invoice") ? { invoice } : path.endsWith("/auth/me") || path.endsWith("/auth/refresh") ? user : path === "/api/cart" ? [] : path === "/api/plans" ? { data: [], currentPlan: null } : { suggestion: null, allAccess: true, data: [] };
            return route.fulfill({ json: data });
        });
        await page.goto("/learner/invoices/qa-payment");
        const paper = page.getByTestId("invoice-document");
        await expect(paper).toBeVisible();
        await expect(paper).toContainText("King's Circle plan");
        await expect(paper).toContainText("₹12,400.00");
        expect(await page.getByTestId("invoice-viewer").locator("iframe, object, embed, canvas").count()).toBe(0);
        expect(pdfRequests).toBe(0);
        const initial = (await paper.boundingBox())!.width;
        await page.getByRole("button", { name: "Zoom in", exact: true }).click();
        await expect.poll(async () => (await paper.boundingBox())!.width).toBeGreaterThan(initial);
        await page.getByRole("button", { name: "Zoom out", exact: true }).click();
        await page.getByRole("button", { name: "Fit to width", exact: true }).click();
        const fitWidth = await page.getByTestId("invoice-viewer").evaluate(element => { const css = getComputedStyle(element); return element.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight); });
        await expect.poll(async () => Math.abs((await paper.boundingBox())!.width - fitWidth)).toBeLessThan(2);
        expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
        const downloadPromise = page.waitForEvent("download");
        await page.getByRole("button", { name: "Download PDF", exact: true }).click();
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toBe("Phantom-King-PK-QA-001.pdf");
        expect(await readFile((await download.path())!)).toEqual(pdfBytes);
        expect(pdfRequests).toBe(1);
        await page.getByRole("button", { name: "Print", exact: true }).click();
        await expect.poll(() => page.evaluate(() => (window as unknown as { invoicePrintCount: number }).invoicePrintCount)).toBe(1);
        await page.screenshot({ path: test.info().outputPath(`phantom-native-invoice-${width}.png`) });
        await page.emulateMedia({ media: "print" });
        await expect(page.locator("[data-invoice-print-root]")).toBeVisible();
        await expect(page.getByRole("toolbar", { name: "Invoice actions" })).toBeHidden();
        await expect(page.getByTestId("invoice-document")).toBeHidden();
        await expect(page.locator("[data-invoice-print-root]")).toContainText("₹12,400.00");
    });
}

test("unpaid invoices do not render a document or enable export", async ({ context, page, baseURL }) => {
    const user = { id: "invoice-qa", role: "LEARNER" as const, country: "IN" };
    await context.addCookies([{ name: "pk_at", value: testToken("LEARNER", user.id), url: baseURL! }]);
    await context.addInitScript(user => localStorage.setItem("auth-storage", JSON.stringify({ state: { user }, version: 0 })), user);
    await page.route("**/api/**", route => new URL(route.request().url()).pathname.endsWith("/invoice") ? route.fulfill({ status: 404, json: { message: "Paid invoice not found" } }) : route.fulfill({ json: new URL(route.request().url()).pathname.endsWith("/auth/me") ? user : { data: [] } }));
    await page.goto("/learner/invoices/unpaid");
    await expect(page.getByText("No paid invoice was found", { exact: false })).toBeVisible();
    await expect(page.getByTestId("invoice-document")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Download PDF", exact: true })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Print", exact: true })).toBeDisabled();
});
