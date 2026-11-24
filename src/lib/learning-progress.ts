import type { CourseProgress } from "./api/services/progress";
import type { StatusTone } from "@/components/learning/status-pill";

/** Shared by the player and My Learning: no independently calculated percentages. */
export function learningProgressPercentage(value: unknown): number {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? Math.min(100, Math.max(0, Math.round(numeric))) : 0;
}

export function presentLearningProgress(status: string, progress: CourseProgress | null | undefined, failed = false): {
    label: string; tone: StatusTone; percent: number | null; complete: boolean;
} {
    if (status === "REVOKED" || progress === null) return { label: status === "REVOKED" ? "Revoked" : "Access unavailable", tone: "risk", percent: null, complete: false };
    if (failed) return { label: "Progress unavailable", tone: "warn", percent: null, complete: false };
    if (!progress) return { label: "Checking progress", tone: "neutral", percent: null, complete: false };
    const complete = progress.moduleCompleted === true;
    return { label: complete ? "Completed" : "In progress", tone: complete ? "ok" : "accent", percent: learningProgressPercentage(progress.progress), complete };
}
