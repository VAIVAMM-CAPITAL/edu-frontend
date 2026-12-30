import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { MARKET_COOKIE, MARKET_HEADER, isMarketCode, marketForCountry, type MarketCode } from "@/lib/market";
const publicRoutes = [
    "/login",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/privacy-policy",
    "/terms-of-service",
    "/risk-disclosure",
];
/** Signed-in users are sent to their dashboard from these. Emailed links
 * (/reset-password, /verify-email) are not listed: they must always open. */
const authRoutes = [
    "/login",
    "/signup",
    "/forgot-password",
];
const roleBasedRoutes: Record<string, string[]> = {
    LEARNER: [
        "/learner/dashboard",
        "/learner/live-classes",
        "/learner/my-courses",
        "/learner/profile",
        "/learner/settings",
        "/learner/certificates",
        "/learner/payments",
        "/learner/invoices",
        "/learner/plan-payment",
        "/learner/course",
        "/learner/categories",
        "/learner/checkout",
        "/learner/cart",
        "/learner/payment/success",
        "/learner/payment/failure",
    ],
    INSTRUCTOR: ["/instructor"],
    CORPORATE_ADMIN: ["/corporate"],
    PLATFORM_ADMIN: ["/admin", "/instructor"],
    CONTENT_ADMIN: ["/admin/blogs", "/admin/account"],
};
const publicPrefixes = ["/courses", "/about", "/contact", "/news", "/blogs"];
/** Pages any signed-in role may open: the public information pages and the shared learner pages. */
const commonRoutes = [
    ...publicPrefixes,
    "/privacy-policy",
    "/terms-of-service",
    "/risk-disclosure",
    "/unauthorized",
    "/learner/profile",
    "/learner/cart",
    "/learner/courses",
    "/learner/plan-payment", // any authenticated role may purchase a plan
];
/** The admin site is the "admin." host of the main site (admin.phantomking.in). */
const ADMIN_HOST_PREFIX = "admin.";
/** What the admin site serves; every other page belongs to the main site. */
const adminSitePrefixes = ["/admin", "/instructor", ...publicRoutes, "/unauthorized", "/dashboard"];
const isUnder = (pathname: string, prefixes: string[]) => prefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
/** A host with a separate admin site: a real domain (not localhost, an IP or a vercel.app preview). */
function hasAdminSite(hostname: string): boolean {
    return hostname.includes(".") && !/^[\d.]+$/.test(hostname) && !hostname.endsWith(".vercel.app");
}
/**
 * Admin pages live on admin.<site>, everything else on the main site. Returns the
 * redirect to the right host, or null when the request is already on it.
 */
