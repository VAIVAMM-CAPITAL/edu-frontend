import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api";
import { signIn } from "./support/session";
import { ADMIN_PAYMENTS, ADMIN_USERS, usersResponse } from "./support/fixtures";

test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
});

/** These three screens share the OpsList component, so they also cover it. */
test.describe("training operations — shared list shell", () => {
    test("users: table columns, fallbacks and verification state", async ({ page }) => {
        const api = await mockApi(page);
        await page.goto("/admin/users");

        await expect(
            page.getByRole("heading", { name: "User management", level: 1 }),
        ).toBeVisible();

        const table = page.getByRole("table");
        // Name and email share one stacked "User" column; there is no Status column.
        for (const header of ["User", "Account ID", "Plan", "Role", "Created"]) {
            await expect(
                table.getByRole("columnheader", { name: header, exact: true }),
            ).toBeVisible();
        }
        await expect(table.getByRole("row")).toHaveCount(ADMIN_USERS.length + 1);
        await expect(table.getByRole("columnheader", { name: "Status", exact: true })).toHaveCount(0);

        const riya = table.getByRole("row", { name: /Riya Kapoor/ });
        await expect(riya).toContainText("User"); // Only User and Admin exist; other stored roles read as User.

        // No first or last name keeps the existing N/A placeholder.
        const nameless = table.getByRole("row", { name: /nameless@example.test/ });
        await expect(nameless).toContainText("N/A");

        expect(api.unmatched).toEqual([]);
    });

    test("users: the table fits desktop screens with no sideways scrolling", async ({ page }) => {
        // Worst case: a long name, a long email and an upgraded plan.
        const longest = {
            ...ADMIN_USERS[0],
            id: "u-long",
            firstName: "Venkata Lakshmi Narasimha",
            lastName: "Subrahmanyam-Krishnamurthy",
            email: "venkata.lakshmi.narasimha.subrahmanyam@phantomking-enterprise.example.test",
            publicId: "PHNTM-10482", // real IDs are PHNTM- plus a number
            role: "LEARNER",
            emailVerified: false,
            plan: { name: "Phantom Trader", since: "2026-03-14T09:00:00.000Z", upgrades: 1 },
        };
        await mockApi(page, { users: usersResponse([longest, ...ADMIN_USERS.map((user, index) => ({ ...user, publicId: `PHNTM-00${index + 1}`, createdAt: "2026-12-28T09:00:00.000Z" }))]) });
        // The table shows from 1280px; narrower windows get labelled rows instead (checked at 320px below).
        for (const width of [1280, 1366, 1440, 1536, 1920]) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto("/admin/users");
            const table = page.getByRole("table");
            await expect(table).toBeVisible();
            const layout = await table.evaluate((element) => {
                const scroller = element.parentElement!;
                const cells = [...element.querySelectorAll("tbody td")] as HTMLElement[];
                const style = (cell: HTMLElement) => getComputedStyle(cell);
                const header = (name: string) => [...element.querySelectorAll("thead th")].findIndex((th) => th.textContent?.trim() === name);
                // Lines of visible text (icons and dots inside pills are not text).
                const lines = (cell: Element | null) => {
                    if (!cell) return 0;
                    const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
                    const tops = new Set<number>();
                    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
                        if (!node.textContent?.trim()) continue;
                        const range = document.createRange();
                        range.selectNodeContents(node);
                        for (const rect of range.getClientRects()) if (rect.width > 1) tops.add(Math.round(rect.top / 4));
                    }
                    return tops.size;
                };
                const firstRow = element.querySelector("tbody tr")!;
                const pill = (index: number) => firstRow.children[index]?.querySelector("span span") ?? null;
                return {
                    tableOverflow: scroller.scrollWidth - scroller.clientWidth,
                    pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
                    padding: [...new Set(cells.map((cell) => `${style(cell).paddingTop} ${style(cell).paddingRight} ${style(cell).paddingBottom} ${style(cell).paddingLeft}`))],
                    align: [...new Set(cells.map((cell) => style(cell).verticalAlign))],
                    accountIdLines: lines(firstRow.children[header("Account ID")]),
                    planPillLines: lines(pill(header("Plan"))),
                    planSinceLines: lines(firstRow.children[header("Plan")]?.querySelector("span > span:last-child") ?? null),
                    rolePillLines: lines(firstRow.children[header("Role")]),
                };
            });
            expect(layout.tableOverflow, `table scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
            expect(layout.pageOverflow, `page scrolls sideways at ${width}px`).toBeLessThanOrEqual(0);
            expect(layout.padding, `cell padding at ${width}px`).toEqual(["14px 16px 14px 16px"]);
            expect(layout.align, `vertical alignment at ${width}px`).toEqual(["middle"]);
            expect(layout.accountIdLines, `Account ID wraps at ${width}px`).toBe(1);
            expect(layout.planPillLines, `Plan pill wraps at ${width}px`).toBe(1);
            expect(layout.planSinceLines, `Plan date wraps at ${width}px`).toBe(1);
            expect(layout.rolePillLines, `Role pill wraps at ${width}px`).toBe(1);
        }
        // The full email stays available on hover even when it is shortened.
        await expect(page.getByRole("table").getByTitle("venkata.lakshmi.narasimha.subrahmanyam@phantomking-enterprise.example.test")).toBeVisible();
    });

    test("users: Edit still opens the editor", async ({ page }) => {
        await mockApi(page);
        await page.goto("/admin/users");
        await page
            .getByRole("table")
            .getByRole("row", { name: /Riya Kapoor/ })
            .getByRole("button", { name: /Edit/ })
            .click();
        await expect(page.getByRole("dialog")).toBeVisible();
    });

    test("users: empty state keeps its explanation", async ({ page }) => {
        await mockApi(page, { users: usersResponse([]) });
        await page.goto("/admin/users");
        await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
        await expect(page.getByText("Users will appear here once they register.")).toBeVisible();
    });

    test("users: records replace the table at 320px with the action intact", async ({ page }) => {
        await mockApi(page);
        await page.setViewportSize({ width: 320, height: 720 });
        await page.goto("/admin/users");

        await expect(page.getByRole("table")).toBeHidden();
        const record = page.getByRole("listitem").filter({ hasText: "Riya Kapoor" });
        await expect(record).toHaveCount(1);
        // Every table field survives the switch to records.
        await expect(record).toContainText("riya@example.test");
        await expect(record).toContainText("User"); // Only User and Admin exist; other stored roles read as User.
        await expect(record).toContainText("Created");
        await expect(record.getByRole("button", { name: /Edit/ })).toBeVisible();

        const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(1);
    });

    test("payments: amounts, gateways and status tones", async ({ page }) => {
        await mockApi(page);
        await page.goto("/admin/payments");

        await expect(
            page.getByRole("heading", { name: "Payment management", level: 1 }),
        ).toBeVisible();

        const table = page.getByRole("table");
        await expect(table.getByRole("row")).toHaveCount(ADMIN_PAYMENTS.length + 1);

        const ok = table.getByRole("row", { name: /pay_01HXYZ/ });
        await expect(ok).toContainText("AED 249.00");
        await expect(ok).toContainText("Success");
        await expect(table.getByRole("row", { name: /pay_01HABC/ })).toContainText("Pending");
        await expect(table.getByRole("row", { name: /pay_01HFAIL/ })).toContainText("Failed");
    });

    test("payments: search asks the server and shows only the matches", async ({ page }) => {
        const api = await mockApi(page);
        await page.goto("/admin/payments");
        await expect(page.getByRole("table")).toBeVisible();

        await page.getByRole("textbox", { name: "Search buyer, email, module or transaction" }).fill("HFAIL");
        await expect(page.getByRole("table").getByRole("row")).toHaveCount(2);
        await expect(page.getByRole("table").getByRole("row", { name: /pay_01HFAIL/ })).toBeVisible();
        expect(api.requests.some((request) => request.startsWith("/payments") && request.includes("search=HFAIL"))).toBe(true);
    });

    test("companies: the section is gone from admin", async ({ page }) => {
        await mockApi(page);
        await page.goto("/admin/users");
        await expect(page.getByRole("link", { name: "Companies" })).toHaveCount(0);
    });
});

test.describe("training operations — overview", () => {
    test("states platform totals as plain figures", async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
        const api = await mockApi(page);
        await page.goto("/admin/dashboard");

        await expect(
            page.getByRole("heading", { name: "Admin dashboard", level: 1 }),
        ).toBeVisible();

        const totals = page.getByRole("region", { name: /Platform totals/ });
        await expect(totals).toContainText("1,842");
        await expect(totals).toContainText("37");
        await expect(totals).toContainText("5,104");
        // Revenue now lives in its own card, in rupees (from the KPI API), not as a per-currency tile.
        await expect(totals).not.toContainText("$412,350.50");
        await expect(page.getByRole("region", { name: "Revenue" })).toBeVisible();

        expect(api.unmatched).toEqual([]);
    });

    test("ranks top courses in order of enrolments", async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
        await mockApi(page);
        await page.goto("/admin/dashboard");

        const top = page.getByRole("region", { name: /Top modules by enrolment/ });
        const rows = top.getByRole("listitem");
        await expect(rows).toHaveCount(5);
        await expect(rows.nth(0)).toContainText("Applied SQL for Analysts");
        await expect(rows.nth(0)).toContainText("612 enrolments");
        await expect(rows.nth(4)).toContainText("Machine Learning Primer");
    });

    test("uses no gradient fills on the metric tiles", async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
        await mockApi(page);
        await page.goto("/admin/dashboard");
        await expect(page.getByRole("region", { name: /Platform totals/ })).toBeVisible();

        const gradientTiles = await page
            .getByRole("region", { name: /Platform totals/ })
            .locator('[class*="gradient"]')
            .count();
        expect(gradientTiles).toBe(0);
    });
});
