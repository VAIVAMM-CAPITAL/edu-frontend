import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@/features/prime-landing/PrimeLandingStyles.module.css";
import { TopNav } from "@/features/prime-landing/components/ui/TopNav";
import { Footer } from "@/features/prime-landing/components/ui/Footer";
import { PublicCourseDetail } from "@/features/courses/components/public-course-detail";
import { SITE_NAME, SITE_URL, absoluteUrl } from "@/config/site";
import { fetchPublicCourse, jsonLdScript, noIndexMetadata, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ courseId: string }> };

const FALLBACK_DESCRIPTION = "A Phantom King video course on financial-market education.";

function summarise(text: string | null | undefined): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return FALLBACK_DESCRIPTION;
  return clean.length <= 160 ? clean : `${clean.slice(0, 157).trimEnd()}...`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { courseId } = await params;
  const result = await fetchPublicCourse(courseId);
  if (result.status === "missing") return noIndexMetadata("Course not found");
  // The API could not be reached: keep the page indexable but generic rather than guessing.
  if (result.status === "error") return pageMetadata({ title: "Course", description: FALLBACK_DESCRIPTION, path: `/courses/${courseId}` });
  const { course } = result;
  return pageMetadata({
    title: course.title,
    description: summarise(course.shortDescription || course.description),
    path: `/courses/${course.courseId}`,
  });
}

export default async function CoursePage({ params }: Props) {
  const { courseId } = await params;
  const result = await fetchPublicCourse(courseId);
  // Unknown or unpublished courses answer 404, not a 200 page that says "unavailable".
  if (result.status === "missing") notFound();

  const course = result.status === "ok" ? result.course : null;
  const jsonLd = course && {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: summarise(course.shortDescription || course.description),
    url: absoluteUrl(`/courses/${course.courseId}`),
    inLanguage: course.language ?? "English",
    ...(course.level ? { educationalLevel: course.level.charAt(0) + course.level.slice(1).toLowerCase() } : {}),
    provider: { "@type": "EducationalOrganization", name: SITE_NAME, url: SITE_URL },
  };

  return (
    <div className="primeLanding min-h-screen pb-24 pt-16 lg:pb-0">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />}
      <TopNav />
      <PublicCourseDetail courseId={courseId} />
      <Footer />
    </div>
  );
}
