import { expect, test, type Page } from "@playwright/test";
import invoice from "../tests/fixtures/paid-invoice.json";
import { mockApi } from "./support/api";
import { COURSE_SQL, PROGRESS_SQL } from "./support/fixtures";
import { signIn } from "./support/session";

/**
 * Layout rules for the public site and the learner screens, checked with long
 * names, long coupon codes and large prices at phone to desktop widths:
 * nothing runs past the screen, no text is cut off or spills out of its card,
 * controls do not overlap, and headings are never under the fixed header.
 *
 * UI_SHOTS=<folder> also saves a screenshot of every screen (both themes).
 */

const SHOTS = process.env.UI_SHOTS;
const WIDTHS = (process.env.UI_WIDTHS ?? "320,390,768,1024,1280,1440").split(",").map(Number);

const LONG = "Advanced Institutional Liquidity, Support & Resistance and Multi-Timeframe Market Structure Masterclass";
const WORD = "Wyckoffaccumulationdistributionmethodology";
const modules = [
    { courseId: "course-sql", title: LONG, videoCount: 122, totalVideos: 240, complete: false, sectionIds: ["s1"] },
    { courseId: "m2", title: "Support & Resistance + Market Structure", videoCount: 22, totalVideos: 22, complete: true, sectionIds: [] },
    { courseId: "m3", title: `Risk ${WORD}`, videoCount: 22, totalVideos: 22, complete: true, sectionIds: [] },
];
const offer = { couponCode: "PHANTOMKINGFOUNDERSOFFER2026", discountType: "PERCENTAGE", discountValue: "12.00", discountAmount: "1185185.16", finalAmount: "8691357.84", currency: "INR", endsAt: "2027-12-31T00:00:00.000Z" };
const plan = (planId: string, name: string, tier: number, price: string, withOffer = false) => ({
    planId, slug: planId, name, tier, tagline: "Everything you need to trade with a documented, repeatable process", includesAllModules: tier === 3,
    features: ["Live training with question and answer sessions every week", "Strategy Discussions & Free Telegram Community Access"],
    price, compareAtPrice: null, upgradeCredit: "0.00", amountDue: price, lifetimeAccess: true, currency: "INR", purchasable: true, modules, videoCount: 1240, owned: false, canBuy: true, offer: withOffer ? offer : null,
});
const PLANS = { market: "IN", currency: "INR", currentPlan: null, data: [plan("p1", "Phantom Trader Professional", 1, "9876543.00", true), plan("p2", "King's Circle", 2, "12345678.00"), plan("p3", "Elite Circle International", 3, "98765432.00")] };
const QUOTE = {
    plan: { planId: "p1", name: "Phantom Trader Professional", tier: 1, tagline: PLANS.data[0].tagline, features: PLANS.data[0].features, includesAllModules: false, modules, videoCount: 1240 },
    currentPlan: { planId: "p0", name: "Starter", tier: 0 }, currency: "INR", price: "98765432.00", upgradeCredit: "1234567.00",
    creditedPurchases: [{ paymentId: "pay-1", kind: "MODULE", title: LONG, amount: "1234567.00" }],
    submodules: [{ sectionId: "s1", courseId: "course-sql", moduleTitle: LONG, title: LONG, videoCount: 12, alreadyOwned: true }],
    amountBeforeCoupon: "97530865.00", amountDue: "85827161.20",
    coupon: { valid: true, couponCode: offer.couponCode, discountType: "PERCENTAGE", discountValue: "12", discountAmount: "11703703.80", finalAmount: "85827161.20" },
};
const sections = [1, 2].map((n) => ({
    id: `s${n}`, sectionId: `s${n}`, courseId: "course-sql", title: `${n}. ${LONG}`, order: n, sectionPrice: "1234567.00", price: "1234567.00", currency: "INR", purchasable: true,
    lessons: [1, 2, 3].map((l) => ({ id: `l${n}${l}`, lessonId: `l${n}${l}`, type: "VIDEO", status: "READY", sectionId: `s${n}`, title: `${l}. ${l === 3 ? WORD : LONG}`, order: l, duration: 5480 })),
}));
const COURSE = { ...COURSE_SQL, title: LONG, description: `${LONG}. ${COURSE_SQL.description}`, price: "9876543.00", compareAtPrice: "12345678.00", currency: "INR", market: "IN", purchasable: true, sections, offer };
const LIBRARY = { totalVideos: 12, data: ["course-sql", "m2", "m3", "m4"].map((courseId, i) => ({
    courseId, title: i === 2 ? `Risk ${WORD}` : i === 1 ? "Forex" : LONG, slug: courseId, description: LONG, thumbnail: null, price: "9876543.00", compareAtPrice: "12345678.00", currency: "INR", market: "IN", purchasable: i !== 3,
    hasAccess: i === 1, hasSectionAccess: i === 2, ownedSubmoduleCount: i === 2 ? 1 : 0, isPurchased: i === 1, offer: i === 0 ? offer : null, categoryId: "cat-1", category: { id: "cat-1", name: "Data & Analytics" }, videoCount: 122, duration: 432000,
    sections: sections.map((s) => ({ sectionId: s.sectionId, title: s.title, videos: s.lessons.map((l) => ({ lessonId: l.lessonId, title: l.title, duration: l.duration })) })),
})) };
const enrolment = (id: string, status: string, title: string) => ({ enrollmentId: id, userId: "user-learner-1", courseId: id, status, enrolledAt: "2026-08-14T09:00:00.000Z", accessType: "FULL", course: { id, courseId: id, title, slug: id, description: LONG, thumbnail: null, status: "PUBLISHED", availableVideoCount: 12, videoCount: 12, category: { id: "cat-1", categoryId: "cat-1", name: "Institutional Trading & Risk Management", slug: "c" } } });
const ENROLMENTS = { data: [enrolment("course-sql", "ACTIVE", LONG), enrolment("m2", "COMPLETED", `Risk ${WORD}`), enrolment("m3", "REVOKED", "Forex")], pagination: { page: 1, limit: 12, total: 3, totalPages: 1 } };
const CART = [1, 2].map((n) => ({ cartItemId: `c${n}`, userId: "user-learner-1", courseId: `course-${n}`, itemType: n === 1 ? "COURSE" : "SECTION", price: "9876543.00", compareAtPrice: "12345678.00", currency: "INR", market: "IN", purchasable: true, course: { title: LONG }, section: n === 2 ? { title: `Risk ${WORD}` } : undefined }));
const PAYMENTS = ["COMPLETED", "PENDING", "FAILED"].map((status, n) => ({ paymentId: `pay-${n}`, status, courseId: null, courseTitle: LONG, itemType: n ? "COURSE" : "PLAN", planId: n ? null : "p3", planName: n ? null : "Elite Circle International", upgradedFromPlanName: n ? null : "Phantom Trader Professional", upgradeCredit: "1234567.00", originalAmount: "98765432.00", amount: "85827161.20", currency: "INR", gateway: "RAZORPAY", createdAt: "2026-11-14T09:00:00.000Z" }));
const CERT = { certificateNumber: "PK-CERT-2026-000000001234567890", planId: "p3", planName: "Elite Circle International", modules: modules.map((m) => ({ courseId: m.courseId, title: m.title })), finalQuizScore: 96, issuedAt: "2026-11-14T09:00:00.000Z" };
const CERT_PLANS = [
    { planId: "p3", planName: "Elite Circle International", eligible: true, certificate: CERT, previousCertificate: null, curriculumUpdated: false, modulesTotal: 12, modulesCompleted: 12, progress: 100, nextModule: null },
    { planId: "p2", planName: "King's Circle", eligible: false, certificate: null, previousCertificate: null, curriculumUpdated: false, modulesTotal: 12, modulesCompleted: 4, progress: 33, nextModule: { courseId: "m1", title: LONG } },
];
const NEWS = { stale: false, fetchedAt: "2026-12-02T05:00:00.000Z", stories: [1, 2, 3].map((n) => ({ title: `${LONG} ${n}`, summary: `${LONG}. ${LONG}.`, source: "International Financial Markets Newswire", publishedAt: "2026-12-02T04:00:00.000Z", url: "https://example.com/story" })) };

