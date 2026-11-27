"use client";
import Link from "next/link";
import { isVisibleLearningCourse } from "../catalogue-visibility";
import { useAuthStore } from "@/lib/store/auth-store";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Award, ClipboardCheck, Download, Loader2, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { certificateKeys, certificatePdfUrl, certificatesApi, type Certificate } from "@/features/certificates/certificates.api";

export interface ReadyQuiz {
    lessonId: string;
    title: string;
    questionCount: number;
    passMark: number;
    isFinal: boolean;
}

/** "Quiz: Brokers" → "Brokers", so labels don't read "Quiz ready: Quiz: …". */
const shortTitle = (title: string) => title.replace(/^(final\s+)?quiz\s*:\s*/i, "");

function quizFacts(quiz: ReadyQuiz) {
    return `${quiz.questionCount} questions · pass mark ${quiz.passMark}%${quiz.isFinal ? " · passing completes this module and opens your next module" : ""}`;
}

/** Shown once when a quiz opens after its videos: the moment to check what was learned. */
export function QuizReadyDialog({ quiz, open, onStart, onLater }: { quiz: ReadyQuiz | null; open: boolean; onStart: () => void; onLater: () => void }) {
    return (<Dialog open={open && !!quiz} onOpenChange={(next) => !next && onLater()}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        <div className="relative bg-gradient-to-br from-[#cda851] via-[#e2c886] to-[#b8923a] px-6 pb-6 pt-8 text-center text-[#1b1a17]">
          <span className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/80 shadow-lg ring-4 ring-white/40 motion-safe:animate-[bounce_1.2s_ease-in-out_2]">
            <ClipboardCheck className="h-8 w-8"/>
          </span>
          <DialogHeader className="space-y-1 text-center sm:text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em]">{quiz?.isFinal ? "Module videos complete" : "Videos complete"}</p>
            <DialogTitle className="text-2xl font-bold">Time for your {quiz?.isFinal ? "module quiz" : "quiz"}!</DialogTitle>
          </DialogHeader>
        </div>
        <div className="space-y-4 px-6 py-5">
          <DialogDescription className="text-base text-foreground">
            Check what you learned in <span className="font-semibold">{quiz ? shortTitle(quiz.title) : ""}</span>.
          </DialogDescription>
          {quiz && <p className="text-sm text-muted-foreground">{quizFacts(quiz)}</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="ghost" onClick={onLater}>Later</Button>
            <Button className="gap-2" onClick={onStart}><Sparkles className="h-4 w-4"/>Start quiz</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>);
}

/** Stays at the top of the lesson until the quiz is passed, so it can't be missed. */
export function QuizReadyBar({ quiz, onStart }: { quiz: ReadyQuiz; onStart: () => void }) {
    return (<div role="region" aria-label="Quiz readiness" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b8923a] bg-gradient-to-r from-[#f4efe4] to-[#efe2c2] px-4 py-3 shadow-sm dark:from-[#3a3223] dark:to-[#4a3d22]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#cda851] text-[#1b1a17]">
          <ClipboardCheck className="h-5 w-5"/>
          <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-[var(--ls-ok,#16794a)] ring-2 ring-white motion-safe:animate-ping"/>
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{quiz.isFinal ? `${quiz.title} is ready` : `Quiz ready: ${shortTitle(quiz.title)}`}</p>
          <p className="text-xs text-muted-foreground">{quizFacts(quiz)}</p>
        </div>
      </div>
      <Button size="sm" className="gap-2" onClick={onStart}><Sparkles className="h-4 w-4"/>Start quiz</Button>
    </div>);
}

/**
 * Shown once the module quiz is passed: the module is complete, here is the
 * certificate, and here is the learner's next module. No retake prompt.
 */
export function ModuleCompletePanel({ courseId, score }: { courseId: string; score: number | null }) {
    const { user, isHydrated } = useAuthStore();
    const status = useQuery({ queryKey: [...certificateKeys.status(courseId), user?.id, user?.role], queryFn: () => certificatesApi.status(courseId), enabled: isHydrated && !!user?.id });
    const certificate = status.data?.eligible ? status.data.certificate : null;
    const complete = status.data?.moduleCompleted === true;
    const candidate = status.data?.nextModule;
    const next = candidate && isVisibleLearningCourse(candidate) ? candidate : null;
    return (<div className="flex h-full flex-col items-center justify-center gap-4 overflow-y-auto px-4 py-6 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#cda851] to-[#b8923a] text-[#1b1a17] shadow-lg"><Trophy className="h-8 w-8"/></span>
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--ls-ok,#16794a)]">{complete ? "Module complete" : "Current curriculum"}</p>
        <h3 className="mt-1 text-2xl font-bold">{complete ? "Well done!" : "Finish the remaining lessons"}</h3>
        {score !== null && <p className="mt-1 text-sm text-muted-foreground">Your quiz score is {score}%.</p>}
      </div>
      {status.isLoading ? (<Loader2 className="h-5 w-5 animate-spin text-muted-foreground"/>) : (<div className="flex w-full max-w-md flex-col gap-2">
          {certificate ? (<Button asChild size="lg" className="gap-2"><a href={certificatePdfUrl(certificate.certificateNumber)} download><Download className="h-4 w-4"/>Download your certificate</a></Button>) : (<p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              Current completion requires every lesson and the required quiz score ({status.data?.lessonsCompleted ?? 0}/{status.data?.lessonsTotal ?? 0} done).
            </p>)}
          {complete && <Link className="text-sm underline" href="/learner/certificates">View plan progress and certificates</Link>}
          {complete && next ? (next.unlocked ? (<Button asChild size="lg" variant="outline" className="gap-2"><Link href={`/learner/courses/${next.courseId}/watch`}>Start next module: {next.title}<ArrowRight className="h-4 w-4"/></Link></Button>) : (<p className="text-xs text-muted-foreground">Your next module, {next.title}, opens once this module quiz is passed.</p>)) : (<Button asChild variant="ghost" className="gap-2"><Link href="/learner/courses">Browse more modules<ArrowRight className="h-4 w-4"/></Link></Button>)}
        </div>)}
    </div>);
}

/** Module finished: the learner's certificate is ready to download. */
export function CertificateReadyCard({ certificate, accountId, nextModule }: { certificate: Certificate; accountId?: string; nextModule?: { courseId: string; title: string; unlocked: boolean } | null }) {
    return (<div role="region" aria-label="Quiz readiness" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ls-ok,#16794a)] bg-[var(--ls-ok-tint,#e7f4ec)] px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ls-ok,#16794a)] text-white"><Award className="h-5 w-5"/></span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--ls-ok,#16794a)]">Plan complete: your certificate is ready</p>
          <p className="text-xs text-muted-foreground">{certificate.certificateNumber}{accountId ? ` · ${accountId}` : ""}{certificate.finalQuizScore !== null ? ` · final quiz ${certificate.finalQuizScore}%` : ""}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" className="gap-2"><a href={certificatePdfUrl(certificate.certificateNumber)} download><Download className="h-4 w-4"/>Download certificate</a></Button>
        {nextModule?.unlocked && isVisibleLearningCourse(nextModule) && (<Button asChild size="sm" variant="outline" className="gap-2"><Link href={`/learner/courses/${nextModule.courseId}/watch`}>Next module: {nextModule.title}<ArrowRight className="h-4 w-4"/></Link></Button>)}
      </div>
    </div>);
}
