"use client";

import { useState } from "react";
import type { Course } from "@/lib/api/services/courses";
import { useUpdateCourse } from "@/features/courses/hooks/use-courses";
import { useVideoLibrary } from "@/features/courses/video-library.api";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Panel } from "@/components/learning/learning-surface";

const NONE = "none";

/**
 * Admin choice of the module (and its quiz) suggested before this one.
 * It is a suggestion shown to learners; it never locks the module.
 */
export function RecommendedFirstEditor({ course }: { course: Course }) {
    const saved = course.recommendedFirstCourseId ?? NONE;
    const [choice, setChoice] = useState(saved);
    const [notice, setNotice] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const update = useUpdateCourse();
    const library = useVideoLibrary();
    const pending = update.isLoading;
    const options = (library.data?.data ?? []).filter((module) => module.courseId !== course.courseId);
    const savedMissing = saved !== NONE && !options.some((module) => module.courseId === saved);
    const dirty = choice !== saved;

    async function save(event: React.FormEvent) {
        event.preventDefault();
        if (pending || !dirty) return;
        setNotice(null);
        setError(null);
        try {
            await update.mutateAsync({ id: course.courseId, dto: { recommendedFirstCourseId: choice === NONE ? null : choice } });
            setNotice(choice === NONE ? "Suggestion removed." : "Suggestion saved. Learners now see it on this module's page.");
        } catch (caught) {
            const message = (caught as { response?: { data?: { message?: string } } })?.response?.data?.message;
            setError(message || "The suggestion could not be saved. Please try again.");
        }
    }

    return (
        <Panel className="p-5">
            <h2 className="text-base font-semibold">Suggested before this module</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ls-ink-quiet)]">
                Pick a module whose quiz learners should ideally pass first. Learners see it as a suggestion with its quiz; it never locks this module.
            </p>
            <form onSubmit={save} className="mt-4 space-y-4">
                <div>
                    <label htmlFor="recommended-first" className="text-sm font-medium">Suggested module</label>
                    <Select value={choice} onValueChange={(value) => { setChoice(value); setNotice(null); setError(null); }} disabled={pending || library.isLoading}>
                        <SelectTrigger id="recommended-first" className="mt-2 w-full">
                            <SelectValue placeholder={library.isLoading ? "Loading modules…" : "No suggestion"} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NONE}>No suggestion</SelectItem>
                            {savedMissing ? <SelectItem value={saved}>Current choice (not published)</SelectItem> : null}
                            {options.map((module) => (
                                <SelectItem key={module.courseId} value={module.courseId}>{module.title}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <Button type="submit" disabled={pending || !dirty}>{pending ? "Saving…" : "Save suggestion"}</Button>
                    <Button type="button" variant="outline" disabled={pending || !dirty} onClick={() => { setChoice(saved); setNotice(null); setError(null); }}>Discard</Button>
                </div>
                {notice && <p role="status" className="text-sm text-[var(--ls-ok)]">{notice}</p>}
                {error && <p role="alert" className="text-sm text-[var(--ls-risk)]">{error}</p>}
            </form>
        </Panel>
    );
}
