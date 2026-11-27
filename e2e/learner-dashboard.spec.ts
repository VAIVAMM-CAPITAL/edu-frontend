import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api";
import { signIn } from "./support/session";

test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
});

test.describe("learner dashboard decoration", () => {
    test("renders without the animated gradient wash", async ({ page }) => {
        await mockApi(page);
        await page.goto("/learner/dashboard");
        await expect(page.getByRole("main")).toBeVisible();

        // The design direction rules out gradient washes and decorative blobs.
        const gradients = await page
            .locator('[style*="radial-gradient"], [style*="linear-gradient"]')
            .count();
        expect(gradients).toBe(0);
    });

    test("settles instead of animating forever", async ({ page }) => {
        await mockApi(page);
        await page.goto("/learner/dashboard");
        await expect(page.getByRole("main")).toBeVisible();

        // The removed decoration was framer-motion driven, so it shows up as
        // inline transforms that never stop changing rather than as CSS
        // animations. Entrance transitions settle; loops do not.
        const snapshot = () =>
            page.evaluate(() =>
                Array.from(document.querySelectorAll<HTMLElement>("[style*='transform']"))
                    .map((el) => el.style.transform)
                    .join("|"),
            );

        await page.waitForTimeout(2500);
        const first = await snapshot();
        await page.waitForTimeout(1500);
        expect(await snapshot()).toBe(first);
    });

    test("the new-course row shows only modules learners can open", async ({ page }) => {
        await mockApi(page);
        await page.goto("/learner/dashboard");

        const row = page.getByRole("region", { name: "Recently added" });
        await expect(row).toBeVisible();

        // Fixtures: Applied SQL is published; Forecasting is a draft and Legacy
        // Reporting is archived, so neither may be offered to a learner.
        await expect(row).toContainText("Applied SQL for Analysts");
        await expect(row).not.toContainText("Forecasting in Practice");
        await expect(row).not.toContainText("Legacy Reporting Tools");
    });

    test("drops the labels the data could not support", async ({ page }) => {
        await mockApi(page);
        await page.goto("/learner/dashboard");
        await expect(page.getByRole("main")).toBeVisible();

        // Nothing in the model marks a course as featured, and the old
        // "New Releases" row was an unsorted slice of the same list.
        const body = await page.locator("body").innerText();
        expect(body).not.toContain("Featured Courses");
        expect(body).not.toContain("New Releases");
    });
});
