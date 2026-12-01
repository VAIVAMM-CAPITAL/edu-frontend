import { expect, test, type Page } from "@playwright/test";
import { mockApi } from "./support/api";
import { signIn } from "./support/session";
import { COURSE_SQL } from "./support/fixtures";

const S3_PUT = "https://test-bucket.s3.me-central-1.amazonaws.com/videos/course-sql/l1/input.mp4?X-Amz-Signature=abc";

async function openLessonUploader(page: Page, s3Status: number) {
    const encodingStarts: string[] = [];
    await mockApi(page, { course: COURSE_SQL });
    await page.route(/\/sections\/course\/course-sql(\?|$)/, (route) => route.fulfill({ json: COURSE_SQL.sections }));
    await page.route(/\/lessons\/l1(\?|$)/, (route) => route.fulfill({ json: { ...COURSE_SQL.sections[0].lessons[0], videoUrl: "", textContent: "", description: "" } }));
    await page.route(/\/video-encoding\/upload-url$/, (route) => route.fulfill({ json: { uploadUrl: S3_PUT, inputPath: "videos/course-sql/l1/input.mp4", expiresIn: 3600 } }));
    await page.route(/\/video-encoding\/start\//, (route) => {
        encodingStarts.push(route.request().url());
        return route.fulfill({ json: { jobId: "job-1", status: "PROCESSING" } });
    });
    await page.route("https://test-bucket.s3.me-central-1.amazonaws.com/**", (route) => route.fulfill({
        status: s3Status,
        headers: { "Access-Control-Allow-Origin": "*" },
        contentType: "application/xml",
        body: s3Status === 200 ? "" : "<Error><Code>AccessDenied</Code></Error>",
    }));
    await page.goto("/instructor/courses/course-sql/edit");
    await page.getByRole("tab", { name: "Curriculum" }).click();
    await page.getByTitle("Edit lesson").first().click();
    await expect(page.getByRole("dialog", { name: "Edit Lesson" }).getByRole("textbox").first()).toHaveValue("Why SQL still wins");
    await page.locator('input[type="file"][accept="video/*"]').setInputFiles({ name: "lesson.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(2048) });
    return encodingStarts;
}

test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
});

test("a rejected S3 upload is reported as a failure and does not start encoding", async ({ page }) => {
    const encodingStarts = await openLessonUploader(page, 403);
    await expect(page.getByText(/Access denied/)).toBeVisible();
    await expect(page.getByText("Video uploaded successfully")).toHaveCount(0);
    expect(encodingStarts).toEqual([]);
});

test("a successful S3 upload starts encoding", async ({ page }) => {
    const encodingStarts = await openLessonUploader(page, 200);
    await expect(page.getByText("Video uploaded successfully")).toBeVisible();
    await expect.poll(() => encodingStarts.length).toBe(1);
});
