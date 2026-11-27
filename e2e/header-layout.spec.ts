import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { mockApi } from "./support/api";
import { LEARNER_ID, signIn } from "./support/session";

/**
 * The headers must never overlap, crowd, wrap or clip, at any width.
 * Checked from 320 to 1920px every 40px, plus each side of every breakpoint,
 * with the longest country name (United Arab Emirates) and in both themes.
 * Adding a header link that does not fit fails here, not in front of users.
 */
const WIDTHS = [...new Set([...Array.from({ length: 41 }, (_, index) => 320 + index * 40), 639, 640, 767, 768, 1023, 1024, 1279, 1280, 1439, 1440])].sort((a, b) => a - b);
const MIN_GAP = 6;

const learner = { id: LEARNER_ID, userId: LEARNER_ID, email: "learner@example.com", firstName: "Test", lastName: "Learner", role: "LEARNER", country: "AE", publicId: "PHNTM-QA", isEmailVerified: true };

async function setUp(context: BrowserContext, page: Page, baseURL: string, theme: "light" | "dark", signedIn: boolean) {
    await context.addCookies([{ name: "pk_market", value: "AE", url: baseURL }]);
    await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
    await page.route("**/news/top", (route) => route.fulfill({ status: 503, json: {} }));
    if (!signedIn) return;
    await signIn({ context, page, baseURL, role: "LEARNER" });
    await mockApi(page);
    await page.route("**/api/**", (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: learner });
        return route.fallback();
    });
}

/** Problems in the header row: overlaps, gaps under MIN_GAP, wrapped or clipped labels, anything off screen. */
function measure({ selector, minGap }: { selector: string; minGap: number }) {
    const bar = document.querySelector<HTMLElement>(selector);
    if (!bar) return [`${selector} not found`];
    const row = bar.querySelector<HTMLElement>(":scope > div") ?? bar;
    const problems: string[] = [];
    if (row.scrollWidth > row.clientWidth + 1) problems.push(`row overflows by ${row.scrollWidth - row.clientWidth}px`);
    if (document.documentElement.scrollWidth > window.innerWidth + 1) problems.push("page scrolls sideways");
    const shown = (element: Element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== "hidden";
    };
    const controls = [...row.querySelectorAll<HTMLElement>("a, button, [role=combobox]")].filter(shown);
    const leaves = controls.filter((element) => !controls.some((other) => other !== element && element.contains(other)));
    const label = (element: HTMLElement) => (element.innerText || element.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 24);
    leaves.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    for (let index = 0; index + 1 < leaves.length; index++) {
        const gap = Math.round(leaves[index + 1].getBoundingClientRect().left - leaves[index].getBoundingClientRect().right);
        if (gap < minGap) problems.push(`${gap < 0 ? "overlap" : "too close"} (${gap}px): "${label(leaves[index])}" / "${label(leaves[index + 1])}"`);
    }
    for (const element of leaves) {
        const rect = element.getBoundingClientRect();
        if (rect.left < 0 || rect.right > window.innerWidth) problems.push(`off screen: "${label(element)}"`);
        if (element.scrollWidth > element.clientWidth + 1) problems.push(`clipped: "${label(element)}"`);
        // Visible text on more than one line (the logo's two-line lockup is by design).
        if (element.closest("[aria-label$='home'], [aria-label*='my dashboard']")) continue;
        // Only text a person can see: screen-reader-only text sits in a 1px clipped box.
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const tops = new Set<number>();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const parent = node.parentElement;
            if (!node.textContent?.trim() || !parent || parent.getBoundingClientRect().width <= 2 || !shown(parent)) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const line of range.getClientRects()) if (line.width > 1 && line.height > 4) tops.add(Math.round(line.top / 4));
        }
        if (tops.size > 1) problems.push(`wraps: "${label(element)}"`);
    }
    return problems;
}

async function sweep(page: Page, path: string, selector: string) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(path);
    await expect(page.locator(selector).first()).toBeVisible();
    // The dev-only Next.js badge floats over the header corner; it is not part of the site.
    await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
    const failures: string[] = [];
    for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(60);
        const problems = await page.evaluate(measure, { selector, minGap: MIN_GAP });
        if (problems.length) failures.push(`${width}px: ${problems.join("; ")}`);
    }
    expect(failures, failures.join("\n")).toEqual([]);
}

for (const theme of ["light", "dark"] as const) {
    test.describe(`header layout (${theme})`, () => {
        test("public header, signed out", async ({ context, page, baseURL }) => {
            await setUp(context, page, baseURL!, theme, false);
            await sweep(page, "/about", "nav[aria-label=Primary]");
        });

        test("public header on the homepage, signed out", async ({ context, page, baseURL }) => {
            await setUp(context, page, baseURL!, theme, false);
            await sweep(page, "/", "nav[aria-label=Primary]");
        });

        test("public header, signed in", async ({ context, page, baseURL }) => {
            await setUp(context, page, baseURL!, theme, true);
            await sweep(page, "/about", "nav[aria-label=Primary]");
        });

        test("learner header", async ({ context, page, baseURL }) => {
            await setUp(context, page, baseURL!, theme, true);
            await sweep(page, "/learner/settings", "header");
        });

        test("learner header on a deep page (with the Back button)", async ({ context, page, baseURL }) => {
            await setUp(context, page, baseURL!, theme, true);
            await sweep(page, "/learner/invoices/qa-payment", "header");
        });
    });
}
