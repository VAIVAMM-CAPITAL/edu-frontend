import { expect, test, type Page, type Route } from "@playwright/test";
import { mockApi } from "./support/api";
import { signIn } from "./support/session";
import { COURSE_SQL } from "./support/fixtures";

const TUS_URL = "https://video.bunnycdn.com/tusupload**";
const TUS_CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, PATCH, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Expose-Headers": "Location, Upload-Offset, Tus-Resumable",
    "Tus-Resumable": "1.0.0",
};
const CREDENTIALS = {
    endpoint: "https://video.bunnycdn.com/tusupload",
    libraryId: "lib-42",
    videoId: "vid-7",
    expires: 1893456000,
    signature: "sig-abc",
    title: "Applied SQL for Analysts / Getting your bearings / Why SQL still wins",
};
const LESSON = {
    ...COURSE_SQL.sections[0].lessons[0],
    status: "DRAFT",
    bunnyVideoId: null,
    pendingBunnyVideoId: null,
    description: "",
};

function json(route: Route, body: unknown, status = 200) {
    return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

async function mockTus(page: Page) {
    const requests: { method: string; headers: Record<string, string> }[] = [];
    let uploadLength = 0;
    await page.route(TUS_URL, async (route) => {
        const request = route.request();
        const method = request.method();
        requests.push({ method, headers: request.headers() });
        if (method === "OPTIONS") return route.fulfill({ status: 204, headers: TUS_CORS });
        if (method === "POST") {
            uploadLength = Number(request.headers()["upload-length"]);
            return route.fulfill({ status: 201, headers: { ...TUS_CORS, Location: "https://video.bunnycdn.com/tusupload/abc" } });
        }
        if (method === "PATCH") return route.fulfill({ status: 204, headers: { ...TUS_CORS, "Upload-Offset": String(uploadLength) } });
        return route.fulfill({ status: 200, headers: { ...TUS_CORS, "Upload-Offset": "0", "Upload-Length": String(uploadLength) } });
    });
    return requests;
}

async function openLessonEditor(page: Page) {
    await page.goto("/instructor/courses/course-sql/edit");
    await page.getByRole("tab", { name: "Curriculum" }).click();
    await page.locator('[title="Edit lesson"]').first().click();
    await expect(page.getByRole("dialog").getByRole("textbox").first()).toHaveValue(LESSON.title);
}

const videoFile = { name: "lesson.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(2048, 1) };

test.beforeEach(async ({ context, page, baseURL }) => {
    await signIn({ context, page, baseURL: baseURL!, role: "PLATFORM_ADMIN" });
    await mockApi(page, { course: COURSE_SQL });
    await page.route("**/api/sections/course/course-sql", (route) => json(route, COURSE_SQL.sections));
});

test.describe("lesson video upload to Bunny", () => {
    test("uploads over TUS, polls encoding and fills in the duration", async ({ page }) => {
        const tus = await mockTus(page);
        let ready = false;
        let polls = 0;
        await page.route("**/api/lessons/l1", (route) =>
            json(route, ready ? { ...LESSON, status: "READY", bunnyVideoId: "vid-7", duration: 95 } : LESSON),
        );
        await page.route("**/api/lessons/l1/bunny-upload", (route) => {
            if (route.request().method() === "POST") return json(route, CREDENTIALS, 201);
            polls += 1;
            if (polls === 1) return json(route, { status: "PROCESSING", duration: null, encodeProgress: 40 });
            ready = true;
            return json(route, { status: "READY", duration: 95, encodeProgress: 100 });
        });
        await openLessonEditor(page);

        await page.locator('input[type="file"][accept="video/*"]').setInputFiles(videoFile);

        await expect(page.getByText(/Bunny is encoding… 40%/)).toBeVisible();
        await expect(page.getByText("Video is ready")).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole("spinbutton")).toHaveValue("95");

        const creation = tus.find((request) => request.method === "POST")!;
        expect(creation.headers["authorizationsignature"]).toBe(CREDENTIALS.signature);
        expect(creation.headers["authorizationexpire"]).toBe(String(CREDENTIALS.expires));
        expect(creation.headers["videoid"]).toBe(CREDENTIALS.videoId);
        expect(creation.headers["libraryid"]).toBe(CREDENTIALS.libraryId);
        const metadata = Object.fromEntries(creation.headers["upload-metadata"].split(",").map((pair) => {
            const [key, value] = pair.trim().split(" ");
            return [key, Buffer.from(value ?? "", "base64").toString("utf8")];
        }));
        expect(metadata.title).toBe(CREDENTIALS.title);
        expect(tus.some((request) => request.method === "PATCH")).toBe(true);
    });

    test("a FAILED encode shows an error and brings the picker back", async ({ page }) => {
        await mockTus(page);
        await page.route("**/api/lessons/l1", (route) => json(route, LESSON));
        await page.route("**/api/lessons/l1/bunny-upload", (route) =>
            route.request().method() === "POST"
                ? json(route, CREDENTIALS, 201)
                : json(route, { status: "FAILED", duration: null, encodeProgress: 0 }),
        );
        await openLessonEditor(page);

        await page.locator('input[type="file"][accept="video/*"]').setInputFiles(videoFile);

        await expect(page.getByText("Bunny could not process this video. Please upload it again.")).toBeVisible();
        await expect(page.locator('input[type="file"][accept="video/*"]')).toBeVisible();
    });

    test("a rejected upload request shows an error and never contacts Bunny", async ({ page }) => {
        const tus = await mockTus(page);
        await page.route("**/api/lessons/l1", (route) => json(route, LESSON));
        await page.route("**/api/lessons/l1/bunny-upload", (route) =>
            json(route, { message: "Video uploads are unavailable" }, 503),
        );
        await openLessonEditor(page);

        await page.locator('input[type="file"][accept="video/*"]').setInputFiles(videoFile);

        await expect(page.getByText("Could not start the video upload.")).toBeVisible();
        await expect(page.locator('input[type="file"][accept="video/*"]')).toBeVisible();
        expect(tus).toEqual([]);
    });

    test("an unfinished earlier upload offers the picker again instead of waiting forever", async ({ page }) => {
        await page.route("**/api/lessons/l1", (route) => json(route, { ...LESSON, pendingBunnyVideoId: "vid-old" }));
        await page.route("**/api/lessons/l1/bunny-upload", (route) => json(route, { status: "UPLOADING", duration: null, encodeProgress: 0 }));
        await openLessonEditor(page);

        await expect(page.getByText("The last upload did not finish. Choose the file again to upload it.")).toBeVisible();
        await expect(page.getByLabel("Upload video")).toBeVisible();
        await expect(page.getByText(/Bunny is encoding/)).toHaveCount(0);
    });

    test("a replacement keeps the published video, and keeps unsaved edits when it is ready", async ({ page }) => {
        let ready = false;
        const published = { ...LESSON, status: "READY", bunnyVideoId: "vid-live", duration: 60 };
        await page.route("**/api/lessons/l1", (route) =>
            json(route, ready ? { ...published, bunnyVideoId: "vid-new", duration: 95 } : { ...published, pendingBunnyVideoId: "vid-new" }),
        );
        await page.route("**/api/lessons/l1/play", (route) => json(route, { provider: "bunny", embedUrl: "https://iframe.mediadelivery.net/embed/1/vid", expiresAt: "2030-01-01T00:00:00Z" }));
        await page.route("**/api/lessons/l1/bunny-upload", (route) =>
            json(route, ready ? { status: "READY", duration: 95, encodeProgress: 100 } : { status: "PROCESSING", duration: null, encodeProgress: 10 }),
        );
        await openLessonEditor(page);

        await expect(page.getByText("Published video keeps playing until the new one is ready")).toBeVisible();
        await page.getByRole("dialog").getByRole("textbox").first().fill("Why SQL still wins (updated)");
        ready = true;
        await expect(page.getByText("Video is ready")).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole("dialog").getByRole("textbox").first()).toHaveValue("Why SQL still wins (updated)");
        await expect(page.getByRole("spinbutton")).toHaveValue("95");
    });

    test("the lesson cannot be saved or closed while the file is uploading", async ({ page }) => {
        await page.route("**/api/lessons/l1", (route) => json(route, LESSON));
        await page.route("**/api/lessons/l1/bunny-upload", (route) => json(route, CREDENTIALS, 201));
        await page.route(TUS_URL, () => new Promise(() => undefined));
        await openLessonEditor(page);

        await page.locator('input[type="file"][accept="video/*"]').setInputFiles(videoFile);

        await expect(page.getByText(/Uploading video/)).toBeVisible();
        await expect(page.getByRole("button", { name: "Save Changes" })).toBeDisabled();
        await page.getByRole("button", { name: "Cancel" }).click();
        await expect(page.getByText("Wait for the video upload to finish before closing.")).toBeVisible();
        await expect(page.getByRole("dialog")).toBeVisible();
    });
});

test.describe("thumbnail upload", () => {
    test("posts the image as multipart form data to /files/upload and stores the key", async ({ page }) => {
        let upload: { contentType: string; body: string } | undefined;
        await page.route("**/api/files/upload", (route) => {
            const request = route.request();
            upload = { contentType: request.headers()["content-type"], body: request.postDataBuffer()?.toString("latin1") ?? "" };
            return json(route, { key: "thumbnails/new.png", url: "https://cdn.example.test/thumbnails/new.png" }, 201);
        });
        await page.goto("/instructor/courses/course-sql/edit");

        await page.locator('input[type="file"][accept="image/*"]').setInputFiles({
            name: "cover.png",
            mimeType: "image/png",
            buffer: Buffer.from("png-bytes"),
        });

        await expect(page.getByText("Upload successful")).toBeVisible();
        expect(upload!.contentType).toContain("multipart/form-data");
        expect(upload!.body).toContain('name="folder"');
        expect(upload!.body).toContain("thumbnails");
        expect(upload!.body).toContain('name="file"; filename="cover.png"');
    });
});
