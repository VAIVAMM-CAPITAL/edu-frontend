/**
 * Browser calls go to same-origin /api (proxied to the backend by Next.js), so
 * the HTTP-only session cookies are sent automatically. Server-side rendering
 * calls the backend directly and is always anonymous.
 */
export function apiBaseUrl(): string {
  if (typeof window !== "undefined") return "/api";
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
}