async function prepare(page: Page, owned: boolean) {
    await mockApi(page, {
        course: owned ? { ...COURSE, hasAccess: true, accessibleSectionIds: ["s1", "s2"] } : COURSE, enrollments: ENROLMENTS, checkAccess: owned ? { isEnrolled: true, enrollmentId: "e1", accessType: "FULL" } : { isEnrolled: false },
        progress: { ...PROGRESS_SQL, lessonProgress: [], lessons: sections.flatMap((s) => s.lessons).map((l, i) => ({ lessonId: l.lessonId, title: l.title, type: "VIDEO", sectionId: l.sectionId, completed: i === 0, unlocked: i < 2, lockedBy: i < 2 ? null : { lessonId: "l12", title: LONG, type: "VIDEO" } })) },
    });
    const answers: Array<[RegExp, unknown]> = [
        [/^\/plans$/, PLANS], [/^\/plans\/suggestion$/, { suggestion: null }], [/^\/plans\/suggestions$/, { allAccess: false, data: [] }], [/^\/plans\/[^/]+\/quote$/, QUOTE],
        [/^\/plans\/community$/, { eligible: false, level: null, url: null }], [/^\/courses\/video-library$/, LIBRARY], [/^\/cart$/, CART], [/^\/payments\/mine$/, PAYMENTS],
        [/^\/payments\/[^/]+\/invoice$/, { invoice: { ...invoice, billedToName: LONG } }], [/^\/certificates$/, [CERT]], [/^\/certificates\/plans$/, CERT_PLANS],
        [/^\/certificates\/courses\//, { moduleCompleted: false, eligible: false, certificate: null, lessonsCompleted: 1, lessonsTotal: 6, finalQuiz: null, nextModule: null }],
        [/^\/news\/top$/, NEWS], [/^\/auth\/sessions$/, []], [/^\/auth\/providers$/, { password: true, google: true, googleClientId: null }], [/^\/walkthrough\/video$/, { available: false }],
        [/^\/lessons\/[^/]+\/play$/, { provider: "bunny", embedUrl: "about:blank", signedUrl: null, expiresAt: "2030-01-01T00:00:00.000Z" }],
    ];
    await page.route(/\/api\//, (route) => {
        const path = new URL(route.request().url()).pathname.replace(/^\/api/, "");
        const hit = route.request().method() === "GET" ? answers.find(([pattern]) => pattern.test(path)) : undefined;
        return hit ? route.fulfill({ json: hit[1] }) : route.fallback();
    });
}

