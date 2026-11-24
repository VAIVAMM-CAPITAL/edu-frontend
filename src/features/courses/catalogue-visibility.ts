/** Withdrawn placeholders never appear in learner browsing; historical records stay intact. */
const WITHDRAWN_COURSE_IDS = new Set(["c120c807-3683-4fd7-b46c-0bb560786139"]);

type CatalogueCourse = { status?: string; availableVideoCount?: number; videoCount?: number };
export function isVisibleLearningCourse(course: CatalogueCourse & { courseId: string; course?: CatalogueCourse | null }): boolean {
    const content = course.course ?? course;
    return !WITHDRAWN_COURSE_IDS.has(course.courseId)
        && content.status !== "ARCHIVED" && content.status !== "DRAFT"
        && content.availableVideoCount !== 0 && content.videoCount !== 0;
}
