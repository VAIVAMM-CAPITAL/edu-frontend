"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import type { Enrollment } from "@/features/enrollments/types";
import { useCourseProgress } from "@/features/progress/hooks/use-progress";
import { useAuthStore } from "@/lib/store/auth-store";
import { presentLearningProgress } from "@/lib/learning-progress";
import { Skeleton } from "@/components/ui/skeleton";

export function useEnrolmentLearningState(enrolment: Enrollment) {
    const user = useAuthStore(state => state.user);
    const query = useCourseProgress({ courseId: enrolment.courseId, enabled: enrolment.status !== "REVOKED" && !!user?.id && enrolment.userId === user.id });
    const queryClient = useQueryClient();
    const staleStatus = enrolment.status !== "REVOKED" && typeof query.data?.moduleCompleted === "boolean" && enrolment.status !== (query.data.moduleCompleted ? "COMPLETED" : "ACTIVE");
    useEffect(() => {
        if (staleStatus) void queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all() });
    }, [staleStatus, queryClient]);
    return { ...presentLearningProgress(enrolment.status, query.data, query.isError), videosWatched: query.data?.videosWatched ?? null, videosTotal: query.data?.videosTotal ?? null, isLoading: query.isLoading, isError: query.isError, retry: query.refetch };
}

export function EnrolmentProgressMeter({ state, title }: { state: ReturnType<typeof useEnrolmentLearningState>; title: string }) {
    if (state.isError) return <p className="text-xs text-[var(--ls-ink-quiet)]">Progress could not be loaded. <button type="button" className="underline" onClick={() => void state.retry()}>Try again</button></p>;
    if (state.percent === null) return state.label === "Checking progress" ? <Skeleton className="h-2 w-full max-w-sm" /> : null;
    return <div className="w-full max-w-sm space-y-1.5">
        <div className="flex items-center justify-between gap-3 text-xs text-[var(--ls-ink-quiet)]"><span>Module progress{state.videosTotal ? ` · ${state.videosWatched ?? 0} of ${state.videosTotal} videos` : ""}</span><span className="ls-nums font-medium text-[var(--ls-ink)]">{state.percent}%</span></div>
        <div role="progressbar" aria-label={`${title} module progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.percent} className="h-1.5 overflow-hidden rounded-full bg-[var(--ls-neutral-tint)]">
            <div className={`h-full rounded-full motion-safe:transition-[width] ${state.complete ? "bg-[var(--ls-ok)]" : "bg-[var(--ls-accent)]"}`} style={{ width: `${state.percent}%` }} />
        </div>
    </div>;
}
