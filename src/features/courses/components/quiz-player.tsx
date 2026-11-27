"use client";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { lessonsApi, QuizQuestionEntity, QuizAttemptResult } from "@/lib/api/services/lessons";
import { certificateKeys } from "@/features/certificates/certificates.api";
import { queryKeys } from "@/lib/query-keys";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ModuleCompletePanel } from "./quiz-ready";


interface QuizPlayerProps {
    lessonId: string;
    /** The module this quiz belongs to (for the module-complete panel). */
    courseId?: string;
    questions: QuizQuestionEntity[];
    /** Called after the server records a passing attempt (the lesson is already marked complete). */
    onComplete: (score: number, passed: boolean) => void;
    passingPercentage?: number;
    /** The module's final quiz: 85%+ opens the learner's next owned module. */
    isFinal?: boolean;
    /** A pass that opened the next lesson. */
    onUnlocked?: (lesson: { lessonId: string; title: string; type: "VIDEO" | "TEXT" | "QUIZ" }) => void;
    /** A final-quiz score that opened the learner's next module. */
    onModuleUnlocked?: (module: { courseId: string; title: string }) => void;
}

function errorMessage(error: unknown): string {
    const data = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data;
    const message = Array.isArray(data?.message) ? data?.message[0] : data?.message;
    return message || "Could not submit the quiz. Please try again.";
}

/**
 * One question per card, sized to fit the screen. Answers go to the API, which
 * validates and grades them; afterwards every card shows the correct answer.
 */
