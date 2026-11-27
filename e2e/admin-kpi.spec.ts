import { expect, test, type Page } from "@playwright/test";
import { testToken } from "./support/session";

const admin = { id: "admin-qa", firstName: "Ada", email: "admin@example.com", publicId: "PHNTM-ADM", role: "PLATFORM_ADMIN" as const, country: "IN" };

/** "2026-11" for the current month in India time, as the dashboard uses. */
const thisMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date()).slice(0, 7);

function daily(month: string, market: string) {
    const [year, m] = month.split("-").map(Number);
    const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
    const india = market === "ALL" || market === "IN";
    const days = Array.from({ length: count }, (_, index) => {
        const date = `${month}-${String(index + 1).padStart(2, "0")}`;
        const payments = india && index === 16 ? 3 : india && index === 19 ? 1 : market === "AE" && index === 16 ? 2 : 0;
        return { date, payments, amountInr: payments ? (payments * 10000).toFixed(2) : "0.00", future: false };
    });
    const total = days.reduce((sum, day) => sum + day.payments, 0);
    return { month, market, timeZone: "Asia/Kolkata", days, totals: { payments: total, amountInr: (total * 10000).toFixed(2) }, unconverted: [] };
}

async function open(page: Page, baseURL: string, requests: string[] = []) {
    await page.context().addCookies([{ name: "pk_at", value: testToken("PLATFORM_ADMIN", admin.id), url: baseURL }]);
    await page.context().addInitScript((value) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user: value }, version: 0 })), admin);
    await page.route("**/api/**", (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname.replace(/^\/api/, "");
        requests.push(`${path}${url.search}`);
        const q = (name: string) => url.searchParams.get(name) ?? "";
        if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: admin });
        if (path === "/analytics/platform") return route.fulfill({ json: { totalUsers: 8, totalCourses: 6, totalEnrollments: 21 } });
        if (path === "/analytics/kpi/daily-payments") return route.fulfill({ json: daily(q("month"), q("market")) });
        if (path === "/analytics/kpi/monthly-payments") {
            const months = Array.from({ length: 12 }, (_, index) => ({ month: `${q("year")}-${String(index + 1).padStart(2, "0")}`, payments: index === 10 ? 10 : 0, amountInr: index === 10 ? "123973.21" : "0.00" }));
            return route.fulfill({ json: { year: Number(q("year")), market: q("market"), timeZone: "Asia/Kolkata", months, totals: { payments: 10, amountInr: "123973.21" }, unconverted: [] } });
        }
        if (path === "/analytics/kpi/revenue") {
            const base = { market: "ALL", payments: 10, rateSource: "ECB reference rate (frankfurter.dev)", timeZone: "Asia/Kolkata",
                byCurrency: [{ currency: "AED", amount: "173.00", amountInr: "4473.21", payments: 3, fullyConverted: true }, { currency: "INR", amount: "119500.00", amountInr: "119500.00", payments: 7, fullyConverted: true }],
                unconverted: q("period") === "year" ? [] : [{ currency: "USD", amount: "10.00", payments: 1 }] };
            if (q("period") === "year") {
                const months = Array.from({ length: 12 }, (_, index) => ({ month: `${q("value")}-${String(index + 1).padStart(2, "0")}`, payments: index === 10 ? 10 : 0, amountInr: index === 10 ? "123973.21" : "0.00" }));
                return route.fulfill({ json: { ...base, period: "year", value: q("value"), totalInr: "123973.21", months } });
            }
            return route.fulfill({ json: { ...base, period: "month", value: q("value"), totalInr: "123973.21" } });
        }
        if (path === "/analytics/kpi/plan-members") {
            return route.fulfill({ json: { plans: [{ planId: "p1", name: "Phantom Trader", tier: 1, members: 2 }, { planId: "p2", name: "King's Circle", tier: 2, members: 1 }, { planId: "p3", name: "Elite Circle", tier: 3, members: 1 }], totalMembers: 4 } });
        }
        if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
        return route.fulfill({ json: [] });
    });
    await page.goto("/admin/dashboard");
}

