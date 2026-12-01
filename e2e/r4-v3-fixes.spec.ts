import { expect, test } from "@playwright/test";
import { mockApi } from "./support/api";
import { signIn } from "./support/session";
import { COURSE_SQL, PROGRESS_SQL } from "./support/fixtures";

/** Round-4 (v3) QA findings: an enrolled learner opening a module by its slug, and bulk enrolment. */

test("an enrolled learner who opens a module by its slug can watch (progress uses the course id)", async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
    const progressCalls: string[] = [];
    await mockApi(page, { course: { ...COURSE_SQL, hasAccess: true } });
    // Like the API before the fix: the slug is not recognised, the id is.
    await page.route(/\/api\/progress\/courses\/[^/?]+/, (route) => {
        const ref = new URL(route.request().url()).pathname.split("/").pop()!;
        progressCalls.push(ref);
        return ref === COURSE_SQL.courseId
            ? route.fulfill({ json: { ...PROGRESS_SQL, courseId: COURSE_SQL.courseId } })
            : route.fulfill({ status: 403, json: { statusCode: 403, message: "Access denied to course content" } });
    });
    await page.goto(`/learner/courses/${COURSE_SQL.slug}/watch`);
    await expect(page.getByRole("heading", { name: COURSE_SQL.title }).first()).toBeVisible();
    await expect(page.getByText("Course access required")).toHaveCount(0);
    expect(progressCalls).toContain(COURSE_SQL.courseId);
    expect(progressCalls).not.toContain(COURSE_SQL.slug);
});

test("corporate enrolments no longer offer a 'coming soon' bulk enrol", async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "CORPORATE_ADMIN" });
    await mockApi(page);
    await page.goto("/corporate/enrollments");
    await expect(page.getByRole("heading", { name: "Company enrolments", level: 1 })).toBeVisible();
    await expect(page.getByText("contact Phantom King")).toBeVisible();
    await expect(page.getByRole("button", { name: /Bulk Enroll/ })).toHaveCount(0);
    await expect(page.getByText(/coming soon/i)).toHaveCount(0);
});

test("a platform admin enrols several people in one module", async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
    await mockApi(page);
    await page.route(/\/api\/courses(\?|$)/, (route) => route.fulfill({ json: { data: [{ courseId: "course-sql", title: "Applied SQL for Analysts", status: "PUBLISHED" }, { courseId: "course-old", title: "Retired Module", status: "ARCHIVED" }], pagination: { page: 1, limit: 50, total: 2, totalPages: 1 } } }));
    const userSearches: URLSearchParams[] = [];
    await page.route(/\/api\/users(\?|$)/, (route) => (userSearches.push(new URL(route.request().url()).searchParams), route.fulfill({ json: { data: [
        { id: "u-1", email: "asha@acme.example", firstName: "Asha", lastName: "Rao", role: "LEARNER" },
        { id: "u-2", email: "ben@acme.example", firstName: "Ben", lastName: "Lee", role: "LEARNER" },
    ], pagination: { page: 1, limit: 20, total: 2 } } })));
    let sent: unknown = null;
    await page.route(/\/api\/enrollments\/bulk$/, (route) => {
        sent = route.request().postDataJSON();
        return route.fulfill({ json: { success: 2, failed: 0, results: [], errors: [] } });
    });
    await page.goto("/admin/enrollments");
    await page.getByRole("button", { name: "Enrol users" }).click();
    const dialog = page.getByRole("dialog", { name: "Enrol users" });
    await dialog.getByRole("combobox", { name: "Module" }).click();
    await expect(page.getByRole("option", { name: /Retired Module/ })).toHaveCount(0);
    await page.getByRole("option", { name: "Applied SQL for Analysts" }).click();
    await dialog.getByLabel("People").fill("acme");
    await dialog.getByRole("checkbox").nth(0).click();
    await dialog.getByRole("checkbox").nth(1).click();
    await expect(dialog.getByTestId("bulk-selected")).toContainText("2 selected");
    await dialog.getByRole("button", { name: "Enrol 2" }).click();
    await expect(page.getByText("2 people enrolled.")).toBeVisible();
    expect(sent).toEqual({ courseId: "course-sql", userIds: ["u-1", "u-2"] });
    expect(userSearches.every((params) => params.get("role") === "LEARNER")).toBe(true);
});
