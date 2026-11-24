import { isVisibleLearningCourse } from "./catalogue-visibility";
import type { Enrollment } from "@/features/enrollments/types";
import type { Course } from "@/lib/api/services/courses";
import type { CourseProgress } from "@/lib/api/services/progress";
import type { LibraryModule } from "./video-library.api";

/** Continue is a personal queue, never a filter on the catalogue or purchased library. */
export function continueCandidates(enrollments: Enrollment[], courses: Course[], library: LibraryModule[]): Course[] {
    const owned = new Set(enrollments.filter(item => ["ACTIVE", "COMPLETED"].includes(item.status)).map(item => item.courseId));
    const playable = new Set(library.filter(item => item.videoCount > 0).map(item => item.courseId));
    return courses.filter(course => isVisibleLearningCourse(course) && owned.has(course.courseId) && playable.has(course.courseId));
}

export function isModuleComplete(progress: CourseProgress): boolean {
    if (typeof progress.moduleCompleted === "boolean") return progress.moduleCompleted;
    // Old servers: states are stronger evidence than a stored percentage or a historical certificate.
    if (progress.lessons) return progress.lessons.length > 0 && progress.lessons.every(lesson => lesson.completed);
    return Number(progress.progress) >= 100;
}