test("the four KPI cards show real API figures, and their filters reach the API", async ({ page, baseURL }) => {
    const requests: string[] = [];
    await page.setViewportSize({ width: 1440, height: 1000 });
    await open(page, baseURL!, requests);

    // Revenue in rupees, with the per-currency breakdown and the honest "not converted yet" note.
    await expect(page.getByTestId("kpi-revenue-total")).toHaveText("₹1,23,973.21");
    await expect(page.getByTestId("kpi-revenue-currencies")).toContainText("AED");
    await expect(page.getByTestId("kpi-unconverted")).toContainText("$10.00 from 1 payment");

    // Year view: the bar chart of months, the year total.
    await page.getByRole("group", { name: "Revenue period" }).getByRole("button", { name: "year" }).click();
    await expect(page.getByTestId("kpi-revenue-total")).toHaveText("₹1,23,973.21");
    await expect.poll(() => requests.some((request) => request.startsWith("/analytics/kpi/revenue") && request.includes("period=year"))).toBe(true);

    // Members per plan.
    const legend = page.getByTestId("donut-legend-item");
    await expect(legend).toHaveCount(3);
    await expect(legend.filter({ hasText: "Phantom Trader" })).toContainText("2 members");
    await expect(page.getByTestId("donut-chart")).toContainText("4");

    // Daily payments: a point per day, the country filter goes to the API.
    await expect(page.getByTestId("kpi-daily-total")).toContainText("4 payments");
    await page.getByRole("combobox", { name: "Daily payments country" }).click();
    await page.getByRole("option", { name: /United Arab Emirates/ }).click();
    await expect.poll(() => requests.some((request) => request.startsWith("/analytics/kpi/daily-payments") && request.includes("market=AE"))).toBe(true);
    await expect(page.getByTestId("kpi-daily-total")).toContainText("2 payments");

    // Monthly payments for the year.
    await expect(page.getByTestId("kpi-monthly-total")).toContainText("10 payments");
    await page.getByRole("combobox", { name: "Monthly payments country" }).click();
    await page.getByRole("option", { name: /India/ }).click();
    await expect.poll(() => requests.some((request) => request.startsWith("/analytics/kpi/monthly-payments") && request.includes("market=IN"))).toBe(true);

    // A point's tooltip shows the day's figures.
    await page.getByRole("button", { name: new RegExp(`${thisMonth()}-17: 2 payments`) }).hover();
    await expect(page.getByRole("tooltip")).toContainText("2 payments");

    // A month's bar shows its value on the bar and its figures on hover.
    const monthly = page.getByTestId("bar-chart").last();
    await expect(monthly.getByTestId("bar-value")).toHaveText(["10"]);
    await monthly.getByRole("button", { name: /November \d{4}: 10 payments/ }).hover();
    await expect(page.getByRole("tooltip")).toContainText("10 payments");
    await expect(page.getByRole("tooltip")).toContainText("₹1,23,973.21");
    await page.mouse.move(0, 0);

    // The revenue year bars too.
    const yearBars = page.getByTestId("bar-chart").first();
    const box = await yearBars.getByRole("button").nth(10).boundingBox();
    expect(box!.height).toBeGreaterThan(50);
    await yearBars.getByRole("button").nth(10).hover();
    await expect(page.getByRole("tooltip")).toContainText("₹1,23,973.21");

    // The old charts are gone.
    await expect(page.getByText("Enrolment breakdown")).toHaveCount(0);
    await expect(page.getByText("Revenue trend")).toHaveCount(0);
});

for (const width of [390, 1024, 1440]) {
    test(`the dashboard fits ${width}px with no sideways scrolling`, async ({ page, baseURL }) => {
        await page.setViewportSize({ width, height: 900 });
        await open(page, baseURL!);
        await expect(page.getByTestId("kpi-revenue-total")).toBeVisible();
        await expect(page.getByTestId("point-chart")).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
    });
}
