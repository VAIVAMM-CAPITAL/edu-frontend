/**
 * Site identity used for metadata, canonical URLs and structured data.
 * Set NEXT_PUBLIC_SITE_URL to the public origin in each deployed environment.
 */
// Without the variable, a production build still points at the public site, never at localhost.
const DEFAULT_SITE_URL = process.env.NODE_ENV === "production" ? "https://phantomking.in" : "http://localhost:3000";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL).replace(/\/$/, "");
export const SITE_NAME = "Phantom King";
export const SITE_TAGLINE = "Global Trading Intelligence";
export const SITE_DESCRIPTION =
  "Learn with purpose. Explore financial markets through structured education, transparent research and practical risk tools from Phantom King.";

/** Support WhatsApp number, country code first, digits only (+91 93989 81886). */
export const SUPPORT_WHATSAPP = (process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "919398981886").replace(/\D/g, "");