/** Layout problems on the page as short, readable lines. Runs in the browser. */
export function inspectLayout(): string[] {
    const problems = new Set<string>();
    const vw = document.documentElement.clientWidth;
    const name = (el: Element) => `<${el.tagName.toLowerCase()}${el.getAttribute("data-testid") ? ` testid=${el.getAttribute("data-testid")}` : ""}> "${(el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 46)}" .${(el.getAttribute("class") ?? "").split(/\s+/).slice(0, 5).join(".")}`;
    const visible = (el: Element) => {
        const box = el.getBoundingClientRect();
        return box.width > 1 && box.height > 1 && (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    /** Inside something that clips or scrolls sideways (tables, tickers, carousels), or off-screen on purpose. */
    const contained = (el: Element) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            if (getComputedStyle(p).overflowX !== "visible") { const b = p.getBoundingClientRect(); if (b.right <= vw + 1 && b.left >= -1) return true; }
        }
        return false;
    };
    const hiddenOnPurpose = (el: Element) => !!el.closest("[aria-hidden=true], .sr-only, svg, iframe, nextjs-portal, [inert]") || getComputedStyle(el).clipPath !== "none";

    if (document.documentElement.scrollWidth > vw + 1) {
        const widest = [...document.body.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > vw + 1 && !contained(el)).slice(0, 4).map((el) => `${name(el)} →${Math.round(el.getBoundingClientRect().right)}`);
        problems.add(`PAGE scrolls sideways: ${document.documentElement.scrollWidth}px on a ${vw}px screen; past the edge: ${widest.join(" | ")}`);
    }
    const all = [...document.body.querySelectorAll("*")].filter((el) => visible(el) && !hiddenOnPurpose(el));
    for (const el of all) {
        const box = el.getBoundingClientRect();
        const css = getComputedStyle(el);
        if ((box.right > vw + 1 || box.left < -1) && !contained(el)) problems.add(`OFF-SCREEN ${Math.round(box.left)}→${Math.round(box.right)} of ${vw}: ${name(el)}`);
        // Text cut by a parent that hides overflow (not a scroll area or a moving ticker).
        const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim());
        if (own && css.textOverflow !== "ellipsis") for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
            const pc = getComputedStyle(p);
            if (["auto", "scroll"].includes(pc.overflowX)) break;
            if (["hidden", "clip"].includes(pc.overflowX)) {
                const b = p.getBoundingClientRect();
                if (box.right > b.right + 1 && box.left < b.right && !p.closest("[data-testid=forex-ticker]")) problems.add(`CUT-OFF by parent (${Math.round(box.right - b.right)}px): ${name(el)}`);
                if (box.right <= vw + 1) break;
            }
        }
        const texts = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim());
        if (!texts.length) continue;
        // Cut off without an ellipsis (an ellipsis or line clamp is a deliberate shortening).
        const clamped = css.textOverflow === "ellipsis" || css.webkitLineClamp !== "none";
        if (!clamped && css.overflowX !== "visible" && css.overflowX !== "auto" && css.overflowX !== "scroll" && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) problems.add(`CUT-OFF text: ${name(el)}`);
        // Text spilling past its own box, or past the nearest card or button edge.
        const range = document.createRange();
        for (const text of texts) {
            range.selectNodeContents(text);
            const r = range.getBoundingClientRect();
            if (r.width < 1 || css.overflowX !== "visible") continue;
            for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) {
                const pc = getComputedStyle(p);
                if (pc.overflowX === "auto" || pc.overflowX === "scroll") break;
                const edge = pc.borderRightWidth !== "0px" || p.matches("button, a[class*=rounded], [class*=rounded]");
                if (!edge || pc.display === "inline") continue;
                const b = p.getBoundingClientRect();
                if (r.right > b.right + 1 || r.left < b.left - 1 || r.bottom > b.bottom + 3) problems.add(`SPILLS out of its box: ${name(el)}`);
                break;
            }
        }
    }
    // Controls on top of each other (fixed layers are judged separately).
    const layered = (el: Element) => { for (let p: Element | null = el; p && p !== document.body; p = p.parentElement) { const pos = getComputedStyle(p).position; if (pos === "fixed" || pos === "sticky") return true; } return false; };
    const controls = all.filter((el) => el.matches("a[href], button, input, select, textarea, [role=button]") && !layered(el));
    for (let i = 0; i < controls.length; i += 1) for (let j = i + 1; j < controls.length; j += 1) {
        const [a, b] = [controls[i], controls[j]];
        if (a.contains(b) || b.contains(a) || a.closest("label")?.contains(b)) continue;
        // A show-password eye or clear button placed inside its own field.
        if ((a.matches("input") && getComputedStyle(b).position === "absolute" && a.parentElement?.contains(b)) || (b.matches("input") && getComputedStyle(a).position === "absolute" && b.parentElement?.contains(a))) continue;
        const [x, y] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
        if (w > 4 && h > 4) problems.add(`OVERLAP ${Math.round(w)}x${Math.round(h)}: ${name(a)} × ${name(b)}`);
    }
    // The first heading starts below the fixed header.
    const header = [...document.querySelectorAll("header, nav")].find((el) => ["fixed", "sticky"].includes(getComputedStyle(el).position) && el.getBoundingClientRect().top < 4 && visible(el) && el.getBoundingClientRect().height < 200);
    const heading = [...document.querySelectorAll("h1")].find((el) => visible(el) && !hiddenOnPurpose(el));
    if (scrollY === 0 && header && heading && !header.contains(heading) && heading.getBoundingClientRect().top < header.getBoundingClientRect().bottom - 1) problems.add(`UNDER HEADER: ${name(heading)}`);
    // Card and layout spacing stays at 16px or less (page-level public sections, popovers and the invoice paper are exempt).
    const spacingExempt = "[data-testid=invoice-document], [data-layout-roomy], footer, header, nav, [role=dialog], [class*=prime]";
    if (document.querySelector(".learning-surface")) for (const el of all.filter((item) => item.parentElement?.closest(".learning-surface") && !item.closest(spacingExempt))) {
        const css = getComputedStyle(el);
        const sides = (["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"] as const).map((key) => parseFloat(css[key]) || 0);
        const gaps = /flex|grid/.test(css.display) && el.children.length > 1 ? [parseFloat(css.rowGap) || 0, parseFloat(css.columnGap) || 0] : [0];
        // Space reserved for an icon inside a field or row is not padding between things.
        const widest = Math.max(sides[0], sides[2], el.matches("input, select, li, p, span, ul, ol, summary") ? 0 : Math.max(sides[1], sides[3]), ...gaps);
        if (widest > 16.5) problems.add(`SPACING ${Math.round(widest)}px: ${name(el)}`);
    }
    return [...problems];
}

