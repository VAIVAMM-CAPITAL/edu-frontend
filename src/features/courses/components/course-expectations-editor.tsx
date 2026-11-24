"use client";

import { useState } from "react";
import type { Course } from "@/lib/api/services/courses";
import { useUpdateCourse } from "@/features/courses/hooks/use-courses";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/learning/learning-surface";

const FIELDS = [
    { key: "learningOutcomes", label: "What learners will learn", help: "Describe concrete learning outcomes without promising trading returns." },
    { key: "targetAudience", label: "Who this module is for", help: "Describe the experience or learning goals this module suits." },
    { key: "requirements", label: "Prerequisites", help: "List any knowledge, tools or preparation needed before starting." },
] as const;
type Draft = Record<(typeof FIELDS)[number]["key"], string>;
const fromCourse = (course: Course): Draft => ({ learningOutcomes: (course.learningOutcomes ?? []).join("\n"), targetAudience: (course.targetAudience ?? []).join("\n"), requirements: (course.requirements ?? []).join("\n") });
const lines = (value: string) => [...new Set(value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))];

/** Explicit-save editor for the metadata displayed on the public module page. */
export function CourseExpectationsEditor({ course }: { course: Course }) {
    const [draft, setDraft] = useState(() => fromCourse(course));
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const update = useUpdateCourse();
    const pending = update.isLoading;
    const dirty = JSON.stringify(draft) !== JSON.stringify(fromCourse(course));
    async function save(event: React.FormEvent) {
        event.preventDefault();
        if (pending || !dirty) return;
        setNotice(null); setError(null);
        try {
            const dto = { learningOutcomes: lines(draft.learningOutcomes), targetAudience: lines(draft.targetAudience), requirements: lines(draft.requirements) };
            await update.mutateAsync({ id: course.courseId, dto });
            setDraft({ learningOutcomes: dto.learningOutcomes.join("\n"), targetAudience: dto.targetAudience.join("\n"), requirements: dto.requirements.join("\n") });
            setNotice("Module expectations saved.");
        } catch { setError("The module expectations could not be saved. Your edits are still here; please try again."); }
    }
    return (
        <Panel className="p-5">
            <h2 className="text-base font-semibold">Module expectations</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ls-ink-quiet)]">These details appear on the public module page. Write one item per line; leave a field empty when the information has not been specified.</p>
            <form onSubmit={save} className="mt-5 space-y-5">
                {FIELDS.map(field => <div key={field.key}><label htmlFor={`expectations-${field.key}`} className="text-sm font-medium">{field.label}</label><p id={`expectations-${field.key}-help`} className="mb-2 mt-1 text-xs text-[var(--ls-ink-quiet)]">{field.help}</p><Textarea id={`expectations-${field.key}`} aria-describedby={`expectations-${field.key}-help`} rows={3} value={draft[field.key]} disabled={pending} onChange={event => { setDraft(current => ({ ...current, [field.key]: event.target.value })); setNotice(null); }} /></div>)}
                <div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={pending || !dirty}>{pending ? "Saving…" : "Save expectations"}</Button><Button type="button" variant="outline" disabled={pending || !dirty} onClick={() => { setDraft(fromCourse(course)); setNotice(null); setError(null); }}>Discard edits</Button></div>
                {notice && <p role="status" className="text-sm text-[var(--ls-ok)]">{notice}</p>}{error && <p role="alert" className="text-sm text-[var(--ls-risk)]">{error}</p>}
            </form>
        </Panel>
    );
}
