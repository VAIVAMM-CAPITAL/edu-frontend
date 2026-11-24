import type { Course } from "./api/services/courses";
import type { User } from "@/features/auth/types";

/** Authoring previews do not create learner progress; actual enrolments still do. */
export function canTrackCourseProgress(course: Course | undefined, user: User | null): boolean {
    if (!course || !user) return false;
    if (user.role === "PLATFORM_ADMIN" || course.hasAccess) return true;
    if (user.role === "INSTRUCTOR" && course.instructorId === user.id) return false;
    return (course.accessibleSectionIds?.length ?? 0) > 0;
}