/** "owner": signed in with access to the module. */
const SCREENS: Array<[name: string, path: string, who: false | true | "owner"]> = [
    ["home", "/", false], ["courses", "/courses", false], ["course", "/courses/course-sql", false], ["about", "/about", false], ["contact", "/contact", false], ["news", "/news", false], ["blogs", "/blogs", false],
    ["login", "/login", false], ["signup", "/signup", false], ["forgot", "/forgot-password", false], ["terms", "/terms-of-service", false],
    ["dashboard", "/learner/dashboard", true], ["my-courses", "/learner/my-courses", true], ["browse", "/learner/courses", true], ["module", "/learner/courses/course-sql", true], ["module-owned", "/learner/courses/course-sql", "owner"], ["progress", "/learner/courses/course-sql/progress", "owner"],
    ["watch", "/learner/courses/course-sql/watch", "owner"], ["no-access", "/learner/courses/course-sql/watch", true], ["cart", "/learner/cart", true], ["plan-payment", "/learner/plan-payment/p1", true], ["payments", "/learner/payments", true], ["invoice", "/learner/invoices/qa", true],
    ["certificates", "/learner/certificates", true], ["profile", "/learner/profile", true], ["settings", "/learner/settings", true], ["pay-success", "/learner/payment/success", true], ["pay-failure", "/learner/payment/failure", true],
];

