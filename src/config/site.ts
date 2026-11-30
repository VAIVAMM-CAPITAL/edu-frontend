/**
 * Site identity used for metadata, canonical URLs and structured data.
 * Set NEXT_PUBLIC_SITE_URL to the public origin in each deployed environment.
 */
const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
if (!configuredSiteUrl && process.env.NODE_ENV === "production") {
    throw new Error("NEXT_PUBLIC_SITE_URL must be set to the public origin (for example https://example.com).");
}
export const SITE_URL = (configuredSiteUrl || "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Phantom King";
export const SITE_TAGLINE = "Global Trading Intelligence";
export const SITE_DESCRIPTION =
  "Learn with purpose. Explore financial markets through structured education, transparent research and practical risk tools from Phantom King.";

/** Support WhatsApp number, country code first, digits only (+91 93989 81886). */
export const SUPPORT_WHATSAPP = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "").replace(/\D/g, "");