export function QuizPlayer({ lessonId, courseId, questions, onComplete, passingPercentage = 70, isFinal = false, onUnlocked, onModuleUnlocked }: QuizPlayerProps) {
    const queryClient = useQueryClient();
    const [index, setIndex] = useState(0);
    const [answers, setAnswers] = useState<Record<string, number>>({});
    const [result, setResult] = useState<QuizAttemptResult | null>(null);
    const attemptsQuery = useQuery({
        queryKey: queryKeys.quizAttempts.list(lessonId),
        queryFn: () => lessonsApi.getQuizAttempts(lessonId),
        staleTime: 30_000,
        enabled: !!lessonId,
    });
    const summary = attemptsQuery.data;
    const submit = useMutation({
        mutationFn: () => lessonsApi.submitQuiz(lessonId, answers),
        onSuccess: (attempt) => {
            setResult(attempt);
            setIndex(0);
            queryClient.invalidateQueries({ queryKey: queryKeys.quizAttempts.list(lessonId) });
            queryClient.invalidateQueries({ queryKey: queryKeys.progress.all() });
            queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all() });
            queryClient.invalidateQueries({ queryKey: certificateKeys.all });
            if (attempt.passed) onComplete(attempt.score, true);
            if (attempt.nextUnlocked) onUnlocked?.(attempt.nextUnlocked);
            if (attempt.moduleUnlocked) onModuleUnlocked?.(attempt.moduleUnlocked);
        },
        // The API validates the submission (for example unanswered questions) and explains what to fix.
        onError: (error) => toast.error(errorMessage(error)),
    });

    useEffect(() => {
        setAnswers({});
        setResult(null);
        setIndex(0);
    }, [questions]);

    const results = useMemo(() => new Map((result?.results ?? []).map((r) => [r.quizQuestionId, r])), [result]);
    const total = questions.length;
    const question = questions[Math.min(index, total - 1)];
    if (!question) return null;
    const review = results.get(question.quizQuestionId);
    const submitted = !!result;
    const answeredCount = Object.keys(answers).length;
    const passMark = result?.passingPercentage ?? summary?.passingPercentage ?? passingPercentage;
    const remaining = result?.attemptsRemaining ?? summary?.attemptsRemaining ?? null;
    const outOfAttempts = !submitted && !!summary && summary.attemptsRemaining === 0 && !summary.passed;

    // Once passed, the quiz is done: the module quiz shows the certificate and next module, no retake.
    const passedBefore = !submitted && !!summary?.passed;
    if (isFinal && courseId && (passedBefore || result?.passed)) {
        return <ModuleCompletePanel courseId={courseId} score={result?.score ?? summary?.bestScore ?? null}/>;
    }
    if (passedBefore) {
        return (<div className="flex h-full flex-col items-center justify-center gap-2 text-center">
          <CheckCircle2 className="h-12 w-12 text-[var(--ls-ok,#16794a)]"/>
          <p className="text-lg font-semibold">Quiz passed</p>
          <p className="text-sm text-muted-foreground">Your best score: {summary?.bestScore ?? 0}%. Continue with the next lesson.</p>
        </div>);
    }

    const choose = (option: number) => {
        if (submitted || submit.isPending) return;
        setAnswers((prev) => ({ ...prev, [question.quizQuestionId]: option }));
    };
    const retry = () => {
        setAnswers({});
        setResult(null);
        setIndex(0);
    };

    return (<div className="flex h-full min-h-0 flex-col gap-3">
      {/* Header: title, status and thresholds */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">{isFinal ? "Module quiz" : "Knowledge check"}</h2>
          <p className="text-xs text-muted-foreground">
            {total} questions · pass mark {passMark}%{isFinal ? " · pass to complete this module and open your next module" : ""}
            {remaining !== null ? ` · ${remaining} attempt${remaining === 1 ? "" : "s"} left` : ""}
            {summary?.bestScore ? ` · best ${summary.bestScore}%` : ""}
          </p>
        </div>
        {submitted ? (<div className={cn("flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-bold", result.passed ? "border-[var(--ls-ok,#16794a)] bg-[var(--ls-ok-tint,#e7f4ec)] text-[var(--ls-ok,#16794a)]" : "border-red-500/30 bg-red-500/10 text-red-600")}>
            {result.passed ? <CheckCircle2 className="h-4 w-4"/> : <XCircle className="h-4 w-4"/>}
            {result.score}% · {result.correctCount}/{result.totalQuestions} correct
          </div>) : (<span className="text-xs text-muted-foreground">{answeredCount}/{total} answered</span>)}
      </div>

      {submitted && (<p className={cn("rounded-lg px-3 py-2 text-xs", result.passed ? "bg-[var(--ls-ok-tint,#e7f4ec)] text-[var(--ls-ok,#16794a)]" : "bg-red-500/10 text-red-700 dark:text-red-300")}>
          {result.passed ? "Passed." : `Not passed: you need ${passMark}%.`}
          {isFinal && (result.moduleUnlocked ? ` Your next module “${result.moduleUnlocked.title}” is now open.` : result.score < result.passingPercentage ? ` Score ${result.passingPercentage}% or more to open your next module.` : "")}
          {" "}Use the arrows or numbers to review each answer.
        </p>)}

      {/* 1..N navigator: answered / correct / wrong at a glance */}
      <nav aria-label="Questions" className="flex flex-wrap gap-1.5">
        {questions.map((q, i) => {
            const r = results.get(q.quizQuestionId);
            const answered = answers[q.quizQuestionId] !== undefined;
            return (<button key={q.quizQuestionId} type="button" onClick={() => setIndex(i)} aria-current={i === index ? "step" : undefined} aria-label={`Question ${i + 1}${r ? (r.correct ? ", correct" : ", incorrect") : answered ? ", answered" : ""}`} className={cn("h-7 min-w-7 rounded-md border px-1.5 text-xs font-semibold transition-colors", r
                    ? r.correct ? "border-[var(--ls-ok,#16794a)] bg-[var(--ls-ok-tint,#e7f4ec)] text-[var(--ls-ok,#16794a)]" : "border-red-500/40 bg-red-500/10 text-red-600"
                    : answered ? "border-[var(--ls-accent,#806b45)] bg-[var(--ls-accent-tint,#f4efe4)] text-[var(--ls-accent-ink,#5f4f33)]" : "border-[var(--ls-divider,rgba(0,0,0,0.12))] text-muted-foreground hover:bg-muted/50", i === index && "ring-2 ring-[var(--ls-accent,#806b45)] ring-offset-1 ring-offset-background")}>
              {i + 1}
            </button>);
        })}
      </nav>

      {/* The question card */}
      <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-[var(--ls-divider,rgba(0,0,0,0.1))] bg-card p-4 sm:p-5" aria-live="polite">
        {outOfAttempts ? (<div className="m-auto max-w-sm text-center text-sm text-muted-foreground">
            You have used every attempt for this quiz. Your best score was {summary?.bestScore ?? 0}%.
          </div>) : (<>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Question {index + 1} of {total}</p>
            <h3 className="mt-1 text-base font-semibold leading-snug sm:text-lg">{question.question}</h3>
            <div className="mt-3 grid min-h-0 flex-1 content-start gap-2 overflow-y-auto">
              {question.answers.map((option, optIdx) => {
                    const selected = (review ? review.selectedIndex : answers[question.quizQuestionId]) === optIdx;
                    const isRight = review?.correctIndex === optIdx;
                    const isWrongPick = !!review && selected && !review.correct;
                    return (<button key={optIdx} type="button" onClick={() => choose(optIdx)} disabled={submitted} className={cn("flex items-center gap-3 rounded-lg border-2 px-3 py-2 text-left text-sm transition-colors", isRight
                            ? "border-[var(--ls-ok,#16794a)] bg-[var(--ls-ok-tint,#e7f4ec)]"
                            : isWrongPick ? "border-red-500/60 bg-red-500/10"
                                : selected ? "border-[var(--ls-accent,#806b45)] bg-[var(--ls-accent-tint,#f4efe4)]"
                                    : submitted ? "border-transparent bg-muted/30 opacity-70" : "border-[var(--ls-divider,rgba(0,0,0,0.12))] hover:border-[var(--ls-accent,#806b45)]")}>
                      <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold", selected || isRight ? "border-current" : "border-muted-foreground/40 text-muted-foreground")}>
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="flex-1 font-medium">{option.text}</span>
                      {isRight && <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--ls-ok,#16794a)]" aria-label="Correct answer"/>}
                      {isWrongPick && <XCircle className="h-5 w-5 shrink-0 text-red-600" aria-label="Your answer"/>}
                    </button>);
                })}
              {review?.explanation && (<p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Why: </span>{review.explanation}
                </p>)}
            </div>
          </>)}
      </section>

      {/* Navigation */}
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" size="sm" className="gap-1" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Previous question">
          <ArrowLeft className="h-4 w-4"/> Prev
        </Button>
        {submitted ? (result.passed ? (<span className="flex items-center gap-1 text-sm font-semibold text-[var(--ls-ok,#16794a)]"><CheckCircle2 className="h-4 w-4"/>Passed</span>) : result.attemptsRemaining === 0 ? (<span className="text-xs text-muted-foreground">No attempts left</span>) : (<Button size="sm" onClick={retry} className="gap-1"><RefreshCw className="h-4 w-4"/>Retry quiz</Button>)) : (<Button size="sm" onClick={() => submit.mutate()} disabled={submit.isPending || outOfAttempts}>
              {submit.isPending ? (<><Loader2 className="mr-1 h-4 w-4 animate-spin"/>Grading…</>) : "Submit quiz"}
            </Button>)}
        <Button variant="outline" size="sm" className="gap-1" onClick={() => setIndex((i) => Math.min(total - 1, i + 1))} disabled={index >= total - 1} aria-label="Next question">
          Next <ArrowRight className="h-4 w-4"/>
        </Button>
      </div>
    </div>);
}
