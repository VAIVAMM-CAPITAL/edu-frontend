"use client";
import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "@/lib/api/client";
import { useAuthStore } from "@/lib/store/auth-store";

export interface LibraryVideo {
    lessonId: string;
    title: string;
    /** Seconds. */
    duration: number | null;
}

export interface LibrarySection {
    sectionId: string;
    title: string;
    videos: LibraryVideo[];
}

/** A published module that has playable videos, grouped by section. */
export interface LibraryModule {
    courseId: string;
    title: string;
    slug: string;
    description: string | null;
    thumbnail: string | null;
    price: string | null;
    compareAtPrice: string | null;
    currency: string;
    market?: string;
    purchasable?: boolean;
    hasAccess?: boolean;
    hasSectionAccess?: boolean;
    ownedSubmoduleCount?: number;
    isPurchased?: boolean;
    offer?: import("@/lib/market").MarketPrice["offer"];
    categoryId: string | null;
    category: { id: string; name: string } | null;
    videoCount: number;
    /** Total seconds. */
    duration: number;
    sections: LibrarySection[];
}

export interface VideoLibraryResponse {
    data: LibraryModule[];
    totalVideos: number;
}

/**
 * Every module with videos (GET /courses/video-library), priced for the visitor's country.
 * includeUpcoming also lists published modules whose videos are not ready yet (videoCount 0).
 */
export function useVideoLibrary({ includeUpcoming = false }: { includeUpcoming?: boolean } = {}) {
    // Prices and ownership depend on who is asking.
    const actor = useAuthStore((state) => (state.user ? `${state.user.id}:${state.user.country ?? "unset"}` : "anonymous"));
    return useQuery({
        queryKey: ["courses", "video-library", actor, includeUpcoming],
        queryFn: async () => (await axiosGet<VideoLibraryResponse>("courses/video-library", includeUpcoming ? { includeUpcoming: true } : undefined)).data,
        staleTime: 30000,
        refetchOnWindowFocus: "always",
    });
}
