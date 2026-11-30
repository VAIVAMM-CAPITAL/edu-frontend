import type { Page, Route } from "@playwright/test";
import { testUser, type TestRole } from "./session";
import {
    ADMIN_COMPANIES,
    ADMIN_PAYMENTS,
    BLOG_POSTS,
    COMPANY_DETAIL,
    COURSE_PERFORMANCE,
    INSTRUCTOR_STATS,
    PROFILE,
    blogsResponse,
    adminCategoriesResponse,
    adminCouponsResponse,
    ENROLLMENT_STATS,
    ENROLLMENT_TREND,
    PLATFORM_STATS,
    REVENUE_STATS,
    REVENUE_TREND,
    TOP_COURSES,
    CATEGORIES,
    COURSE_SQL,
    PROGRESS_SQL,
    adminEnrolmentsResponse,
    coursesResponse,
    enrolmentsResponse,
    paymentsResponse,
    usersResponse,
} from "./fixtures";

/** 1x1 transparent PNG, so SecureImage resolves without touching storage. */
const PIXEL =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

export interface ApiOverrides {
    enrollments?: unknown;
    instructorStats?: unknown;
    blogs?: unknown;
    coursePerformance?: unknown;
    company?: unknown;
    profile?: unknown;
    adminCategories?: unknown;
    adminCoupons?: unknown;
    checkAccess?: unknown;
    users?: unknown;
    companyUsers?: unknown;
    payments?: unknown;
    companies?: unknown;
    courses?: unknown;
    course?: unknown;
    progress?: unknown;
    categories?: unknown;
}

export interface ApiRecorder {
    /** Every intercepted request path + query, in order. */
    requests: string[];
    /** Paths the mock did not recognise; assert this stays empty. */
    unmatched: string[];
}

const has = (o: ApiOverrides, k: keyof ApiOverrides) => Object.prototype.hasOwnProperty.call(o, k);

/** The test user for the request's session cookie, or null when signed out. */
async function sessionUser(route: Route) {
    const cookie = (await route.request().allHeaders())["cookie"] ?? "";
    const token = /(?:^|;\s*)pk_at=([^;]+)/.exec(cookie)?.[1];
    if (!token) return null;
    try {
        const payload = JSON.parse(Buffer.from(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf-8")) as { role?: TestRole };
        // A country and account ID, so the account screens render without their first-run prompts.
        return payload.role ? { ...testUser(payload.role), country: "IN", publicId: "PHNTM-TEST" } : null;
    } catch {
        return null;
    }
}

function json(route: Route, body: unknown, status = 200) {
    return route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
    });
}

/**
 * Intercepts the app's `/api/*` calls (the Next rewrite target) and answers
 * them from fixtures, so the redesigned screens render without a backend.
 */
