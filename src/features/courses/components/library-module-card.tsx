"use client";

import type { LibraryModule } from "@/features/courses/video-library.api";
import { moduleStory } from "@/features/courses/module-story";
import { ModuleCard } from "./module-card";

export function LibraryModuleCard({ module, place = "public", featured = false, planName }: {
    module: LibraryModule;
    place?: "public" | "learner";
    featured?: boolean;
    planName?: string;
}) {
    return <ModuleCard module={{ ...module, description: moduleStory(module.title).outcome, sectionCount: module.sections.length }} place={place} featured={featured} planName={planName} />;
}
