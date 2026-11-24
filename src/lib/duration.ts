/** Stored video durations and watch times are seconds, never rounded minutes. */
export function formatDuration(seconds?: number | null): string {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) return "—";
    const total = Math.round(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainder = total % 60;
    return [hours ? `${hours}h` : "", minutes ? `${minutes}m` : "", remainder || total === 0 ? `${remainder}s` : ""].filter(Boolean).join(" ");
}

type TimedLesson = { type: string; duration?: number | null };
type TimedSection = { lessons?: readonly TimedLesson[] };

/** Missing video metadata makes the total unknown, rather than falsely shorter. */
export function getVideoDuration(lessons?: readonly TimedLesson[]): number | null {
    if (!lessons) return null;
    let seconds = 0;
    for (const lesson of lessons) {
        if (lesson.type !== "VIDEO") continue;
        if (typeof lesson.duration !== "number" || !Number.isFinite(lesson.duration) || lesson.duration <= 0) return null;
        seconds += lesson.duration;
    }
    return seconds;
}

export function getCourseVideoDuration(sections?: readonly TimedSection[]): number | null {
    if (!sections || sections.some(section => !section.lessons)) return null;
    return getVideoDuration(sections.flatMap(section => section.lessons || []));
}
