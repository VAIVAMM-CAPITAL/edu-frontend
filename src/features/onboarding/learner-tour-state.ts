export const LEARNER_TOUR_EVENT = "pk-replay-learner-tour";
const PREFIX = "pk-learner-tour:v1:";
const dismissedInMemory = new Set<string>();
export function hasSeenLearnerTour(userId: string): boolean {
    if (dismissedInMemory.has(userId)) return true;
    try { return window.localStorage.getItem(`${PREFIX}${userId}`) !== null; } catch { return false; }
}
export function finishLearnerTour(userId: string, result: "completed" | "skipped"): void {
    dismissedInMemory.add(userId);
    try { window.localStorage.setItem(`${PREFIX}${userId}`, result); } catch { /* Replay remains available if storage is blocked. */ }
}
export function shouldOfferLearnerTour({ hydrated, userId, role, pathname, seen }: { hydrated: boolean; userId?: string; role?: string; pathname: string; seen: boolean }): boolean {
    return hydrated && !!userId && role === "LEARNER" && pathname === "/learner/dashboard" && !seen;
}