export async function mockApi(page: Page, overrides: ApiOverrides = {}): Promise<ApiRecorder> {
    const recorder: ApiRecorder = { requests: [], unmatched: [] };

    await page.route("**/api/**", async (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname.replace(/^\/api/, "");
        recorder.requests.push(`${path}${url.search}`);

        // The signed-in account: the test user whose session cookie signIn() set.
        if (path === "/auth/me" || path === "/auth/refresh") {
            const user = await sessionUser(route);
            if (user) return json(route, user);
        }
        // Admin dashboard KPIs: empty but correctly shaped, unless a test serves its own.
        if (path === "/analytics/kpi/daily-payments") {
            const month = url.searchParams.get("month") ?? "2026-11";
            const [y, m] = month.split("-").map(Number);
            const days = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, index) => ({ date: `${month}-${String(index + 1).padStart(2, "0")}`, payments: 0, amountInr: "0.00", future: false }));
            return json(route, { month, market: url.searchParams.get("market") ?? "ALL", timeZone: "Asia/Kolkata", days, totals: { payments: 0, amountInr: "0.00" }, unconverted: [] });
        }
        if (path === "/analytics/kpi/monthly-payments") {
            const year = Number(url.searchParams.get("year") ?? 2026);
            return json(route, { year, market: url.searchParams.get("market") ?? "ALL", timeZone: "Asia/Kolkata", months: Array.from({ length: 12 }, (_, index) => ({ month: `${year}-${String(index + 1).padStart(2, "0")}`, payments: 0, amountInr: "0.00" })), totals: { payments: 0, amountInr: "0.00" }, unconverted: [] });
        }
        if (path === "/analytics/kpi/revenue") {
            return json(route, { period: url.searchParams.get("period") ?? "month", value: url.searchParams.get("value") ?? "2026-11", market: "ALL", totalInr: "0.00", payments: 0, byCurrency: [], unconverted: [], rateSource: "ECB reference rate (frankfurter.dev)", timeZone: "Asia/Kolkata" });
        }
        if (path === "/analytics/kpi/plan-members") return json(route, { plans: [], totalMembers: 0 });
        // The site-wide plan pop-up: no plans, so it stays hidden unless a test serves its own.
        if (path === "/plans") return json(route, { data: [] });
        if (path === "/plans/suggestion") return json(route, null);
        // Shaped like the real API: an empty cart, no community access, an empty video library.
        if (path === "/cart") return json(route, []);
        if (path === "/plans/community") return json(route, { eligible: false, level: null, url: null });
        if (path === "/courses/video-library") return json(route, { data: [], totalVideos: 0 });
        if (path.startsWith("/files/storage/download-url")) {
            return json(route, { url: PIXEL });
        }
        if (path.startsWith("/enrollments/check-access/")) {
            return json(
                route,
                has(overrides, "checkAccess") ? overrides.checkAccess : { isEnrolled: false },
            );
        }
        if (path === "/enrollments") {
            const body = has(overrides, "enrollments") ? overrides.enrollments : enrolmentsResponse();
            // Count probes (limit=1 with a status) read only pagination.total, like the real API.
            const status = url.searchParams.get("status");
            const { data, pagination } = body as { data?: Array<{ status?: string }>; pagination?: Record<string, unknown> };
            if (status && url.searchParams.get("limit") === "1" && Array.isArray(data)) {
                const matching = data.filter((enrolment) => enrolment.status === status);
                return json(route, { data: matching.slice(0, 1), pagination: { ...pagination, page: 1, limit: 1, total: matching.length, totalPages: matching.length } });
            }
            return json(route, body);
        }
        if (path === "/courses") {
            return json(route, has(overrides, "courses") ? overrides.courses : coursesResponse());
        }
        if (path === "/users") {
            return json(route, has(overrides, "users") ? overrides.users : usersResponse());
        }
        if (path === "/payments") {
            if (has(overrides, "payments")) return json(route, overrides.payments);
            // Search runs on the server: keep only payments whose fields contain the text.
            const search = url.searchParams.get("search")?.toLowerCase();
            const rows = search ? ADMIN_PAYMENTS.filter((payment) => JSON.stringify(payment).toLowerCase().includes(search)) : ADMIN_PAYMENTS;
            return json(route, paymentsResponse(rows));
        }
        if (path === "/companies") {
            return json(route, has(overrides, "companies") ? overrides.companies : ADMIN_COMPANIES);
        }
        if (path === "/instructor/stats") {
            return json(
                route,
                has(overrides, "instructorStats") ? overrides.instructorStats : INSTRUCTOR_STATS,
            );
        }
        if (path === "/blogs" || path === "/admin/blogs") {
            return json(route, has(overrides, "blogs") ? overrides.blogs : blogsResponse());
        }
        if (/^\/blogs\/[^/]+$/.test(path)) {
            return json(route, BLOG_POSTS[0]);
        }
        if (/^\/analytics\/courses\/[^/]+$/.test(path)) {
            return json(
                route,
                has(overrides, "coursePerformance")
                    ? overrides.coursePerformance
                    : COURSE_PERFORMANCE,
            );
        }
        if (path === "/companies/me/users") {
            return json(route, has(overrides, "companyUsers") ? overrides.companyUsers : usersResponse());
        }
        if (path === "/companies/me") {
            return json(route, has(overrides, "company") ? overrides.company : COMPANY_DETAIL);
        }
        if (/^\/companies\/[^/]+$/.test(path)) {
            return json(route, has(overrides, "company") ? overrides.company : COMPANY_DETAIL);
        }
        if (/^\/users\/[^/]+$/.test(path)) {
            return json(route, has(overrides, "profile") ? overrides.profile : PROFILE);
        }
        if (path === "/admin/categories") {
            return json(
                route,
                has(overrides, "adminCategories")
                    ? overrides.adminCategories
                    : adminCategoriesResponse(),
            );
        }
        if (path === "/admin/coupons") {
            return json(
                route,
                has(overrides, "adminCoupons") ? overrides.adminCoupons : adminCouponsResponse(),
            );
        }
        if (path === "/analytics/platform") {
            return json(route, PLATFORM_STATS);
        }
        if (path === "/analytics/revenue") {
            return json(route, REVENUE_STATS);
        }
        if (path === "/analytics/enrollments") {
            return json(route, ENROLLMENT_STATS);
        }
        if (path === "/analytics/enrollment-trend") {
            return json(route, ENROLLMENT_TREND);
        }
        if (path === "/analytics/revenue-trend") {
            return json(route, REVENUE_TREND);
        }
        if (path === "/analytics/top-courses") {
            return json(route, TOP_COURSES);
        }
        if (path === "/categories") {
            return json(route, has(overrides, "categories") ? overrides.categories : CATEGORIES);
        }
        if (/^\/progress\/courses\/[^/]+$/.test(path)) {
            if (has(overrides, "progress")) return json(route, overrides.progress);
            // Like the real API: a module whose enrolment is completed reports finished progress.
            const courseId = decodeURIComponent(path.split("/").pop()!);
            const enrolment = (enrolmentsResponse().data as Array<{ courseId: string; status: string }>).find((item) => item.courseId === courseId);
            if (enrolment?.status === "COMPLETED") {
                return json(route, { ...PROGRESS_SQL, courseId, progress: "100", moduleCompleted: true, videosWatched: PROGRESS_SQL.videosTotal, videosCompleted: PROGRESS_SQL.videosTotal });
            }
            return json(route, { ...PROGRESS_SQL, courseId, moduleCompleted: false });
        }
        if (/^\/courses\/[^/]+$/.test(path)) {
            return json(route, has(overrides, "course") ? overrides.course : COURSE_SQL);
        }

        recorder.unmatched.push(path);
        return json(route, { message: `not mocked: ${path}` }, 404);
    });

    return recorder;
}

/** Admin screens share the same router but different list payloads. */
export function adminApi(page: Page, overrides: ApiOverrides = {}) {
    return mockApi(page, { enrollments: adminEnrolmentsResponse(), ...overrides });
}
