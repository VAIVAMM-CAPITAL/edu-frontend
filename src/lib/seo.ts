import type { Metadata } from "next";
import { SITE_NAME, SITE_OG_IMAGE, absoluteUrl } from "@/config/site";

interface PageMetadataInput {
  /** Page title without the brand; the root layout's title template adds " | Phantom King". */
  title: string;
  description: string;
  /** Path on this site, e.g. "/about". Used for the canonical and Open Graph URL. */
  path: string;
  /** Keeps the page out of search results (account, checkout and other utility pages). */
  noindex?: boolean;
  /** Absolute or site-relative image for link previews; defaults to the site image. */
  image?: string | null;
  keywords?: string[];
}

/**
 * One place that builds a page's search and social metadata, so every page gets a
 * single canonical URL and a preview image. (A page's own `openGraph` replaces the
 * root one entirely in Next.js, which is why pages must repeat the image.)
 */
export function pageMetadata({ title, description, path, noindex = false, image, keywords }: PageMetadataInput): Metadata {
  const url = absoluteUrl(path);
  const imageUrl = image === null ? null : absoluteUrl(image ?? SITE_OG_IMAGE);
  const shareTitle = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: shareTitle,
      description,
      url,
      ...(imageUrl ? { images: [{ url: imageUrl, width: 1200, height: 630, alt: shareTitle }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}

/** Pages with no value in search results: login, password reset, checkout, dashboards. */
export function noIndexMetadata(title: string): Metadata {
  return { title, robots: { index: false, follow: false } };
}

/** Server-side base URL of the backend API (the same one the /api rewrite proxies to). */
function apiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000").replace(/\/$/, "");
}

export interface PublicCourseSummary {
  courseId: string;
  title: string;
  slug?: string | null;
  description?: string | null;
  shortDescription?: string | null;
  thumbnail?: string | null;
  level?: string | null;
  language?: string | null;
  updatedAt?: string | null;
  category?: { name?: string | null } | null;
}

export type PublicCourseResult =
  | { status: "ok"; course: PublicCourseSummary }
  /** The API answered 404: no such course, or it is not published. */
  | { status: "missing" }
  /** The API could not be reached; say nothing about the course. */
  | { status: "error" };

/** Published course for metadata and structured data. */
export async function fetchPublicCourse(courseId: string): Promise<PublicCourseResult> {
  try {
    const response = await fetch(`${apiBase()}/courses/${encodeURIComponent(courseId)}`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) return { status: "missing" };
    if (!response.ok) return { status: "error" };
    return { status: "ok", course: (await response.json()) as PublicCourseSummary };
  } catch {
    return { status: "error" };
  }
}

/** Serialises structured data for a <script type="application/ld+json"> tag without allowing "</script>" to end it early. */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** Every published course (for the sitemap); empty when the API is unreachable. */
export async function fetchPublishedCourses(): Promise<PublicCourseSummary[]> {
  const courses: PublicCourseSummary[] = [];
  try {
    for (let page = 1; page <= 20; page += 1) {
      const response = await fetch(`${apiBase()}/courses?limit=50&page=${page}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) break;
      const body = (await response.json()) as { data?: PublicCourseSummary[]; pagination?: { totalPages?: number } };
      courses.push(...(body.data ?? []));
      if (page >= (body.pagination?.totalPages ?? 1)) break;
    }
  } catch {
    /* the sitemap still lists the static pages */
  }
  return courses;
}
