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
    const mutate = useRef(updateProgress.mutate);
    mutate.current = updateProgress.mutate;
    const state = useRef({ lastTime: -1, played: 0, position: 0, lastSaved: Date.now() });

    const flush = useCallback(() => {
        const s = state.current;
        if (!enabled || !lessonId || (s.played < 1 && s.position === 0)) return;
        const timeSpent = Math.floor(s.played);
        s.played -= timeSpent;
        s.lastSaved = Date.now();
        mutate.current({ courseId, dto: { lessonId, lastPosition: Math.floor(s.position), timeSpent } }, {
            onSuccess: (data) => {
                if (data?.nextUnlocked) unlocked.current?.(data.nextUnlocked);
            },
        });
    }, [enabled, courseId, lessonId]);

    const saveProgress = useCallback((currentTime: number) => {
        if (!enabled) return;
        const s = state.current;
        if (s.lastTime >= 0) {
            const step = currentTime - s.lastTime;
            if (step > 0 && step <= MAX_PLAYBACK_STEP_SECONDS) s.played += step;
        }
        s.lastTime = currentTime;
        s.position = currentTime;
        if (Date.now() - s.lastSaved >= intervalMs) flush();
    }, [enabled, intervalMs, flush]);

    /** Pause or end of the video: save now so the Next button updates at once. */
    const saveNow = useCallback((currentTime?: number) => {
        if (currentTime !== undefined) saveProgress(currentTime);
        flush();
    }, [saveProgress, flush]);

    // New lesson: start counting from scratch; leaving a lesson saves what was played.
    useEffect(() => {
        state.current = { lastTime: -1, played: 0, position: 0, lastSaved: Date.now() };
        return () => flush();
    }, [lessonId, flush]);

    return { saveProgress, saveNow, isSaving: updateProgress.isPending };
}
