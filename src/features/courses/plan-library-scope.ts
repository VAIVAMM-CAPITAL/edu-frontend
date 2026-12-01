import type { Plan } from "@/features/plans/plans.api";
import type { LibraryModule } from "./video-library.api";

/** Plan browsing is a curriculum filter, never an entitlement grant. */
export function scopeLibraryToPlan(modules: LibraryModule[], plan?: Pick<Plan, "modules" | "includesAllModules"> | null): LibraryModule[] {
    return modules.flatMap(module => {
        const included = plan?.modules.find(item => item.courseId === module.courseId);
        if (plan && !plan.includesAllModules && !included) return [];
        const allowed = included?.sectionIds ? new Set(included.sectionIds) : null;
        const sections = module.sections.filter(section => section.videos.length > 0 && (
            !plan || plan.includesAllModules || (allowed ? allowed.has(section.sectionId) : included?.complete !== false)
        ));
        const videos = sections.flatMap(section => section.videos);
        if (!videos.length) return plan ? [] : [module];
        return [{ ...module, sections, videoCount: videos.length, duration: videos.reduce((sum, video) => sum + (video.duration ?? 0), 0) }];
    });
}
