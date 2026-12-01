"use client";
import { useEffect, useRef, useState } from "react";
import { Upload } from "tus-js-client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle, Loader2 } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/error-message";
import { queryKeys } from "@/lib/query-keys";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
interface BunnyUploadCredentials {
    endpoint: string;
    libraryId: string;
    videoId: string;
    expires: number;
    signature: string;
    title: string;
}
interface BunnyUploadStatus {
    status: "NONE" | "UPLOADING" | "PROCESSING" | "READY" | "FAILED";
    duration: number | null;
    encodeProgress: number;
}
interface VideoUploadProps {
    lessonId: string;
    hasVideo: boolean;
    hasPendingVideo: boolean;
    status?: string;
    onDurationChange?: (duration: number) => void;
    onUploadingChange?: (uploading: boolean) => void;
}
const POLL_INTERVAL_MS = 5000;
export function VideoUpload({ lessonId, hasVideo, hasPendingVideo, status, onDurationChange, onUploadingChange }: VideoUploadProps) {
    const queryClient = useQueryClient();
    const [phase, setPhase] = useState<"idle" | "uploading" | "encoding">(hasPendingVideo ? "encoding" : "idle");
    const [uploadProgress, setUploadProgress] = useState(0);
    const [encodeProgress, setEncodeProgress] = useState(0);
    const uploadRef = useRef<Upload | null>(null);
    const mountedRef = useRef(true);
    useEffect(() => {
        if (hasPendingVideo)
            setPhase((current) => (current === "idle" ? "encoding" : current));
    }, [hasPendingVideo]);
    useEffect(() => {
        onUploadingChange?.(phase === "uploading");
    }, [phase, onUploadingChange]);
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            void uploadRef.current?.abort();
        };
    }, []);
    useEffect(() => {
        if (phase !== "encoding")
            return;
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const settle = (next: "idle") => {
            queryClient.invalidateQueries({ queryKey: queryKeys.lessons.detail(lessonId) });
            queryClient.invalidateQueries({ queryKey: queryKeys.sections.all() });
            setPhase(next);
        };
        const poll = async () => {
            try {
                const { data } = await apiClient.get<BunnyUploadStatus>(`/lessons/${lessonId}/bunny-upload`);
                if (cancelled)
                    return;
                if (data.status === "READY") {
                    toast.success("Video is ready", { id: `bunny-ready-${lessonId}` });
                    if (data.duration !== null)
                        onDurationChange?.(Math.round(data.duration));
                    settle("idle");
                    return;
                }
                if (data.status === "FAILED") {
                    toast.error("Bunny could not process this video. Please upload it again.");
                    settle("idle");
                    return;
                }
                if (data.status === "UPLOADING") {
                    toast.message("The last upload did not finish. Choose the file again to upload it.", { id: `bunny-unfinished-${lessonId}` });
                    setPhase("idle");
                    return;
                }
                if (data.status === "NONE") {
                    settle("idle");
                    return;
                }
                setEncodeProgress(data.encodeProgress);
            }
            catch (error) {
                if (!cancelled) {
                    toast.error(apiErrorMessage(error, "Could not check the video encoding status."));
                    setPhase("idle");
                }
                return;
            }
            timer = setTimeout(poll, POLL_INTERVAL_MS);
        };
        void poll();
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [phase, lessonId, onDurationChange, queryClient]);
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith("video/")) {
            toast.error("Please select a video file");
            return;
        }
        setPhase("uploading");
        setUploadProgress(0);
        setEncodeProgress(0);
        const failUpload = (message: string) => {
            toast.error(message);
            setPhase("idle");
        };
        try {
            const { data } = await apiClient.post<BunnyUploadCredentials>(`/lessons/${lessonId}/bunny-upload`);
            if (!mountedRef.current)
                return;
            const upload = new Upload(file, {
                endpoint: data.endpoint,
                retryDelays: [0, 3000, 5000, 10000, 20000],
                removeFingerprintOnSuccess: true,
                headers: {
                    AuthorizationSignature: data.signature,
                    AuthorizationExpire: String(data.expires),
                    VideoId: data.videoId,
                    LibraryId: data.libraryId,
                },
                metadata: { filetype: file.type, title: data.title },
                onProgress: (uploaded, total) => setUploadProgress(total > 0 ? Math.round((uploaded * 100) / total) : 0),
                onSuccess: () => {
                    uploadRef.current = null;
                    setUploadProgress(100);
                    setPhase("encoding");
                },
                onError: () => failUpload("Video upload failed. Please try again."),
            });
            uploadRef.current = upload;
            upload.start();
        }
        catch (error) {
            failUpload(apiErrorMessage(error, "Could not start the video upload."));
        }
    };
    return (<div className="space-y-4 border rounded-lg p-4 bg-muted/30">
      <div className="flex justify-between items-center mb-2">
        <h4 className="text-sm font-medium">Video Content</h4>
      </div>

      {hasVideo && phase !== "uploading" && status === "READY" && (<div className="flex items-center gap-2 text-sm text-green-600 bg-background p-3 rounded border">
          <CheckCircle className="h-4 w-4"/>
          <span>{phase === "encoding" ? "Published video keeps playing until the new one is ready" : "Video uploaded"}</span>
        </div>)}

      {phase === "uploading" && (<div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>Uploading video... keep this window open.</span>
            <span>{uploadProgress}%</span>
          </div>
          <Progress value={uploadProgress}/>
        </div>)}

      {phase === "encoding" && (<div className="flex items-center gap-2 text-sm text-blue-600">
          <Loader2 className="h-4 w-4 animate-spin"/>
          <span>Bunny is encoding… {encodeProgress}%. You can close this window; the lesson updates when it is ready.</span>
        </div>)}

      {phase !== "uploading" && (<div className="space-y-2">
          <Input type="file" accept="video/*" aria-label={hasVideo || phase === "encoding" ? "Replace video" : "Upload video"} onChange={handleFileChange} className="cursor-pointer"/>
          <p className="text-xs text-muted-foreground">
            Supported formats: MP4, MOV, WebM.
          </p>
        </div>)}
    </div>);
}
