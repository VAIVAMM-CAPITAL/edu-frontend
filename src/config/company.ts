import { SITE_NAME, SITE_TAGLINE } from "@/config/site";

/** Brand identity shown across the site. */
export const COMPANY = {
  brandName: SITE_NAME,
  tagline: SITE_TAGLINE,
  motto: "Master the Markets. Rule Your Future.",
} as const;

/**
 * Destination for the contact email draft; the page shows a button rather than the address.
 * NEXT_PUBLIC_CONTACT_EMAIL can override the default support inbox.
 */
export const CONTACT_EMAIL = (process.env.NEXT_PUBLIC_CONTACT_EMAIL || "").trim() || "phantommking24@gmail.com";

export const INSTAGRAM_URL = "https://www.instagram.com/phantommking24/";

export const X_URL = "https://x.com/phantommking24";
