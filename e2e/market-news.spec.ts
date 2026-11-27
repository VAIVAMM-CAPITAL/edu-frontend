import { expect, test, type Page, type Route } from "@playwright/test";
import { signIn } from "./support/session";

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

const news = (stale = false) => ({
    fetchedAt: minutesAgo(stale ? 45 : 3),
    stale,
    stories: [
        { title: "Why is the US Dollar shrugging off warnings against Fed overtightening?", summary: "The US Dollar is holding firm as rebounding US equity futures offset concerns over potential Federal Reserve overtightening.", source: "FXStreet", publishedAt: minutesAgo(12), url: "https://www.fxstreet.com/news/usd-1139" },
        { title: "Dollar grips 20-month peak as AI revival rekindles Fed rate wagers", summary: "", source: "Investing.com", publishedAt: minutesAgo(85), url: "https://www.investing.com/news/forex-news/dollar-5046950" },
        { title: "German Ifo survey hints at a recovery in November", summary: "Germany November Ifo business climate index 90.6 vs 90.5 expected. Prior 90.2; revised to 90.1.", source: "investingLive", publishedAt: minutesAgo(150), url: "https://investinglive.com/news/german-ifo/" },
    ],
});

async function serveNews(page: Page, handler: (route: Route) => Promise<void> | void) {
    await page.route("**/news/top", handler);
}

test.describe("market news page", () => {
    test("opens for signed-in learners too, without a redirect", async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
        const learner = { id: "user-learner-1", email: "learner@example.com", firstName: "Test", lastName: "Learner", role: "LEARNER", country: "IN", publicId: "PHNTM-QA" };
        await page.route("**/api/**", (route) => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: learner });
            if (path.endsWith("/news/top")) return route.fulfill({ json: news() });
            return route.fulfill({ json: { data: [] } });
        });
        await page.goto("/news");
        await expect(page).toHaveURL(/\/news$/);
        await expect(page.getByTestId("news-story")).toHaveCount(3);
    });

    test("shows the three stories as cards that open the publisher's article", async ({ page }) => {
        await serveNews(page, (route) => route.fulfill({ json: news() }));
        await page.goto("/news");
        const cards = page.getByTestId("news-story");
        await expect(cards).toHaveCount(3);
        await expect(cards.nth(0)).toContainText("FXStreet");
        await expect(cards.nth(0)).toContainText("12 min ago");
        await expect(cards.nth(0)).toContainText("Read on FXStreet");
        await expect(cards.nth(1)).toContainText("1 h ago");
        await expect(cards.nth(0)).toHaveAttribute("href", "https://www.fxstreet.com/news/usd-1139");
        await expect(cards.nth(0)).toHaveAttribute("target", "_blank");
        await expect(cards.nth(0)).toHaveAttribute("rel", /noopener/);
        await expect(page.getByRole("heading", { level: 2, name: /German Ifo survey/ })).toBeVisible();
        await expect(page.getByTestId("news-updated")).toContainText("refreshes every 20 minutes");
    });

    test("shows loading skeletons until the stories arrive", async ({ page }) => {
        let release: () => void = () => undefined;
        const gate = new Promise<void>((resolve) => { release = resolve; });
        await serveNews(page, async (route) => { await gate; await route.fulfill({ json: news() }); });
        await page.goto("/news");
        await expect(page.getByTestId("news-skeleton")).toHaveCount(3);
        await expect(page.getByRole("status").filter({ hasText: "Loading market news" })).toBeAttached();
        release();
        await expect(page.getByTestId("news-story")).toHaveCount(3);
        await expect(page.getByTestId("news-skeleton")).toHaveCount(0);
    });

    test("shows a calm fallback when the sources are unreachable, and recovers on retry", async ({ page }) => {
        let up = false;
        await serveNews(page, (route) => (up ? route.fulfill({ json: news() }) : route.fulfill({ status: 503, json: { message: "Market news is temporarily unavailable." } })));
        await page.goto("/news");
        const fallback = page.getByTestId("news-unavailable");
        await expect(fallback).toBeVisible({ timeout: 15_000 });
        await expect(fallback).toContainText("Market news is taking a short break");
        up = true;
        await fallback.getByRole("button", { name: "Try again" }).click();
        await expect(page.getByTestId("news-story")).toHaveCount(3);
    });

    test("says so when it is showing the last good stories", async ({ page }) => {
        await serveNews(page, (route) => route.fulfill({ json: news(true) }));
        await page.goto("/news");
        await expect(page.getByTestId("news-updated")).toContainText("Showing the latest stories we have");
    });

    test("is linked from the public header", async ({ page }) => {
        await serveNews(page, (route) => route.fulfill({ json: news() }));
        await page.goto("/about");
        await page.getByRole("link", { name: "Market news" }).first().click();
        await expect(page).toHaveURL(/\/news$/);
        await expect(page.getByTestId("news-story")).toHaveCount(3);
    });
});
