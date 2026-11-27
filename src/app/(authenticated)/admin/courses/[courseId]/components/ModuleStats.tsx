"use client";

import { type LucideIcon, ClipboardCheck, Clock3, FolderOpen, PlayCircle } from "lucide-react";
import { formatDuration } from "@/lib/duration";

function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
    return (
        <div className="flex items-center gap-3 rounded-xl border border-[var(--ls-divider)] bg-[var(--ls-paper)] p-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ls-accent-tint)] text-[var(--ls-accent-ink)]"><Icon className="h-4 w-4" aria-hidden="true" /></span>
            <div className="min-w-0">
                <p className="text-xs text-[var(--ls-ink-quiet)]">{label}</p>
                <p className="ls-nums text-lg font-semibold leading-tight text-[var(--ls-ink)]">{value}</p>
            </div>
        </div>
    );
}

export interface ModuleStatsValues {
    videos: number;
    submodules: number;
    quizzes: number;
    duration: number;
}

interface ModuleStatsProps {
    stats: ModuleStatsValues;
}

export function ModuleStats({ stats }: ModuleStatsProps) {
    return (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat icon={PlayCircle} label="Videos" value={String(stats.videos)} />
            <Stat icon={FolderOpen} label="Submodules" value={String(stats.submodules)} />
            <Stat icon={ClipboardCheck} label="Quizzes" value={String(stats.quizzes)} />
            <Stat icon={Clock3} label="Watch time" value={stats.duration ? formatDuration(stats.duration) : "—"} />
        </div>
    );
}
