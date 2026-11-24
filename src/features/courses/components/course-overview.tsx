import Link from "next/link";
import { Check, FileLock2, Layers3 } from "lucide-react";
import type { Course } from "@/lib/api/services/courses";

const clean = (values?: string[]) => [...new Set((values ?? []).map(value => value.trim()).filter(Boolean))];

/** Uses published metadata only. Missing prerequisites never become "no prerequisites". */
export function CourseOverview({ course }: { course: Course }) {
    const outcomes = clean(course.learningOutcomes);
    const requirements = clean(course.requirements);
    const audience = clean(course.targetAudience);
    const sections = course.sections ?? [];
    const lessons = sections.flatMap(section => section.lessons).filter(lesson => lesson.status === "READY");
    // Every submodule (Bunny subfolder) with a playable video, in curriculum order; quiz-only sections are assessments, not topics.
    const topics = clean(sections.filter(section => section.lessons.some(lesson => lesson.status === "READY" && lesson.type === "VIDEO")).map(section => section.title));
    // Submodule names lead; the written outcomes are used only when a module has none.
    const learn = topics.length ? topics : outcomes;
    const files = lessons.flatMap(lesson => (lesson.resources ?? []).map((file, index) => ({ key: `${lesson.lessonId}:${file.resourceIndex ?? index}`, label: file.label })));
    const quizzes = lessons.filter(lesson => lesson.type === "QUIZ").length;
    const readings = lessons.filter(lesson => lesson.type === "TEXT").length;
    return (
        <div className="mb-8 space-y-6" data-testid="course-overview">
            <section aria-labelledby="module-outcomes-heading" className="rounded-xl border border-[var(--fog)] bg-[var(--paper-card)] p-5 sm:p-6">
                <h2 id="module-outcomes-heading" className="font-sans text-base font-semibold">What you’ll learn</h2>
                {learn.length ? <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">{learn.map(item => <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--text-secondary)]"><Check size={16} className="mt-0.5 shrink-0 text-[var(--gold-bright)]" aria-hidden="true" />{item}</li>)}</ul> : <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">The detailed learning outline has not been published yet. Ask about this module before purchasing.</p>}
            </section>
            <div className="grid gap-6 sm:grid-cols-2">
                <section aria-labelledby="module-audience-heading"><h2 id="module-audience-heading" className="font-sans text-base font-semibold">Is this module for you?</h2>{audience.length ? <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">{audience.map(item => <li key={item}>{item}</li>)}</ul> : <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">Review the topics and curriculum to see how they fit your goals. Need a starting point? <Link href="/#find-your-path" className="underline underline-offset-4">Explore suggested learning paths</Link>.</p>}</section>
                <section aria-labelledby="module-requirements-heading"><h2 id="module-requirements-heading" className="font-sans text-base font-semibold">Before you start</h2>{requirements.length ? <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[var(--text-secondary)]">{requirements.map(item => <li key={item}>{item}</li>)}</ul> : <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">Prerequisites have not been specified for this module. <Link href="/contact" className="underline underline-offset-4">Ask about suitability</Link> if you’re unsure.</p>}</section>
            </div>
            <section aria-labelledby="module-includes-heading" className="border-y border-[var(--fog)] py-5">
                <h2 id="module-includes-heading" className="font-sans text-base font-semibold">Inside this module</h2>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[var(--text-secondary)]"><span className="inline-flex items-center gap-2"><Layers3 size={14} aria-hidden="true" />{lessons.filter(lesson => lesson.type === "VIDEO").length} published videos</span>{quizzes > 0 && <span>{quizzes} learning {quizzes === 1 ? "quiz" : "quizzes"}</span>}{readings > 0 && <span>{readings} {readings === 1 ? "reading" : "readings"}</span>}<span>{files.length ? `${files.length} supporting ${files.length === 1 ? "file" : "files"} listed` : "No supporting files listed"}</span></div>
                {files.length > 0 && <ul className="mt-3 space-y-2 text-xs text-[var(--text-secondary)]">{files.map(file => <li key={file.key} className="flex items-center gap-2"><FileLock2 size={13} className="shrink-0" aria-hidden="true" />{file.label}</li>)}</ul>}
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">Full videos and attached files open with the relevant paid access. Learning checks and completion requirements are shown in your learning space.</p>
            </section>
        </div>
    );
}
