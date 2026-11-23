import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";
import { fetchPublishedCourses } from "@/lib/seo";

// Course URLs come from the API; refresh the list hourly.
export const revalidate = 3600;

/** Public, indexable pages only. Sign-in, account and checkout pages are left out. */
const STATIC_PAGES: Array<{ path: string; changeFrequency: "daily" | "weekly" | "monthly" | "yearly"; priority: number }> = [
  { path: "", changeFrequency: "weekly", priority: 1.0 },
  { path: "/courses", changeFrequency: "daily", priority: 0.9 },
  { path: "/about", changeFrequency: "monthly", priority: 0.7 },
  { path: "/signup", changeFrequency: "monthly", priority: 0.6 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
  { path: "/risk-disclosure", changeFrequency: "yearly", priority: 0.3 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms-of-service", changeFrequency: "yearly", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await fetchPublishedCourses();
  return [
    // Static pages carry no lastModified: a fresh date on every request would be a false signal.
    ...STATIC_PAGES.map(({ path, changeFrequency, priority }) => ({
      url: `${SITE_URL}${path}`,
      changeFrequency,
      priority,
    })),
    ...courses.map((course) => ({
      url: `${SITE_URL}/courses/${course.courseId}`,
      lastModified: course.updatedAt ? new Date(course.updatedAt) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