for (const [name, path, signedIn] of SCREENS) {
    test(`layout: ${name}`, async ({ context, page, baseURL }) => {
        test.setTimeout(240_000);
        if (signedIn) {
            await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
            await page.addInitScript(() => localStorage.setItem("pk-learner-tour:v1:user-learner-1", "skipped"));
        }
        await prepare(page, signedIn === "owner");
        await page.emulateMedia({ reducedMotion: "reduce" });
        const found: string[] = [];
        for (const width of WIDTHS) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(path);
            await page.waitForLoadState("networkidle").catch(() => undefined);
            await page.evaluate(() => document.fonts.ready);
            await page.waitForTimeout(400);
            for (const problem of await page.evaluate(inspectLayout)) found.push(`${width}px ${problem}`);
            if (SHOTS) for (const theme of ["light", "dark"]) {
                await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), theme === "dark");
                await page.screenshot({ path: `${SHOTS}/${name}-${width}-${theme}.png`, fullPage: true, animations: "disabled" });
            }
        }
        expect(found.join("\n")).toBe("");
    });
}

// Reduce motion once left the homepage hero invisible: the server renders its hidden start state.
test("homepage hero is visible with Reduce motion on", async ({ page }) => {
    await prepare(page, false);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const target of [page.locator("#hero-heading"), page.getByRole("link", { name: "Browse modules" }).first()]) {
        await expect.poll(() => target.evaluate((el) => { let o = 1; for (let p: Element | null = el; p; p = p.parentElement) o *= Number(getComputedStyle(p).opacity); return o; })).toBe(1);
    }
});

const SUGGESTION = { ...PLANS.data[0], reason: "START", moduleCount: 3, ownedVideos: 0, learningHours: 120, learningOutcomes: [LONG] };
/** A dialog or floating panel stays on screen; taller content scrolls inside it. */
async function expectOnScreen(page: Page, testOrRole: ReturnType<Page["locator"]>, label: string, found: string[]) {
    const box = (await testOrRole.boundingBox())!;
    const { width, height } = page.viewportSize()!;
    if (box.x < -1 || box.y < -1 || box.x + box.width > width + 1 || box.y + box.height > height + 1) found.push(`${label} runs off the ${width}x${height} screen: ${JSON.stringify(box)}`);
}

