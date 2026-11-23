import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

/** Areas behind sign-in or without value in search results. */
const PRIVATE_PATHS = [
  "/api/",
  "/admin/",
  "/instructor/",
  "/corporate/",
  "/learner/",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/unauthorized",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      // Not used for training: blocked as before. Remove an entry to allow that crawler.
      { userAgent: ["GPTBot", "ChatGPT-User", "CCBot", "anthropic-ai"], disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
