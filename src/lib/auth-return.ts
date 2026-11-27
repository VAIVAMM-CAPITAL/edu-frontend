/** Preserve a local destination through signup and email verification, including a new tab. */
const KEY = "pk-auth-return";
const MAX_AGE = 24 * 60 * 60 * 1000;
export function safeReturnPath(value: string | null | undefined): string | null {
    if (!value || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return null;
    return value;
}
export function rememberAuthReturn(value: string | null | undefined): void {
    const path = safeReturnPath(value);
    if (!path || typeof window === "undefined") return;
    try { window.localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() })); } catch { /* Query parameters still preserve the destination when storage is unavailable. */ }
}
export function readAuthReturn(): string | null {
    if (typeof window === "undefined") return null;
    try {
        const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
        if (!saved || typeof saved.at !== "number" || Date.now() - saved.at > MAX_AGE || saved.at > Date.now()) return null;
        return safeReturnPath(saved.path);
    } catch { return null; }
}
export function clearAuthReturn(): void {
    try { window.localStorage.removeItem(KEY); } catch { /* Storage is optional. */ }
}
export function authReturnHref(page: string, path?: string | null): string {
    const safe = safeReturnPath(path);
    return safe ? `${page}?redirect=${encodeURIComponent(safe)}` : page;
}
