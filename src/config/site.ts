/**
 * Site identity used for metadata, canonical URLs and structured data.
 * Set NEXT_PUBLIC_SITE_URL to the public origin in each deployed environment.
 */
const PRODUCTION_SITE_URL = "https://phantomking.in";

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured;
  // A production build with no setting must never publish localhost in canonical,
  // Open Graph, sitemap or structured-data URLs.
  return process.env.NODE_ENV === "production" ? PRODUCTION_SITE_URL : "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl().replace(/\/$/, "");
export const SITE_NAME = "Phantom King";
export const SITE_TAGLINE = "Global Trading Intelligence";
export const SITE_DESCRIPTION =
  "Learn with purpose. Explore financial markets through structured education, transparent research and practical risk tools from Phantom King.";
/** Default social-sharing image (1200x630). */
export const SITE_OG_IMAGE = "/og-image.png";

/** Absolute URL on this site for a path such as "/about". */
export function absoluteUrl(path = "/"): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!path || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
