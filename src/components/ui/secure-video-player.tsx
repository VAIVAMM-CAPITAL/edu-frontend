"use client";
import { PageLoader } from "@/components/ui/page-loader";
import { useState, useEffect } from "react";
import { Lock, RefreshCw } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/error-message";
import { useAuthStore } from "@/lib/store/auth-store";
import { BunnyEmbedPlayer } from "./bunny-embed-player";
import { cn } from "@/lib/utils";
import { Button } from "./button";
interface SecureVideoPlayerProps {
    lessonId?: string;
    className?: string;
}
export function SecureVideoPlayer({ lessonId, className }: SecureVideoPlayerProps) {
    const [embedUrl, setEmbedUrl] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const signedIn = useAuthStore((state) => !!state.user);
    useEffect(() => {
        let isMounted = true;
        async function fetchUrl() {
            if (!lessonId) {
                setIsLoading(false);
                return;
            }
            if (!signedIn) {
                setError("Authentication required");
                setIsLoading(false);
                return;
            }
            try {
                setIsLoading(true);
                setError(null);
                const { data } = await apiClient.get<{ embedUrl?: string | null }>(`/lessons/${lessonId}/play`);
                if (isMounted) setEmbedUrl(data.embedUrl ?? null);
            }
            catch (err) {
                if (isMounted) setError(`Failed to load: ${apiErrorMessage(err, "Video unavailable")}`);
            }
            finally {
                if (isMounted) setIsLoading(false);
            }
        }
        fetchUrl();
        return () => {
            isMounted = false;
        };
    }, [lessonId, signedIn]);
    if (isLoading) {
        return (<div className={cn("relative aspect-video overflow-hidden rounded-md bg-zinc-900", className)}>
        <PageLoader variant="overlay" size="md" label="Loading secure video" delay={0} />
      </div>);
    }
    if (embedUrl && !error) {
        return <BunnyEmbedPlayer src={embedUrl} title="Lesson video" className={cn("rounded-md", className)} />;
    }
    return (<div className={cn("flex flex-col items-center justify-center bg-gray-900 aspect-video rounded-md text-white p-4", className)}>
        <Lock className="h-8 w-8 mb-2 text-red-400"/>
        <p className="text-sm mb-3">{error || "Video not found"}</p>
        {lessonId && (<Button variant="outline" size="sm" onClick={() => window.location.reload()} className="text-xs">
            <RefreshCw className="h-3 w-3 mr-1"/>
            Retry
          </Button>)}
      </div>);
}
