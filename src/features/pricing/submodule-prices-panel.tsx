"use client";
import { ChevronDown, FolderOpen } from "lucide-react";
import { CountryPricesPanel } from "./country-prices-panel";
import type { SectionWithLessons } from "@/lib/api/services/courses";

/**
 * Optional prices for selling one submodule on its own. The full module always
 * includes every submodule; countries left blank don't sell it separately.
 */
export function SubmodulePricesPanel({ courseId, sections }: { courseId: string; sections: SectionWithLessons[] }) {
    const videoSections = sections.filter((section) => section.lessons?.some((lesson) => lesson.type === "VIDEO"));
    if (!videoSections.length) return <p className="text-sm text-[var(--ls-ink-quiet)]">Add videos to a submodule before setting its prices.</p>;
    return (
        <div className="space-y-3" aria-label="Submodule prices">
            {videoSections.map((section, index) => {
                const videos = section.lessons?.filter((lesson) => lesson.type === "VIDEO").length ?? 0;
                return (
                    <details key={section.sectionId} className="group overflow-hidden rounded-xl border border-[var(--ls-divider)]">
                        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-[var(--ls-paper-quiet)] [&::-webkit-details-marker]:hidden">
                            <span className="ls-nums flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--ls-neutral-tint)] text-sm font-semibold text-[var(--ls-ink)]">{index + 1}</span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-medium text-[var(--ls-ink)]">{section.title}</span>
                                <span className="flex items-center gap-1 text-xs text-[var(--ls-ink-quiet)]"><FolderOpen className="h-3 w-3" aria-hidden="true" />{videos} video{videos === 1 ? "" : "s"}</span>
                            </span>
                            <span className="text-xs text-[var(--ls-ink-quiet)] group-open:hidden">Set prices</span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ls-ink-quiet)] transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <div className="border-t border-[var(--ls-divider)] p-4">
                            <CountryPricesPanel courseId={courseId} sectionId={section.sectionId} />
                        </div>
                    </details>
                );
            })}
        </div>
    );
}
