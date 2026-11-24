"use client";

import { ModuleCard } from "@/features/courses/components/module-card";
import type { LibraryModule } from "@/features/courses/video-library.api";
import type { Course } from "@/lib/api/services/courses";

export function CourseCard({ course, intent = "browse", libraryModule }: { course: Course; intent?: "browse" | "continue"; libraryModule?: LibraryModule | null }) {
    const videos = course.sections?.flatMap(section => (section.lessons ?? []).filter(lesson => lesson.type === "VIDEO"));
    const durationKnown = videos?.every(video => typeof video.duration === "number" && Number.isFinite(video.duration) && video.duration > 0);
    return <ModuleCard
        module={{
            ...course,
            sectionCount: libraryModule?.sections.length ?? course.sections?.length,
            videoCount: libraryModule?.videoCount ?? videos?.length,
            duration: libraryModule?.duration ?? (videos?.length && durationKnown ? videos.reduce((total, video) => total + (video.duration ?? 0), 0) : undefined),
        }}
        place="learner"
        intent={intent}
        playable={libraryModule === null ? false : libraryModule ? libraryModule.videoCount > 0 : videos ? videos.length > 0 : undefined}
        mediaLabel={libraryModule === null || (!libraryModule && videos?.length === 0) ? "Videos coming soon" : libraryModule?.videoCount || videos?.length ? "Video module" : "Module"}
    />;
}
