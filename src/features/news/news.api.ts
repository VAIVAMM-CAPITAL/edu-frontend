import { useQuery } from "@tanstack/react-query";
import { axiosGet } from "@/lib/api/client";

export interface NewsStory {
    title: string;
    /** Plain-text excerpt from the publisher's feed; may be empty. */
    summary: string;
    source: string;
    /** ISO 8601. */
    publishedAt: string;
    url: string;
}

export interface TopNews {
    stories: NewsStory[];
    fetchedAt: string;
    /** The publishers could not be reached on the last refresh; these are the last good stories. */
    stale: boolean;
}

/**
 * Top 3 market stories. The API caches them for 20 minutes; the page checks
 * again every 15 minutes while open and keeps showing what it has if a check fails.
 */
export function useTopNews() {
    return useQuery({
        queryKey: ["news", "top"],
        queryFn: async () => (await axiosGet<TopNews>("news/top")).data,
        staleTime: 5 * 60_000,
        refetchInterval: 15 * 60_000,
        refetchOnWindowFocus: false,
        retry: 1,
    });
}
