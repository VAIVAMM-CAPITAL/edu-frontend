import { expect, test } from "@playwright/test";
import { testToken } from "./support/session";
const admin = { id: "admin-qa", firstName: "Ada", email: "admin@example.com", publicId: "PHNTM-ADM", role: "PLATFORM_ADMIN" as const, country: "IN" };
const day = 864e5;
const PLANS = [{ planId: "plan-phantom-trader", name: "Phantom Trader", tier: 1, isActive: true }, { planId: "plan-kings-circle", name: "King's Circle", tier: 2, isActive: true }, { planId: "plan-elite-circle", name: "Elite Circle", tier: 3, isActive: true }];
const c = (couponCode: string, extra: Record<string, unknown> = {}) => ({ couponId: couponCode.toLowerCase(), couponCode, discountType: "PERCENTAGE", discountValue: "12.00", maxDiscountAmount: null, minPurchaseAmount: null, validFrom: new Date(Date.now() - day).toISOString(), validTill: new Date(Date.now() + 30 * day).toISOString(), usageLimit: 10, usageLimitPerUser: 1, isScheduled: true, isActive: true, usageCount: 3, usedUp: false, audiences: ["PUBLIC", "INTERNAL"], markets: null, advertisedUntil: null, plans: [], targetPlans: PLANS, categories: [], courses: [], createdAt: new Date().toISOString(), ...extra });
const ROWS = [
  c("VCNT12", { markets: ["US"], advertisedUntil: new Date(Date.now() + 6 * day).toISOString(), plans: [PLANS[0], PLANS[2]] }),
  c("CKRM25", { discountValue: "25.00", validTill: new Date(Date.now() - day).toISOString(), isActive: false, targetPlans: [PLANS[0], PLANS[1]], audiences: ["PUBLIC"] }),
  c("INDIAMEMBERS20", { discountValue: "20.00", maxDiscountAmount: "5000.00", minPurchaseAmount: "10000.00", markets: ["IN", "AE", "SG"], audiences: ["INTERNAL"], targetPlans: [PLANS[1]], usageLimit: null }),
  c("TMYJSJ25", { discountValue: "25.00", isScheduled: false, isActive: false, targetPlans: [] }),
];
async function open(page: import("@playwright/test").Page, baseURL: string) {
  await page.context().addCookies([{ name: "pk_at", value: testToken("PLATFORM_ADMIN", admin.id), url: baseURL }]);
  await page.context().addInitScript((v) => localStorage.setItem("auth-storage", JSON.stringify({ state: { user: v }, version: 0 })), admin);
  await page.route("**/api/**", (route) => { const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
    if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh")) return route.fulfill({ json: admin });
    if (path === "/admin/coupons") return route.fulfill({ json: { data: ROWS, pagination: { page: 1, limit: 20, total: ROWS.length, totalPages: 1 } } });
    if (path === "/plans/admin") return route.fulfill({ json: { data: PLANS, modules: [], sections: [] } });
    if (path === "/plans/suggestion") return route.fulfill({ json: { suggestion: null } });
    return route.fulfill({ json: [] }); });
}

test("the coupons table fits desktop screens with no sideways scrolling, one line per cell", async ({ page, baseURL }) => {
  await open(page, baseURL!);
  for (const width of [1280, 1366, 1440, 1536, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/admin/coupons");
    await expect(page.getByRole("table")).toBeVisible();
    // Measure only once the stylesheet is applied (the dev server can reapply styles mid-test).
    await expect.poll(() => page.locator("tbody td").first().evaluate((td) => getComputedStyle(td).paddingTop)).toBe("14px");
    const layout = await page.getByRole("table").evaluate((table) => {
      const scroller = table.parentElement!;
      const cells = [...table.querySelectorAll("tbody td")] as HTMLElement[];
      const lines = (cell: Element | undefined) => {
        if (!cell) return -1; // column not found: reported below
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        const tops = new Set<number>();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const parent = node.parentElement!;
          if (!node.textContent?.trim() || parent.getBoundingClientRect().width <= 2) continue;
          const range = document.createRange(); range.selectNodeContents(node);
          for (const rect of range.getClientRects()) if (rect.width > 1) tops.add(Math.round(rect.top / 4));
        }
        return tops.size;
      };
      const column = (name: string) => [...table.querySelectorAll("thead th")].findIndex((th) => th.textContent?.trim() === name);
      const rows = [...table.querySelectorAll("tbody tr")];
      return {
        overflow: scroller.scrollWidth - scroller.clientWidth,
        pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        padding: [...new Set(cells.map((cell) => getComputedStyle(cell).padding))],
        align: [...new Set(cells.map((cell) => getComputedStyle(cell).verticalAlign))],
        codeLines: Math.max(...rows.map((row) => lines(row.children[column("Coupon code")]))),
        statusLines: Math.max(...rows.map((row) => lines(row.children[column("Status")]))),
        websiteLines: Math.max(...rows.map((row) => lines(row.children[column("Website")]))),
        appliesLines: Math.max(...rows.map((row) => lines(row.children[column("Applies to")]))),
      };
    });
    expect(layout.overflow, `table scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
    expect(layout.pageOverflow, `page scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
    expect(layout.padding, `padding at ${width}px`).toEqual(["14px 16px"]);
    expect(layout.align, `alignment at ${width}px`).toEqual(["middle"]);
    for (const key of ["codeLines", "statusLines", "websiteLines", "appliesLines"] as const) expect(layout[key], `${key} at ${width}px`).toBe(1);
  }
});

test("Website and Applies to are compact pills with the full details on hover", async ({ page, baseURL }) => {
  await open(page, baseURL!);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/coupons");
  const row = (code: string) => page.getByRole("row", { name: new RegExp(code) });
  await expect(row("VCNT12").getByTestId("coupon-website-pill")).toContainText("All • US");
  await expect(row("CKRM25").getByTestId("coupon-website-pill")).toContainText("Public • Global");
  await expect(row("INDIAMEMBERS20").getByTestId("coupon-website-pill")).toContainText("Members • AE +2");
  await expect(row("VCNT12").getByTestId("coupon-plans-pill")).toContainText("All plans");
  await expect(row("CKRM25").getByTestId("coupon-plans-pill")).toContainText("2 Plans");
  await expect(row("INDIAMEMBERS20").getByTestId("coupon-plans-pill")).toContainText("King's Circle");
  await expect(row("TMYJSJ25").getByTestId("coupon-plans-pill")).toContainText("No plan");

  await row("VCNT12").getByTestId("coupon-website-pill").hover();
  const tip = page.getByRole("tooltip");
  await expect(tip).toContainText("On the website");
  await expect(tip).toContainText("Countries: 🇺🇸 United States");
  await expect(tip).toContainText("Plan pop-up: Phantom Trader, Elite Circle");
  await page.mouse.move(0, 0);
  await row("CKRM25").getByTestId("coupon-plans-pill").hover();
  await expect(page.getByRole("tooltip")).toContainText("Phantom Trader");
  await expect(page.getByRole("tooltip")).toContainText("King's Circle");
});
