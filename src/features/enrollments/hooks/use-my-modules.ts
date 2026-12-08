"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";
import { progressApi, type CourseProgress } from "@/lib/api/services/progress";
import { useAuthStore } from "@/lib/store/auth-store";
import { useEnrollments } from "./use-enrollments";
import { useVideoLibrary, type LibraryModule } from "@/features/courses/video-library.api";
import { isModuleComplete } from "@/features/courses/continue-learning";
import type { Enrollment } from "../types";

export interface MyModule {
    courseId: string;
    title: string;
    enrolledAt: string;
    library?: LibraryModule;
    progress: CourseProgress | null;
    percent: number;
    watched: number;
    videos: number;
    complete: boolean;
}

/** Every module the learner can open, with their saved progress. Shares its cache with the module and player pages. */
export function useMyModules() {
    const { user, isHydrated } = useAuthStore();
    const enrollments = useEnrollments({ enabled: isHydrated && !!user?.id, filters: { userId: user?.id, limit: 100 } });
    const library = useVideoLibrary();
    const owned = useMemo(() => {
        const seen = new Set<string>();
        return ((enrollments.data?.data ?? []) as Enrollment[]).filter((item) => ["ACTIVE", "COMPLETED"].includes(item.status) && !seen.has(item.courseId) && seen.add(item.courseId));
    }, [enrollments.data]);
    const queries = useQueries({ queries: owned.map((item) => ({
        queryKey: queryKeys.progress.courseProgress(item.courseId, user?.id, user?.role),
        enabled: isHydrated && !!user?.id,
        staleTime: 10000,
        retry: (failures: number, error: { response?: { status?: number } }) => ![401, 403, 404].includes(error.response?.status ?? 0) && failures < 1,
        queryFn: async () => {
            try { return await progressApi.getCourseProgress(item.courseId); }
            catch (error) {
                if ((error as { response?: { status?: number } }).response?.status === 403) return null;
                throw error;
            }
        },
    })) });
    const modules: MyModule[] = owned.map((item, index) => {
        const progress = (queries[index].data ?? null) as CourseProgress | null;
        const entry = library.data?.data.find((candidate) => candidate.courseId === item.courseId);
        const info = item as Enrollment & { course?: { title?: string }; courseInfo?: { title?: string } };
        return {
            courseId: item.courseId,
            title: entry?.title ?? info.course?.title ?? info.courseInfo?.title ?? "Module",
            enrolledAt: item.enrolledAt,
            library: entry,
            progress,
            percent: Math.round(Math.min(100, Number(progress?.progress) || 0)),
            watched: progress?.videosWatched ?? 0,
            videos: progress?.videosTotal ?? entry?.videoCount ?? 0,
            complete: !!progress && isModuleComplete(progress),
        };
    });
    return {
        modules,
        isLoading: enrollments.isLoading || queries.some((query) => query.isLoading),
        isError: enrollments.isError || queries.some((query) => query.isError),
        retry: () => { void enrollments.refetch(); queries.filter((query) => query.isError).forEach((query) => void query.refetch()); },
    };
}
