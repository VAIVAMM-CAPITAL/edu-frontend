import Image from "next/image";
import { cn } from "@/lib/utils";

/** The Phantom King tutor illustration (the same image as on the home page), used wherever an instructor is named. */
export function InstructorAvatar({ size = 48, className }: { size?: number; className?: string }) {
    return (
        <span
            className={cn("relative inline-flex shrink-0 overflow-hidden rounded-full border border-[#cda851]/60 bg-[#141412]", className)}
            style={{ width: size, height: size }}
        >
            <Image src="/brand/phantom-learning-guide.webp" alt="Phantom King tutor" width={size * 2} height={size * 2} className="h-full w-full object-cover" />
        </span>
    );
}

/** "Phantom King Academy": the instructor's name, never their email address. */
export function instructorName(instructor: { firstName?: string | null; lastName?: string | null } | null | undefined) {
    return [instructor?.firstName, instructor?.lastName].filter(Boolean).join(" ").trim() || "Phantom King";
}
