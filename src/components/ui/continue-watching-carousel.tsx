"use client";

import { CourseCarousel } from "./course-carousel";
import type { Course } from "@/lib/api/services/courses";

export function ContinueWatchingCarousel({ courses, className }: { courses: Course[]; className?: string }) {
    return <CourseCarousel title="Continue learning" courses={courses} className={className} intent="continue" />;
}