function hostRedirect(request: NextRequest): NextResponse | null {
    const { pathname } = request.nextUrl;
    const host = requestHost(request);
    const hostname = host.replace(/:\d+$/, "");
    if (!hasAdminSite(hostname)) return null;
    const target = request.nextUrl.clone();
    target.host = host;
    if (hostname.startsWith(ADMIN_HOST_PREFIX)) {
        if (pathname === "/") {
            target.pathname = "/admin/dashboard";
            return NextResponse.redirect(target);
        }
        if (isUnder(pathname, adminSitePrefixes)) return null;
        target.host = host.slice(ADMIN_HOST_PREFIX.length);
        return NextResponse.redirect(target);
    }
    if (!isUnder(pathname, ["/admin"])) return null;
    target.host = ADMIN_HOST_PREFIX + host.replace(/^www\./, "");
    return NextResponse.redirect(target);
}
/** The host the visitor asked for (Vercel passes it in x-forwarded-host). */
function requestHost(request: NextRequest): string {
    return (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host).split(",")[0].trim();
}
/** The shared cookie domain the API uses for both sites (".phantomking.in"), if any. */
function sharedCookieDomain(hostname: string): string | undefined {
    if (!hasAdminSite(hostname)) return undefined;
    return "." + hostname.replace(/^(admin|www)\./, "");
}
function decodeJwtPayload(token: string): {
    role?: string;
} | null {
    try {
        const parts = token.split(".");
        if (parts.length !== 3)
            return null;
        const payload = parts[1];
        const paddedPayload = payload + "=".repeat((4 - (payload.length % 4)) % 4);
        const decoded = Buffer.from(paddedPayload, "base64").toString("utf-8");
        return JSON.parse(decoded);
    }
    catch {
        return null;
    }
}
function getDashboardRoute(role: string): string {
    const roleToRoute: Record<string, string> = {
        LEARNER: "/learner/dashboard",
        PLATFORM_ADMIN: "/admin/dashboard",
        INSTRUCTOR: "/instructor/dashboard",
        CORPORATE_ADMIN: "/corporate/dashboard",
        CONTENT_ADMIN: "/admin/blogs",
    };
    return roleToRoute[role] || "/learner/dashboard";
}
/** Visitor's market: their saved choice, else the country their host or CDN detected. */
function detectMarket(request: NextRequest): MarketCode {
    const chosen = request.cookies.get(MARKET_COOKIE)?.value;
    if (isMarketCode(chosen))
        return chosen;
    const country = request.headers.get("x-vercel-ip-country") ||
        request.headers.get("cf-ipcountry") ||
        request.headers.get("cloudfront-viewer-country");
    return marketForCountry(country);
}
export function proxy(request: NextRequest) {
    // API calls are proxied to the backend: tell it which country's prices to use.
    if (request.nextUrl.pathname.startsWith("/api/")) {
        if (request.headers.get(MARKET_HEADER))
            return NextResponse.next();
        const headers = new Headers(request.headers);
        headers.set(MARKET_HEADER, detectMarket(request));
        return NextResponse.next({ request: { headers } });
    }
    const response = route(request);
    if (!request.cookies.get(MARKET_COOKIE)) {
        response.cookies.set(MARKET_COOKIE, detectMarket(request), { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    }
    return response;
}
function route(request: NextRequest): NextResponse {
    const { pathname } = request.nextUrl;
    if (!pathname.startsWith("/_next") && pathname !== "/manifest.json") {
        const redirect = hostRedirect(request);
        if (redirect) return redirect;
    }
    // The sign-in form must always be reachable. Cookie presence or a decoded
    // JWT is not evidence that a database session is still active.
    if (authRoutes.some(path => pathname === path || pathname.startsWith(path + "/"))) {
        const response = NextResponse.next();
        response.headers.set("Cache-Control", "private, no-store");
        // Our own "session ended" redirects clear the cookies. A link from another site
        // (Sec-Fetch-Site: cross-site) cannot sign a visitor out this way.
        const fetchSite = request.headers.get("sec-fetch-site");
        const sameSite = !fetchSite || fetchSite === "same-origin" || fetchSite === "same-site" || fetchSite === "none";
        if (sameSite && ["session_revoked", "session_ended", "session_expired"].includes(request.nextUrl.searchParams.get("reason") ?? "")) {
            const domain = sharedCookieDomain(requestHost(request).replace(/:\d+$/, ""));
            for (const name of ["pk_at", "pk_rt", "pk_lock", "auth-token"]) {
                response.cookies.set(name, "", { path: "/", maxAge: 0, httpOnly: name !== "auth-token", sameSite: "lax" });
                if (domain && name !== "auth-token") response.headers.append("Set-Cookie", `${name}=; Path=/; Domain=${domain}; Max-Age=0; HttpOnly; SameSite=Lax; Secure`);
            }
        }
        return response;
    }

    // HTTP-only session cookies set by the API. The role is read only to route
    // between dashboards; every API call is still authorized on the server.
    const accessToken = request.cookies.get("pk_at")?.value;
    const hasSession = !!accessToken || !!request.cookies.get("pk_rt")?.value || !!request.cookies.get("pk_lock")?.value;
    const token = hasSession ? accessToken ?? "" : undefined;
    // "/dashboard" is not a page of its own: signed in, it opens the homepage
    // (checked against the server by app/dashboard); otherwise the sign-in form,
    // or the sign-up form when the visitor came from it.
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
        if (hasSession) return NextResponse.next();
        let from = "";
        try { from = new URL(request.headers.get("referer") ?? "").pathname; } catch { from = ""; }
        return NextResponse.redirect(new URL(from.startsWith("/signup") ? "/signup" : "/login", request.url));
    }
    if (pathname.startsWith("/learner/checkout")) {
        const cartUrl = request.nextUrl.clone();
        cartUrl.pathname = "/learner/cart";
        return NextResponse.redirect(cartUrl);
    }
    if (pathname === "/" ||
        pathname === "/manifest.json" ||
        pathname.startsWith("/api") ||
        pathname.startsWith("/_next"))
        return NextResponse.next();
    const isPublicPrefix = publicPrefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
    const isPublicRoute = publicRoutes.some((route) => pathname.startsWith(route));
    if (!hasSession) {
        if (isPublicRoute || isPublicPrefix)
            return NextResponse.next();
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("redirect", pathname + request.nextUrl.search); // keep ?coupon= and other query values
        return NextResponse.redirect(loginUrl);
    }
    // Emailed links work whether or not this browser is signed in.
    if (pathname.startsWith("/reset-password") || pathname.startsWith("/verify-email"))
        return NextResponse.next();
    // Only a refresh cookie: the client renews the access token on its first API call.
    if (!token) return NextResponse.next();
    const payload = decodeJwtPayload(token);
    const userRole = payload?.role || "LEARNER";
    const dashboardRoute = getDashboardRoute(userRole);
    const isAuthRoute = authRoutes.some((route) => pathname.startsWith(route));
    const isCommonRoute = commonRoutes.some((route) => pathname.startsWith(route));
    if (!payload?.role) {
        if (isAuthRoute)
            return NextResponse.next();
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("redirect", pathname + request.nextUrl.search); // keep ?coupon= and other query values
        return NextResponse.redirect(loginUrl);
    }
    if (isAuthRoute) {
        if (pathname === dashboardRoute)
            return NextResponse.next();
        return NextResponse.redirect(new URL(dashboardRoute, request.url));
    }
    const hasAccess = roleBasedRoutes[userRole]?.some((route) => pathname.startsWith(route)) ??
        false;
    if (!hasAccess && !isCommonRoute) {
        if (pathname === dashboardRoute)
            return NextResponse.next();
        return NextResponse.redirect(new URL(dashboardRoute, request.url));
    }
    return NextResponse.next();
}
export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|pdf)$).*)",
    ],
};
