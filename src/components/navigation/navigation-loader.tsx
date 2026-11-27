"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { PageLoader } from "@/components/ui/page-loader";

/** Longest a page change may show the loader before it is assumed abandoned. */
const GIVE_UP_MS = 20000;
/** A click or Back/Forward that starts no page request by now was cancelled or served from cache. */
const NO_REQUEST_MS = 2500;

const routeKey = (url: URL) => `${url.pathname}${url.search}`;

/** True when following this link moves to another page inside the app. */
function isInAppPageChange(anchor: HTMLAnchorElement, event: MouseEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (anchor.target && anchor.target !== "_self") return false;
    if (anchor.hasAttribute("download") || anchor.getAttribute("rel")?.includes("external")) return false;
    const href = anchor.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) return false;
    let next: URL;
    try {
        next = new URL(anchor.href, window.location.href);
    } catch {
        return false;
    }
    if (next.origin !== window.location.origin) return false;
    // Same page (or only a #section on it): nothing to load.
    return routeKey(next) !== routeKey(new URL(window.location.href));
}

/** A Next.js page fetch (not a prefetch, not a server action), started by Link, router.push/replace or back/forward. */
function isPageFetch(init?: RequestInit) {
    const headers = init?.headers;
    if (!headers) return false;
    const get = (name: string) => {
        if (headers instanceof Headers) return headers.get(name);
        if (Array.isArray(headers)) return headers.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1] ?? null;
        const record = headers as Record<string, string>;
        const key = Object.keys(record).find((item) => item.toLowerCase() === name.toLowerCase());
        return key ? record[key] : null;
    };
    return get("rsc") === "1" && !get("next-router-prefetch") && !get("next-router-segment-prefetch") && !get("next-action");
}

/**
 * The Phantom King loader for moving between pages: link clicks, code
 * navigation (router.push / replace), and the browser's Back and Forward.
 * It appears in the middle of the screen only when a page change takes more
 * than a moment, and closes as soon as the new page is in place.
 */
export function NavigationLoader() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const current = `${pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`;
    const [active, setActive] = useState(false);
    const timers = useRef<number[]>([]);
    const inFlight = useRef(0);
    // The address the screen currently shows, to tell a pending change from one already done.
    const shown = useRef(current);
    const clearTimers = () => {
        timers.current.forEach((id) => window.clearTimeout(id));
        timers.current = [];
    };

    // The page changed: whatever was loading has arrived.
    useEffect(() => {
        shown.current = current;
        setActive(false);
        clearTimers();
    }, [current]);

    useEffect(() => {
        const stop = () => {
            setActive(false);
            clearTimers();
        };
        const start = () => {
            setActive(true);
            clearTimers();
            timers.current.push(window.setTimeout(stop, GIVE_UP_MS));
            // A prevented link, or a page Next.js already has, sends no request.
            timers.current.push(window.setTimeout(() => {
                if (inFlight.current === 0) stop();
            }, NO_REQUEST_MS));
        };
        const onClick = (event: MouseEvent) => {
            const anchor = (event.target as Element | null)?.closest?.("a");
            if (anchor instanceof HTMLAnchorElement && isInAppPageChange(anchor, event)) start();
        };
        // Back/Forward: Next.js may already have shown the cached page by the
        // time this runs; only wait when the screen is still on the old address.
        const onPopState = () => {
            if (routeKey(new URL(window.location.href)) !== shown.current) start();
        };

        // Next.js fetches the next page itself for router.push/replace and
        // uncached back/forward; watching those requests covers navigation
        // that does not come from a link click.
        const originalFetch = window.fetch;
        const watchedFetch: typeof window.fetch = (input, init) => {
            let page = false;
            try {
                page = isPageFetch(init);
            } catch {
                // Never let the loader get in the way of a request.
            }
            const request = originalFetch(input, init);
            if (!page) return request;
            inFlight.current += 1;
            start();
            const settle = () => {
                inFlight.current = Math.max(0, inFlight.current - 1);
                // The new page renders right after its data arrives; if the
                // address does not change (a redirect back, an error), close anyway.
                if (inFlight.current === 0) timers.current.push(window.setTimeout(stop, 1200));
            };
            request.then(settle, settle);
            return request;
        };
        window.fetch = watchedFetch;

        document.addEventListener("click", onClick, true);
        window.addEventListener("popstate", onPopState);
        return () => {
            document.removeEventListener("click", onClick, true);
            window.removeEventListener("popstate", onPopState);
            if (window.fetch === watchedFetch) window.fetch = originalFetch;
            clearTimers();
        };
    }, []);

    if (!active) return null;
    // A short delay inside PageLoader keeps instant page changes from flashing it.
    return <PageLoader variant="screen" label="Loading" delay={180} hints />;
}