test("layout: plan popup, comparison, phone menu and account menu", async ({ context, page, baseURL }) => {
    test.setTimeout(240_000);
    await signIn({ context, page, baseURL: baseURL!, role: "LEARNER" });
    await prepare(page, false);
    await page.route(/\/api\/plans\/suggestion$/, (route) => route.fulfill({ json: { suggestion: SUGGESTION } }));
    await page.emulateMedia({ reducedMotion: "reduce" });
    const found: string[] = [];
    const check = async (label: string) => {
        for (const problem of await page.evaluate(inspectLayout)) found.push(`${label}: ${problem}`);
        if (SHOTS) for (const theme of ["light", "dark"]) {
            await page.evaluate((dark) => document.documentElement.classList.toggle("dark", dark), theme === "dark");
            await page.screenshot({ path: `${SHOTS}/${label.replace(/\W+/g, "-")}-${theme}.png`, animations: "disabled" });
        }
    };
    /** The floating plan offer stays behind an open menu. */
    const expectMenuOnTop = async (label: string) => {
        const covered = await page.evaluate(() => {
            const offer = document.querySelector("[data-testid=plan-suggestion-tab], [data-testid=plan-suggestion-popup]");
            if (!offer) return false;
            const box = offer.getBoundingClientRect();
            return offer.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
        });
        if (covered) found.push(`${label}: the plan offer sits on top of the open menu`);
    };
    for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1280, 720]]) {
        const at = `${width}x${height}`;
        await page.setViewportSize({ width, height });
        await page.goto("/learner/dashboard");
        await page.evaluate(() => sessionStorage.clear());
        await page.reload();
        const popup = page.getByTestId("plan-suggestion-popup");
        const pill = page.getByTestId("plan-suggestion-tab");
        await expect(popup.or(pill).first()).toBeVisible({ timeout: 20_000 });
        if (!(await popup.isVisible())) { await expectOnScreen(page, pill, `pill ${at}`, found); await check(`pill ${at}`); await pill.click(); }
        await expect(popup).toBeVisible();
        await page.waitForTimeout(500);
        await expectOnScreen(page, popup, `popup ${at}`, found);
        await check(`popup ${at}`);
        await page.getByTestId("plan-popup-expand").click();
        const dialog = page.getByRole("dialog").last();
        await expect(dialog).toBeVisible();
        await page.waitForTimeout(500);
        await expectOnScreen(page, dialog, `comparison ${at}`, found);
        await check(`comparison ${at}`);
        await dialog.evaluate((el) => el.scrollTo(0, el.scrollHeight));
        await check(`comparison end ${at}`);
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await page.evaluate(() => window.scrollTo(0, 500));
        await page.waitForTimeout(200);
        await check(`scrolled ${at}`);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.getByRole("button", { name: "Open account menu" }).click();
        await page.waitForTimeout(300);
        await expectOnScreen(page, page.getByRole("menu"), `account menu ${at}`, found);
        await check(`account menu ${at}`);
        await page.keyboard.press("Escape");
        const burger = page.locator("[data-tour=mobile-menu] button").first();
        if (await burger.isVisible()) {
            await burger.click();
            await page.waitForTimeout(500);
            await check(`phone menu ${at}`);
            await expectMenuOnTop(`phone menu ${at}`);
        }
        // The public site has its own menu.
        await page.goto("/");
        await expect(popup.or(pill).first()).toBeVisible({ timeout: 20_000 });
        const menu = page.locator("[aria-controls=marketing-nav-menu]");
        if (width < 1280) {
            await expect(menu).toBeVisible();
            if (await popup.isVisible()) await page.getByTestId("plan-popup-minimise").click();
            await menu.click();
            await page.waitForTimeout(500);
            await check(`public menu ${at}`);
            await expectMenuOnTop(`public menu ${at}`);
        }
    }
    expect(found.join("\n")).toBe("");
});
