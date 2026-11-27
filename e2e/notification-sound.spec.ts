import { expect, test, type Page } from "@playwright/test";
import { mockApi } from "./support/api";
import { LEARNER_ID, signIn } from "./support/session";

const learner = { id: LEARNER_ID, userId: LEARNER_ID, email: "learner@example.com", firstName: "Test", lastName: "Learner", role: "LEARNER", country: "IN", publicId: "PHNTM-QA", isEmailVerified: true };

/** Replaces Web Audio with a recorder: window.__notes lists every note started. */
async function recordAudio(page: Page) {
    await page.addInitScript(() => {
        const w = window as unknown as { __notes: number[]; AudioContext: unknown };
        w.__notes = [];
        const param = () => ({ value: 0, last: 0, setValueAtTime(v: number) { this.last = v; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
        const node = () => ({ connect() {} });
        w.AudioContext = class {
            state = "running";
            currentTime = 0;
            destination = node();
            createOscillator() { const frequency = param(); return { ...node(), type: "", frequency, start: () => w.__notes.push(Math.round(frequency.last)), stop() {} }; }
            createGain() { return { ...node(), gain: param() }; }
            createDynamicsCompressor() { return node(); }
            resume() { return Promise.resolve(); }
        };
    });
}

test.describe("unlock notification sound settings", () => {
    test.beforeEach(async ({ context, page, baseURL }) => {
        await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
        await recordAudio(page);
        await mockApi(page);
        await page.route("**/api/**", (route) => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/auth/me") || path.endsWith("/auth/refresh") || path.endsWith("/account/me")) return route.fulfill({ json: learner });
            return route.fallback();
        });
    });

    test("learners can preview the Marimba pop and turn it off and on", async ({ page }) => {
        await page.goto("/learner/settings");
        const section = page.getByRole("region", { name: "Notification sounds" });
        await expect(section).toBeVisible();
        const toggle = section.getByRole("switch", { name: "Play a sound when something unlocks" });
        await expect(toggle).toBeChecked();

        await section.getByRole("button", { name: "Preview sound" }).click();
        await expect.poll(() => page.evaluate(() => (window as unknown as { __notes: number[] }).__notes)).toEqual([523, 2093, 784, 3136]);

        await toggle.click();
        await expect(toggle).not.toBeChecked();
        expect(await page.evaluate(() => localStorage.getItem("pk-notification-sounds"))).toBe("off");

        // The choice survives a reload.
        await page.reload();
        await expect(page.getByRole("switch", { name: "Play a sound when something unlocks" })).not.toBeChecked();
    });
});
