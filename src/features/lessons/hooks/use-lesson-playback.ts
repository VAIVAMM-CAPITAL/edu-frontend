import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";
interface PlaybackUrlResponse {
    /** "bunny": play `embedUrl` in Bunny's player; "cloudfront": play the HLS `signedUrl`. */
    provider?: "bunny" | "cloudfront";
    embedUrl?: string | null;
    signedUrl: string | null;
    expiresAt: string;
}
export interface PlaybackError {
    type: "access_denied" | "not_found" | "not_ready" | "network" | "unknown";
    message: string;
}
interface UseLessonPlaybackResult {
    data: PlaybackUrlResponse | undefined;
    isLoading: boolean;
    isError: boolean;
    error: PlaybackError | null;
    errorType: PlaybackError["type"] | undefined;
    errorMessage: string | undefined;
    refetch: () => void;
}
export function useLessonPlaybackUrl(lessonId: string | null): UseLessonPlaybackResult {
    const { user } = useAuthStore();
    const query = useQuery<PlaybackUrlResponse, PlaybackError>({
        queryKey: ["lesson-playback", lessonId, user?.id ?? "anonymous", user?.role],
        queryFn: async () => {
            if (!lessonId) {
                throw { type: "unknown", message: "Lesson ID is required" } as PlaybackError;
            }
            try {
                // Session cookie authorizes the request; the signed URL is short-lived.
                const { data } = await apiClient.get<PlaybackUrlResponse>(`/lessons/${lessonId}/play`);
                return data;
            }
            catch (err) {
                const axiosError = err as AxiosError<{
                    message?: string;
                    statusCode?: number;
                }>;
                if (axiosError.response) {
                    const status = axiosError.response.status;
                    const message = axiosError.response.data?.message || axiosError.message;
                    if (status === 409) {
                        throw { type: "not_ready", message: message || "This video is still processing." } as PlaybackError;
                    }
                    if (status === 403) {
                        throw { type: "access_denied", message: message || "You don't have access to this content" } as PlaybackError;
                    }
                    if (status === 404) {
                        throw { type: "not_found", message: message || "Video not found" } as PlaybackError;
                    }
                    throw { type: "unknown", message: message || "Failed to load video" } as PlaybackError;
                }
                throw { type: "network", message: "Network error. Please check your connection." } as PlaybackError;
            }
        },
        enabled: !!lessonId && !!user?.id,
        staleTime: 0,
        refetchOnMount: "always",
        retry: (failureCount, error) => {
            if (error?.type === "access_denied" || error?.type === "not_found") {
                return false;
            }
            return failureCount < 2;
        },
        refetchInterval: (_data, query) => query.state.error?.type === "not_ready" ? 15000 : 8 * 60 * 1000,
        refetchIntervalInBackground: false,
    });
    // A player that has just opened never reuses cached data: it waits until the
    // server has re-checked this learner's access (refetchOnMount "always"). After
    // that, the background refresh every 8 minutes keeps the data on screen, so the
    // video is not torn down mid-lesson. Revoked access or a removed video stops
    // playback; a passing network error does not.
    const stopped = query.isError && query.error?.type !== "network";
    const revalidated = !query.isFetching || query.isFetchedAfterMount;
    const data = lessonId && !stopped && revalidated ? query.data : undefined;
    return {
        data,
        isLoading: !!lessonId && !data && !stopped && (query.isLoading || query.isFetching),
        isError: query.isError,
        error: query.error,
        errorType: query.error?.type,
        errorMessage: query.error?.message,
        refetch: query.refetch,
    };
}

/**
 * The embed URL a lesson's player started with. Bunny checks the signed URL only
 * when its player page loads, so a refreshed URL must not reload the iframe mid-lesson;
 * the fresh one is used the next time the player starts (another lesson, or after it closes).
 */
export function usePinnedEmbedUrl(lessonId: string | null | undefined, url: string | null | undefined): string | null {
    const pinned = useRef<{ lessonId: string; url: string } | null>(null);
    if (!lessonId || !url) {
        pinned.current = null;
        return url ?? null;
    }
    if (pinned.current?.lessonId !== lessonId) pinned.current = { lessonId, url };
    return pinned.current.url;
}
