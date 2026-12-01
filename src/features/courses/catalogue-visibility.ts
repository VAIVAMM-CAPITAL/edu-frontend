/** Withdrawn placeholders never appear in learner browsing; historical records stay intact. */
const WITHDRAWN_COURSE_IDS = new Set(["c120c807-3683-4fd7-b46c-0bb560786139"]);

type CatalogueCourse = { status?: string; availableVideoCount?: number; videoCount?: number };
export function isVisibleLearningCourse(course: CatalogueCourse & { courseId: string; course?: CatalogueCourse | null }, { allowUpcoming = false }: { allowUpcoming?: boolean } = {}): boolean {
    const content = course.course ?? course;
    return !WITHDRAWN_COURSE_IDS.has(course.courseId)
        && content.status !== "ARCHIVED" && content.status !== "DRAFT"
        && (allowUpcoming || (content.availableVideoCount !== 0 && content.videoCount !== 0));
}

/**
 * A learner's own enrolment stays listed in "My courses" even before its videos are
 * uploaded (the card then offers the curriculum). Only withdrawn, archived or draft
 * modules are left out, as in the catalogue.
 */
export function isListedEnrolment(enrolment: { courseId: string; course?: CatalogueCourse | null }): boolean {
    const content = enrolment.course ?? {};
    return !WITHDRAWN_COURSE_IDS.has(enrolment.courseId) && content.status !== "ARCHIVED" && content.status !== "DRAFT";
}
