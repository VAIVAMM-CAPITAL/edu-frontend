import type { Metadata } from "next";
import "@/features/prime-landing/PrimeLandingStyles.module.css";
import { TopNav } from "@/features/prime-landing/components/ui/TopNav";
import { Footer } from "@/features/prime-landing/components/ui/Footer";
import { PublishedCourseGroups } from "@/features/courses/components/published-course-groups";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Courses",
  description:
    "Browse Phantom King video courses on forex, gold and crypto markets, risk management and trading fundamentals. Explore the published videos in each learning path.",
  path: "/courses",
});

export default function CoursesPage() {
  return (
    <div className="primeLanding min-h-screen pt-24">
      <TopNav />
      <main>
        <h1 className="sr-only">Phantom King courses</h1>
        <PublishedCourseGroups />
      </main>
      <Footer />
    </div>
  );
}
