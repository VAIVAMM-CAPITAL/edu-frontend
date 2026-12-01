import { expect, test, type APIRequestContext } from "@playwright/test";

/** admin.<site> serves the admin pages; the main site serves everything else. */

const port = (baseURL: string) => new URL(baseURL).port;

/** Requests the local server as if it were served on the URL's host (Node does not resolve *.localhost). */
async function redirectOf(request: APIRequestContext, url: string) {
    const target = new URL(url);
    const response = await request.get(`http://127.0.0.1:${target.port}${target.pathname}${target.search}`, { maxRedirects: 0, headers: { host: target.host } });
    return { status: response.status(), location: response.headers()["location"] ?? null };
}

test("the main site sends admin pages to the admin site, keeping the path and query", async ({ request, baseURL }) => {
    const p = port(baseURL!);
    expect(await redirectOf(request, `http://site.localhost:${p}/admin/payments?status=PAID`)).toEqual({ status: 307, location: `http://admin.site.localhost:${p}/admin/payments?status=PAID` });
    expect(await redirectOf(request, `http://www.site.localhost:${p}/admin`)).toEqual({ status: 307, location: `http://admin.site.localhost:${p}/admin` });
});

test("the admin site opens on the dashboard and sends learner and public pages to the main site", async ({ request, baseURL }) => {
    const p = port(baseURL!);
    expect(await redirectOf(request, `http://admin.site.localhost:${p}/`)).toEqual({ status: 307, location: `http://admin.site.localhost:${p}/admin/dashboard` });
    expect(await redirectOf(request, `http://admin.site.localhost:${p}/courses?coupon=X`)).toEqual({ status: 307, location: `http://site.localhost:${p}/courses?coupon=X` });
    expect(await redirectOf(request, `http://admin.site.localhost:${p}/learner/dashboard`)).toEqual({ status: 307, location: `http://site.localhost:${p}/learner/dashboard` });
});

test("sign-in and the admin and course-editor pages stay on the admin site", async ({ request, baseURL }) => {
    const p = port(baseURL!);
    expect((await redirectOf(request, `http://admin.site.localhost:${p}/login`)).status).toBe(200);
    const admin = await redirectOf(request, `http://admin.site.localhost:${p}/admin/courses`);
    expect(admin.location).toBe(`/login?redirect=%2Fadmin%2Fcourses`);
    const editor = await redirectOf(request, `http://admin.site.localhost:${p}/instructor/courses/c1/edit`);
    expect(editor.location).toBe(`/login?redirect=%2Finstructor%2Fcourses%2Fc1%2Fedit`);
});

test("localhost and vercel previews keep every page on one host", async ({ request, baseURL }) => {
    const signedOutAdmin = await redirectOf(request, `${baseURL}/admin/dashboard`);
    expect(signedOutAdmin.location).toBe("/login?redirect=%2Fadmin%2Fdashboard");
});
