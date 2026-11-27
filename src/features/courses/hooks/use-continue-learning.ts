"use client";

import { useQueries } from "@tanstack/react-query";
import { useAuthStore } from "@/lib/store/auth-store";
import { queryKeys } from "@/lib/query-keys";
import { progressApi } from "@/lib/api/services/progress";
import type { Course } from "@/lib/api/services/courses";
import { isModuleComplete } from "../continue-learning";

export function useContinueLearning(candidates: Course[]) {
    const { user, isHydrated } = useAuthStore();
    const queries = useQueries({ queries: candidates.map(course => ({
        queryKey: queryKeys.progress.courseProgress(course.courseId, user?.id, user?.role),
        enabled: isHydrated && !!user?.id,
        staleTime: 10000,
        refetchOnMount: "always" as const,
        refetchOnWindowFocus: true,
        retry: (failures: number, error: { response?: { status?: number } }) => ![401, 403, 404].includes(error.response?.status ?? 0) && failures < 1,
        queryFn: async () => {
            try { return await progressApi.getCourseProgress(course.courseId); }
            catch (error) {
                if ((error as { response?: { status?: number } }).response?.status === 403) return null;
                throw error;
            }
        },
    })) });
    return {
        courses: candidates.filter((_, index) => queries[index].data && !isModuleComplete(queries[index].data!)).slice(0, 10),
        isLoading: queries.some(query => query.isLoading),
        isError: queries.some(query => query.isError),
        retry: () => Promise.all(queries.filter(query => query.isError).map(query => query.refetch())),
    };
}
