import { useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Loader2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";
import { apiErrorMessage } from "@/lib/api/error-message";
interface FileUploadProps {
    onUploadComplete: (key: string) => void;
    onFileSelect?: (file: File) => void;
    folder?: "courses" | "thumbnails";
    accept?: string;
    label?: string;
    className?: string;
}
export function FileUpload({ onUploadComplete, onFileSelect, folder = "courses", accept = "image/*", label = "Upload File", className, }: FileUploadProps) {
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (onFileSelect) {
            onFileSelect(file);
        }
        setUploading(true);
        setProgress(0);
        try {
            const formData = new FormData();
            formData.append("file", file);
            formData.append("folder", folder);
            const { data } = await apiClient.post<{
                key: string;
                url: string;
            }>("/files/upload", formData, {
                headers: { "Content-Type": "multipart/form-data" },
                onUploadProgress: (progressEvent) => {
                    const total = progressEvent.total || file.size;
                    if (total > 0) {
                        setProgress(Math.min(Math.round((progressEvent.loaded * 100) / total), 100));
                    }
                },
            });
            setProgress(100);
            toast.success("Upload successful");
            onUploadComplete(data.key);
        }
        catch (error) {
            setProgress(0);
            toast.error(apiErrorMessage(error, "Upload failed"));
        }
        finally {
            setUploading(false);
        }
    };
    return (<div className={cn("grid w-full max-w-sm items-center gap-1.5", className)}>
      <div className="relative group cursor-pointer border-2 border-dashed border-muted-foreground/25 rounded-lg p-6 hover:border-primary/50 transition-colors">
        <input type="file" accept={accept} onChange={handleFileChange} disabled={uploading} className="absolute inset-0 z-10 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"/>
        <div className="flex flex-col items-center justify-center space-y-2 text-center">
          {uploading ? (<div className="flex flex-col items-center w-full space-y-2">
              <Loader2 className="h-8 w-8 animate-spin text-primary"/>
              <Progress value={progress} className="w-[60%]"/>
              <span className="text-sm text-muted-foreground">{progress}%</span>
            </div>) : (<>
              <UploadCloud className="h-8 w-8 text-muted-foreground group-hover:text-primary transition-colors"/>
              <div className="space-y-1">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">
                  Click or drag and drop
                </p>
              </div>
            </>)}
        </div>
      </div>
    </div>);
}
