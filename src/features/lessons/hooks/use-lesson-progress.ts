import { useCallback, useEffect, useRef } from "react";
import { useUpdateProgress } from "@/features/progress/hooks/use-progress";
import type { UnlockedLesson } from "@/lib/api/services/progress";

interface UseSaveVideoProgressOptions {
    lessonId: string;
    courseId: string;
    enabled?: boolean;
    /** How often progress is saved while the video plays. */
    intervalMs?: number;
    /** Called once when a save finishes the video and the API opens the next lesson. */
    onUnlocked?: (lesson: UnlockedLesson) => void;
}

/** A jump bigger than this between two player updates is a seek, not playback. */
const MAX_PLAYBACK_STEP_SECONDS = 3;

/**
 * Reports what the learner actually played. Seconds are counted only from
 * continuous playback (seeking adds nothing); the server decides when the
 * video counts as watched to the end.
 */
export function useSaveVideoProgress({ lessonId, courseId, enabled = true, intervalMs = 10_000, onUnlocked }: UseSaveVideoProgressOptions) {
    const unlocked = useRef(onUnlocked);
    unlocked.current = onUnlocked;
    const updateProgress = useUpdateProgress();
    const mutate = useRef(updateProgress.mutateAsync);
    mutate.current = updateProgress.mutateAsync;
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const announced = useRef(new Set<string>());
    const state = useRef({ lastTime: -1, played: 0, position: 0, lastQueuedPosition: -1, lastSaved: Date.now() });

    const flush = useCallback(() => {
        const s = state.current;
        if (!enabled || !lessonId || (s.played < 1 && s.position === 0)) return;
        if (s.played < 1 && Math.floor(s.position) === s.lastQueuedPosition) return;
        const timeSpent = Math.floor(s.played);
        s.played -= timeSpent;
        s.lastSaved = Date.now();
        const position = Math.floor(s.position);
        s.lastQueuedPosition = position;
        // Preserve save order: a late periodic response must not overwrite the
        // completion response, and pause/end must not discard each other's callbacks.
        queue.current = queue.current.catch(() => undefined).then(async () => {
            try {
                const data = await mutate.current({ courseId, dto: { lessonId, lastPosition: position, timeSpent } });
                if (data?.nextUnlocked && !announced.current.has(data.nextUnlocked.lessonId)) {
                    announced.current.add(data.nextUnlocked.lessonId);
                    unlocked.current?.(data.nextUnlocked);
                }
            } catch {
                // Keep unsaved watching time for the next pause/playback save.
                s.played += timeSpent;
                s.lastQueuedPosition = -1;
            }
        });
    }, [enabled, courseId, lessonId]);

    const saveProgress = useCallback((currentTime: number, duration?: number) => {
        if (!enabled) return;
        const s = state.current;
        if (s.lastTime >= 0) {
            const step = currentTime - s.lastTime;
            if (step > 0 && step <= MAX_PLAYBACK_STEP_SECONDS) s.played += step;
        }
        s.lastTime = currentTime;
        s.position = currentTime;
        if (Date.now() - s.lastSaved >= intervalMs || (duration && duration > 0 && currentTime >= duration - 1 && Math.floor(currentTime) > s.lastQueuedPosition)) flush();
    }, [enabled, intervalMs, flush]);

    /** Pause or end of the video: save now so the Next button updates at once. */
    const saveNow = useCallback((currentTime?: number) => {
        if (currentTime !== undefined) saveProgress(currentTime);
        flush();
    }, [saveProgress, flush]);

    // New lesson: start counting from scratch; leaving a lesson saves what was played.
    useEffect(() => {
        state.current = { lastTime: -1, played: 0, position: 0, lastQueuedPosition: -1, lastSaved: Date.now() };
        return () => flush();
    }, [lessonId, flush]);

    return { saveProgress, saveNow, isSaving: updateProgress.isPending };
}
