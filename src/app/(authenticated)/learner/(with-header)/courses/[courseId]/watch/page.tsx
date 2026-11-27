"use client";
import { PageLoader } from "@/components/ui/page-loader";
import { use } from "react";
import dynamic from "next/dynamic";
const ReactPlayer = dynamic(() => import("react-player"), {
    ssr: false,
}) as any;
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { canTrackCourseProgress } from "@/lib/course-progress-access";
import { useCourse } from "@/features/courses/hooks/use-courses";
import { useCourseProgress, useUpdateProgress, } from "@/features/progress/hooks/use-progress";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { BookOpen, CheckCircle2, Circle, ChevronDown, ChevronUp, X, Menu, Check, Loader2, Lock, Play, ArrowRight, ClipboardCheck, } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/store/auth-store";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { toast } from "sonner";
import { playUnlockSound } from "@/lib/notification-sound";
import { QuizPlayer } from "@/features/courses/components/quiz-player";
import { QuizReadyBar, QuizReadyDialog, CertificateReadyCard, type ReadyQuiz } from "@/features/courses/components/quiz-ready";
import { learningProgressPercentage } from "@/lib/learning-progress";
import { ModuleSuggestions } from "@/features/plans/components/module-suggestions";
import { certificateKeys, certificatesApi } from "@/features/certificates/certificates.api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { EnhancedVideoPlayer } from "@/components/ui/enhanced-video-player";
import { BunnyEmbedPlayer } from "@/components/ui/bunny-embed-player";
import { PaidCourseResources } from "@/components/course/paid-course-resources";
import { useLessonPlaybackUrl, usePinnedEmbedUrl } from "@/features/lessons/hooks/use-lesson-playback";
import { useSaveVideoProgress } from "@/features/lessons/hooks/use-lesson-progress";
import { formatDuration, getCourseVideoDuration, getVideoDuration } from "@/lib/duration";
/** The learner already pressed Play, so start the signed embed immediately. */
function withAutoplay(embedUrl: string): string {
    try {
        const url = new URL(embedUrl);
        url.searchParams.set("autoplay", "true");
        return url.toString();
    }
    catch {
        return embedUrl;
    }
}
export default function CoursePlayerPage({ params, }: {
    params: Promise<{
        courseId: string;
    }>;
}) {
    const { courseId } = use(params);
    const { data: course, isLoading } = useCourse({ enabled: true, courseId });
    const updateProgress = useUpdateProgress();
    const { user } = useAuthStore();
    const canTrackProgress = canTrackCourseProgress(course, user);
    const { data: progress, accessDenied: progressAccessDenied, isLoading: progressLoading, isError: progressError, refetch: retryProgress } = useCourseProgress({ enabled: canTrackProgress, courseId });
    const router = useRouter();
    const searchParams = useSearchParams();
    const watchId = searchParams.get("watchId");
    const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
    const [sidebarOpen, setSidebarOpen] = useState(false);
    // The URL (?watchId=) is the one source of truth for the open lesson; choosing a
    // lesson writes it, built from the current address so no query value is lost.
    const setSelectedLesson = useCallback((lessonId: string | null) => {
        if (!lessonId) return;
        const params = new URLSearchParams(window.location.search);
        if (params.get("watchId") === lessonId) return;
        params.set("watchId", lessonId);
        router.replace(`/learner/courses/${courseId}/watch?${params.toString()}`, { scroll: false });
    }, [courseId, router]);
    useEffect(() => {
        if (course?.sections) {
            const allExpanded = new Set(course.sections.map((s) => s.sectionId));
            setExpandedModules(allExpanded);
        }
    }, [course?.sections]);
    const canPreviewDraft = user?.role === "PLATFORM_ADMIN" || (user?.role === "INSTRUCTOR" && course?.instructorId === user.id);
    const accessibleSectionIds = useMemo(() => {
        if (canPreviewDraft) {
            return course?.sections?.map((s) => s.sectionId) || [];
        }
        if (course?.accessibleSectionIds) {
            return course.accessibleSectionIds;
        }
        return [];
    }, [course, canPreviewDraft]);
    // Without ?watchId=, one rule (no competing effects): resume at the first open
    // lesson not finished yet, else the first lesson the learner can open. It waits
    // for progress, so the choice does not flip once progress arrives.
    const defaultLesson = useMemo(() => {
        if (canTrackProgress && progressLoading) return null;
        const resume = progress?.lessons?.find((state) => state.unlocked && !state.completed);
        if (resume) return resume.lessonId;
        const firstAccessibleSection = course?.sections?.find((section) => accessibleSectionIds.includes(section.sectionId) && section.lessons?.length);
        return firstAccessibleSection?.lessons?.[0]?.lessonId ?? null;
    }, [canTrackProgress, progressLoading, progress?.lessons, course?.sections, accessibleSectionIds]);
    const selectedLesson = watchId ?? defaultLesson;
    const flatLessons = useMemo(() => {
        return course?.sections?.flatMap((s) => s.lessons || []) || [];
    }, [course]);
    const currentLessonIndex = flatLessons.findIndex((l) => l.lessonId === selectedLesson);
    const nextLesson = currentLessonIndex !== -1 && currentLessonIndex < flatLessons.length - 1
        ? flatLessons[currentLessonIndex + 1]
        : null;
    const prevLesson = currentLessonIndex > 0 ? flatLessons[currentLessonIndex - 1] : null;
    /** Lock state per lesson, computed by the API for this learner and module. */
    const lessonStates = useMemo(() => new Map((progress?.lessons ?? []).map((state) => [state.lessonId, state])), [progress?.lessons]);
    const completedIds = useMemo(() => new Set(
        progress?.lessons
            ? progress.lessons.filter(state => state.completed).map(state => state.lessonId)
            : (progress?.lessonProgress ?? []).filter(row => row.completed).map(row => row.lessonId),
    ), [progress?.lessonProgress, progress?.lessons]);
    /** What must be finished before this lesson opens, or null when it is open (staff previews are never locked). */
    const lockFor = (lessonId: string | undefined) => {
        if (!lessonId || !canTrackProgress || progressAccessDenied) return null;
        const state = lessonStates.get(lessonId);
        return state && !state.unlocked ? state.lockedBy : null;
    };
    const lockMessage = (lessonId: string) => {
        const gate = lockFor(lessonId);
        if (!gate) return "";
        const target = lessonStates.get(lessonId)?.type === "QUIZ" ? "quiz" : "video";
        if (gate.type === "MODULE") return `Complete the required lessons and score 85% or more on “${gate.title}” in ${gate.courseTitle} to unlock this module.`;
        return gate.type === "QUIZ" ? `Pass the quiz “${gate.title}” to unlock this ${target}.` : `Watch “${gate.title}” fully to unlock this ${target}.`;
    };
    /** Takes the learner to what unlocks a locked lesson (possibly in an earlier module). */
    const goToGate = (gate: { lessonId: string; type: string; courseId?: string }) => {
        if (gate.type === "MODULE" && gate.courseId) router.push(`/learner/courses/${gate.courseId}/watch?watchId=${gate.lessonId}`);
        else setSelectedLesson(gate.lessonId);
    };
    const announceModuleUnlocked = (module: { courseId: string; title: string }) => {
        playUnlockSound();
        toast.success(`Next module unlocked: ${module.title}`, {
            description: "You scored 85% or more on the final quiz.",
            action: { label: "Open module", onClick: () => router.push(`/learner/courses/${module.courseId}/watch`) },
            duration: 10000,
        });
    };
    const announceUnlocked = (lesson: { lessonId: string; title: string; type: string }) => {
        playUnlockSound();
        // A newly opened quiz gets the "quiz ready" dialog instead of a small notice.
        if (lesson.type === "QUIZ") return;
        const label = lesson.type === "QUIZ" ? "Quiz unlocked" : lesson.type === "VIDEO" ? "Next video unlocked" : "Next lesson unlocked";
        toast.success(`${label}: ${lesson.title}`, {
            description: lesson.type === "QUIZ" ? "Check what you learned before moving on." : "Your next lesson is ready.",
            action: { label: lesson.type === "QUIZ" ? "Take quiz" : "Watch now", onClick: () => setSelectedLesson(lesson.lessonId) },
            duration: 8000,
        });
    };
    /** The quiz the learner should take now: open, not passed yet, and every video before it watched. */
    const readyQuiz = useMemo((): ReadyQuiz | null => {
        if (!canTrackProgress || progressAccessDenied || !progress?.lessons) return null;
        const states = progress.lessons;
        for (let i = 0; i < states.length; i++) {
            const state = states[i];
            if (state.type !== "QUIZ" || !state.unlocked || state.completed) continue;
            const videosBefore = states.slice(0, i).filter((s) => s.type === "VIDEO");
            if (videosBefore.length === 0 || !videosBefore.every((s) => s.completed)) continue;
            const section = course?.sections?.find((s) => s.lessons?.some((l) => l.lessonId === state.lessonId));
            const lesson = section?.lessons?.find((l) => l.lessonId === state.lessonId);
            return {
                lessonId: state.lessonId,
                title: state.title,
                questionCount: lesson?.questions?.length ?? 0,
                passMark: lesson?.quizSettings?.passingPercentage ?? 70,
                isFinal: !!lesson?.quizSettings?.final || ["module quiz", "final exam"].includes(section?.title.toLowerCase() ?? ""),
            };
        }
        return null;
    }, [canTrackProgress, progressAccessDenied, progress?.lessons, course?.sections]);
    const [quizPromptOpen, setQuizPromptOpen] = useState(false);
    useEffect(() => {
        // Not while the learner is already on the quiz; it counts as shown only once really shown.
        if (!readyQuiz || !selectedLesson || selectedLesson === readyQuiz.lessonId) return;
        const key = `pk-quiz-ready-${readyQuiz.lessonId}`;
        try {
            if (sessionStorage.getItem(key)) return;
            sessionStorage.setItem(key, "1");
        }
        catch {
            /* storage blocked: still show it */
        }
        setQuizPromptOpen(true);
    }, [readyQuiz?.lessonId, selectedLesson]);
    const startQuiz = () => {
        setQuizPromptOpen(false);
        if (readyQuiz) setSelectedLesson(readyQuiz.lessonId);
    };
    // Plan certificates are separate from individual module completion.
    const queryClient = useQueryClient();
    const planCertificates = useQuery({
        queryKey: [...certificateKeys.all, "plan-progress", user?.id],
        queryFn: certificatesApi.plans,
        enabled: canTrackProgress && !progressAccessDenied && !!progress,
    });
    const completedCount = progress?.lessons?.filter(state => state.completed).length ?? 0;
    // Refresh certificates only when a lesson is newly completed, not on every page load.
    const completedSeen = useRef<number | null>(null);
    useEffect(() => {
        if (!canTrackProgress || !progress) return;
        if (completedSeen.current !== null && completedCount > completedSeen.current) queryClient.invalidateQueries(certificateKeys.all);
        completedSeen.current = completedCount;
    }, [completedCount, canTrackProgress, progress, queryClient]);
    const earnedCertificate = planCertificates.data?.find(status => status.eligible && status.certificate?.modules.some(module => module.courseId === courseId))?.certificate;
    const handleNext = () => {
        if (nextLesson && !mustFinishCurrent && !lockFor(nextLesson.lessonId))
            setSelectedLesson(nextLesson.lessonId);
    };
    const handlePrev = () => {
        if (prevLesson)
            setSelectedLesson(prevLesson.lessonId);
    };
    const handleLessonComplete = async () => {
        if (selectedLesson && canTrackProgress && !progressAccessDenied) {
            await updateProgress.mutateAsync({
                courseId,
                dto: {
                    lessonId: selectedLesson || undefined,
                    completed: true,
                },
            });
        }
    };
    const currentLesson = flatLessons[currentLessonIndex];
    const [endedLessonId, setEndedLessonId] = useState<string | null>(null);
    const currentCompleted = !!currentLesson && completedIds.has(currentLesson.lessonId);
    /** Next stays disabled until the current video has been watched to the end. */
    const mustFinishCurrent = canTrackProgress && !progressAccessDenied && currentLesson?.type === "VIDEO" && currentLesson?.status === "READY" && !currentCompleted;
    /** The next lesson is still locked for another reason (for example a mandatory quiz). */
    const nextLocked = !!nextLesson && !!lockFor(nextLesson.lessonId);
    const isCurrentLessonAccessible = useMemo(() => {
        if (!currentLesson || !course?.sections)
            return false;
        return course.sections.some((s) => s.lessons?.some((l) => l.lessonId === currentLesson.lessonId) &&
            accessibleSectionIds.includes(s.sectionId));
    }, [currentLesson, course?.sections, accessibleSectionIds]);
    // A signed playback URL is requested only after the learner presses Play.
    const [playRequestedFor, setPlayRequestedFor] = useState<string | null>(null);
    const playRequested = !!currentLesson && playRequestedFor === currentLesson.lessonId;
    const { data: playbackData, isLoading: isLoadingPlayback, errorType: playbackErrorType, errorMessage: playbackErrorMessage, } = useLessonPlaybackUrl(playRequested && !progressAccessDenied && currentLesson?.type === "VIDEO" &&
        (currentLesson?.status === "READY" || canPreviewDraft) &&
        isCurrentLessonAccessible && (canPreviewDraft || lessonStates.get(currentLesson.lessonId)?.unlocked === true)
        ? currentLesson.lessonId
        : null);
    // Pinned per lesson: the background URL refresh must not reload Bunny's player mid-video.
    const embedUrl = usePinnedEmbedUrl(currentLesson?.lessonId, playbackData?.embedUrl);
    const lessonProgress = progress?.lessonProgress?.find((lp) => lp.lessonId === currentLesson?.lessonId);
    const { saveProgress, saveNow } = useSaveVideoProgress({
        onUnlocked: announceUnlocked,
        lessonId: currentLesson?.lessonId || "",
        courseId,
        enabled: canTrackProgress && !progressAccessDenied && isCurrentLessonAccessible && lessonStates.get(currentLesson?.lessonId ?? "")?.unlocked === true && currentLesson?.type === "VIDEO" && (currentLesson?.status === "READY" || canPreviewDraft),
    });
    useEffect(() => {
        if (!selectedLesson &&
            course?.sections &&
            accessibleSectionIds.length > 0) {
            const firstAccessible = course.sections
                .filter((s) => accessibleSectionIds.includes(s.sectionId))
                .flatMap((s) => s.lessons)
                .find((l) => l);
            if (firstAccessible)
                setSelectedLesson(firstAccessible.lessonId);
        }
    }, [course, accessibleSectionIds, selectedLesson]);
    const toggleModule = (sectionId: string) => {
        setExpandedModules((prev) => {
            const next = new Set(prev);
            if (next.has(sectionId)) {
                next.delete(sectionId);
            }
            else {
                next.add(sectionId);
            }
            return next;
        });
    };
    const progressPercentage = learningProgressPercentage(progress?.progress);
    const needsPurchase = !canPreviewDraft && flatLessons.length > 0 && accessibleSectionIds.length === 0;
    if (isLoading || (canTrackProgress && progressLoading && !canPreviewDraft)) {
        return (<div className="flex h-[calc(100vh-4rem)]">
        
        <div className="hidden lg:block w-80 border-r border-border bg-muted/10">
          <div className="p-4 border-b border-border">
            <Skeleton className="h-6 w-3/4 mb-2"/>
            <Skeleton className="h-4 w-1/2"/>
          </div>
          <div className="p-4 space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (<div key={i} className="space-y-2">
                <div className="flex justify-between items-center">
                  <Skeleton className="h-5 w-1/3"/>
                  <Skeleton className="h-4 w-4 rounded-full"/>
                </div>
                <Skeleton className="h-10 w-full"/>
                <Skeleton className="h-10 w-full"/>
              </div>))}
          </div>
        </div>

        
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-5xl mx-auto space-y-6">
            
            <div className="aspect-video w-full rounded-lg overflow-hidden">
              <Skeleton className="h-full w-full"/>
            </div>

            
            <div className="space-y-4">
              <Skeleton className="h-8 w-2/3"/>
              <div className="flex gap-4">
                <Skeleton className="h-10 w-32"/>
                <Skeleton className="h-10 w-32"/>
                <Skeleton className="h-10 w-32"/>
              </div>
              <div className="space-y-2 pt-4">
                <Skeleton className="h-4 w-full"/>
                <Skeleton className="h-4 w-full"/>
                <Skeleton className="h-4 w-3/4"/>
              </div>
            </div>
          </div>
        </div>
      </div>);
    }
    if (!course) {
        return (<div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <EmptyState title="Course not found" description="The course you're looking for doesn't exist." icon={<BookOpen className="h-12 w-12"/>}/>
      </div>);
    }
    if (!canPreviewDraft && (!canTrackProgress || progressAccessDenied)) {
        return <div className="learning-surface p-6"><EmptyState title="Course access required" description="Open the module details to review your access or purchase this module." icon={<Lock className="h-12 w-12" />} action={{ label: "View module", onClick: () => router.push(`/learner/courses/${courseId}`) }} /></div>;
    }
    if (!canPreviewDraft && progressError) return <div className="learning-surface p-6"><p role="alert">Learning progress could not be verified. <button type="button" className="underline" onClick={() => void retryProgress()}>Try again</button></p></div>;
    return (<div className="learning-surface relative flex h-[calc(100vh-4rem)] bg-[var(--ls-canvas)]">
      
      {sidebarOpen && (<button type="button" aria-label="Close course content" className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setSidebarOpen(false)}/>)}

      
      <div className={cn("w-80 border-r border-[var(--ls-divider)] bg-[var(--ls-paper-quiet)] flex flex-col overflow-hidden transition-transform duration-300", "fixed lg:static inset-y-0 left-0 z-50 lg:z-auto", sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0")}>
        <div className="p-4 border-b border-[var(--ls-divider)] bg-[var(--ls-paper)]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-sm text-[var(--ls-ink)] line-clamp-2">
              {course.title}
            </h2>
            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => router.push(`/learner/courses/${courseId}`)}>
              <X className="h-4 w-4"/>
            </Button>
          </div>
          <p className="mb-3 text-xs text-muted-foreground">{formatDuration(getCourseVideoDuration(course.sections))} total</p>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="flex-1 h-1.5 bg-[var(--ls-neutral-tint)] rounded-full overflow-hidden">
              <div className="h-full bg-[var(--ls-accent)] transition-all" style={{ width: `${progressPercentage}%` }}/>
            </div>
            <span className="ls-nums text-xs font-medium whitespace-nowrap text-[var(--ls-ink)]">
              {progressPercentage}%
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {course.sections?.map((section, idx) => {
            const isExpanded = expandedModules.has(section.sectionId);
            const isSectionAccessible = accessibleSectionIds.includes(section.sectionId);
            const sectionComplete = !!section.lessons?.length && section.lessons.every(lesson => completedIds.has(lesson.lessonId));
            return (<div key={section.sectionId} className="border-b border-[var(--ls-divider)]">
                <button onClick={() => toggleModule(section.sectionId)} aria-label={`${section.title}${sectionComplete ? ". Complete" : ""}`} className="w-full px-4 py-3 bg-[var(--ls-paper)] hover:bg-[var(--ls-paper-quiet)] transition-colors flex items-center justify-between text-left group">
                  <span className="inline-flex items-center gap-2 font-semibold text-sm text-[var(--ls-ink)]">
                    {sectionComplete && <CheckCircle2 className="h-4 w-4 text-[var(--ls-ok)]" aria-hidden="true" />}
                    Module {idx + 1}
                    <span className="ml-2 font-normal text-xs text-muted-foreground">{formatDuration(getVideoDuration(section.lessons))}</span>
                  </span>
                  {isExpanded ? (<ChevronUp className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors"/>) : (<ChevronDown className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors"/>)}
                </button>

                {isExpanded && (<div className="bg-[var(--ls-paper)]">
                    <div className="px-4 py-2.5 text-sm font-semibold text-[var(--ls-ink)] border-b border-[var(--ls-divider)]">
                      {section.title}
                    </div>
                    {section.lessons?.map((lesson, lIdx) => {
                        const isCompleted = completedIds.has(lesson.lessonId);
                        const locked = isSectionAccessible && !canPreviewDraft && lessonStates.get(lesson.lessonId)?.unlocked !== true;
                        const lockedQuiz = locked;
                        const isActive = selectedLesson === lesson.lessonId;
                        const canAccess = isSectionAccessible && !locked;
                        const hint = locked ? lockMessage(lesson.lessonId) : undefined;
                        return (<button key={lesson.lessonId} onClick={() => canAccess && setSelectedLesson(lesson.lessonId)} disabled={!canAccess} aria-disabled={!canAccess} tabIndex={canAccess ? 0 : -1} title={hint} aria-label={locked ? `${lesson.title}. Locked. ${hint}` : undefined} className={cn("group/lesson w-full px-4 py-3 text-left flex items-start gap-3 transition-colors text-sm relative", isActive
                                ? "bg-[var(--ls-accent-tint)] border-l-4 border-[var(--ls-accent)] pl-3"
                                : canAccess && "hover:bg-[var(--ls-paper-quiet)]", !canAccess && "cursor-not-allowed", locked && "opacity-60", !isSectionAccessible && "opacity-50")}>
                          {locked && (<span role="tooltip" className="pointer-events-none absolute left-4 right-4 top-full z-30 -mt-1 hidden rounded-md bg-[var(--ls-ink,#302e2a)] px-3 py-2 text-xs font-medium text-[var(--ls-paper,#fff)] shadow-lg group-hover/lesson:block">
                              {hint}
                            </span>)}
                          <div className="mt-0.5 shrink-0 relative flex items-center justify-center">
                            {isCompleted ? (<div className="relative flex items-center justify-center">
                                <Circle className="h-5 w-5 text-[var(--ls-ok)] fill-[var(--ls-ok)]" strokeWidth={0}/>
                                <Check className="h-3 w-3 text-white absolute" strokeWidth={3}/>
                              </div>) : lockedQuiz ? (<Lock className="h-4 w-4 m-0.5 text-[var(--ls-ink-quiet)]" aria-hidden="true"/>) : lesson.type === "QUIZ" ? (<ClipboardCheck className="h-5 w-5 text-[var(--ls-accent)]"/>) : (<Circle className="h-5 w-5 text-[var(--ls-ink-quiet)] stroke-2 fill-none"/>)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={cn("text-sm leading-snug", isActive && "font-semibold text-foreground", !isActive && "text-foreground")}>
                              {lesson.title}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-xs text-muted-foreground">
                                {lesson.type === "VIDEO"
                                ? "Video"
                                : lesson.type === "TEXT"
                                    ? "Reading"
                                    : lesson.type === "QUIZ"
                                        ? "Quiz"
                                        : "Content"}
                              </span>
                              {lesson.duration && (<>
                                  <span className="text-muted-foreground">
                                    •
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {formatDuration(lesson.duration)}
                                  </span>
                                </>)}
                            </div>
                          </div>
                        </button>);
                    })}
                  </div>)}
              </div>);
        })}
        </div>
      </div>

      
      <div className="flex-1 flex flex-col overflow-hidden bg-[var(--ls-canvas)]">
        <div className="lg:hidden p-4 border-b border-[var(--ls-divider)] bg-[var(--ls-paper)] sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="icon" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu className="h-5 w-5"/>
            </Button>
            <h2 className="font-semibold text-sm line-clamp-1">
              {course.title}
            </h2>
            <div className="w-10"/>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-4 md:p-6 space-y-6">
            {currentLesson ? (<>
                {canTrackProgress && progress?.moduleLock && (<div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ls-accent)] bg-[var(--ls-accent-tint)] px-4 py-3 text-sm">
                    <span className="flex items-center gap-2 text-[var(--ls-accent-ink)]">
                      <Lock className="h-4 w-4 shrink-0"/>
                      Complete the required lessons in the previous module and score {progress.moduleLock.requiredScore}% or more on “{progress.moduleLock.quizTitle}” in {progress.moduleLock.courseTitle}
                      {progress.moduleLock.bestScore !== null ? ` (your best so far: ${progress.moduleLock.bestScore}%)` : ""}.
                    </span>
                    <Button size="sm" onClick={() => router.push(`/learner/courses/${progress.moduleLock!.courseId}/watch?watchId=${progress.moduleLock!.quizLessonId}`)}>Go to that quiz</Button>
                  </div>)}
                {earnedCertificate ? (<CertificateReadyCard certificate={earnedCertificate} accountId={user?.publicId} />) : readyQuiz && currentLesson.lessonId !== readyQuiz.lessonId ? (<QuizReadyBar quiz={readyQuiz} onStart={startQuiz}/>) : null}
                <QuizReadyDialog quiz={readyQuiz} open={quizPromptOpen && currentLesson.lessonId !== readyQuiz?.lessonId} onStart={startQuiz} onLater={() => setQuizPromptOpen(false)}/>
                {canPreviewDraft && currentLesson.status === "DRAFT" && <p className="rounded-lg border border-amber-400/30 bg-amber-50 p-3 text-sm text-amber-950">Unpublished development preview · visible only to authorized course staff.</p>}
                <div className={cn("w-full rounded-lg overflow-hidden shadow-lg relative", currentLesson.type === "VIDEO"
                ? "aspect-video bg-black"
                : currentLesson.type === "QUIZ"
                    ? "bg-card h-[min(720px,calc(100dvh-10rem))] min-h-[440px]"
                    : "bg-card min-h-[500px]")}>
                  {!isCurrentLessonAccessible ? (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900">
                      <BookOpen className="h-16 w-16 mb-4 opacity-50"/>
                      <h3 className="text-xl font-semibold">Content Locked</h3>
                      <p className="text-zinc-400 mt-2">
                        You need to purchase this section to view this content.
                      </p>
                    </div>) : lockFor(currentLesson.lessonId) ? (<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-900 p-6 text-center text-white">
                      <Lock className="h-12 w-12 text-zinc-400"/>
                      <h3 className="text-xl font-semibold">Locked</h3>
                      <p className="max-w-md text-zinc-400">{lockMessage(currentLesson.lessonId)}</p>
                      <Button variant="outline" className="border-zinc-600 bg-transparent text-white hover:bg-white/10" onClick={() => goToGate(lockFor(currentLesson.lessonId)!)}>
                        Go to “{lockFor(currentLesson.lessonId)!.title}”
                      </Button>
                    </div>) : currentLesson.type === "VIDEO" ? (<div className="relative w-full h-full">
                      {currentLesson.status === "PROCESSING" ? (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900">
                          <Loader2 className="h-12 w-12 mb-4 animate-spin"/>
                          <h3 className="text-xl font-semibold">
                            Video Processing
                          </h3>
                          <p className="text-zinc-400 mt-2">
                            Your video is being encoded. This may take a few
                            minutes.
                          </p>
                        </div>) : currentLesson.status !== "READY" && !canPreviewDraft ? (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900">
                          <BookOpen className="h-12 w-12 mb-4 opacity-50"/>
                          <h3 className="text-xl font-semibold">
                            Video Not Ready
                          </h3>
                          <p className="text-zinc-400 mt-2">
                            This video is not available for playback yet.
                          </p>
                        </div>) : !playRequested ? (<button type="button" onClick={() => setPlayRequestedFor(currentLesson.lessonId)} className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white bg-zinc-900 group" aria-label={`Play ${currentLesson.title}`}>
                          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/20 transition group-hover:bg-white/20 group-hover:scale-105">
                            <Play className="h-9 w-9 translate-x-0.5 fill-current"/>
                          </span>
                          <span className="text-lg font-medium">{currentLesson.title}</span>
                        </button>) : isLoadingPlayback ? (<PageLoader variant="overlay" size="md" label="Loading video" delay={0} />) : embedUrl ? (<BunnyEmbedPlayer key={currentLesson.lessonId} src={withAutoplay(embedUrl)} className="w-full h-full" title={currentLesson.title} initialPosition={lessonProgress?.lastPosition || 0} onTimeUpdate={(currentTime, duration) => {
                        saveProgress(currentTime, duration);
                    }} onPause={() => saveNow()} onEnded={() => { setEndedLessonId(currentLesson.lessonId); saveNow(); }}/>) : playbackData?.signedUrl ? (<EnhancedVideoPlayer protectedContent src={playbackData.signedUrl} className="w-full h-full" autoPlay={false} initialPosition={lessonProgress?.lastPosition || 0} title={currentLesson.title} onPause={() => saveNow()} onEnded={() => { setEndedLessonId(currentLesson.lessonId); saveNow(); }} onTimeUpdate={(currentTime, duration) => {
                        saveProgress(currentTime, duration);
                    }} onError={(error) => {
                        toast.error(`Video playback error: ${error}`);
                    }}/>) : playbackErrorType === "not_ready" ? (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900"><Loader2 className="mb-4 h-10 w-10 animate-spin"/><h3 className="text-xl font-semibold">Video processing</h3><p className="mt-2 text-zinc-400">Bunny is preparing this video. Playback will refresh automatically.</p></div>) : playbackErrorType === "access_denied" ? (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900">
                          <Lock className="h-12 w-12 mb-4 text-yellow-500"/>
                          <h3 className="text-xl font-semibold">
                            Restricted Access
                          </h3>
                          <p className="text-zinc-400 mt-2 text-center max-w-md">
                            {playbackErrorMessage?.includes("quiz") ? playbackErrorMessage : "Purchase this module to watch this video."}
                          </p>
                          <Button variant="outline" className="mt-4 border-yellow-500 text-yellow-500 hover:bg-yellow-500/10" onClick={() => router.push(`/learner/courses/${courseId}`)}>
                            View Course Details
                          </Button>
                        </div>) : playbackErrorType === "network" ? (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900">
                          <Lock className="h-12 w-12 mb-4 text-red-400"/>
                          <h3 className="text-xl font-semibold">
                            Connection Error
                          </h3>
                          <p className="text-zinc-400 mt-2 text-center max-w-md">
                            Unable to connect. Please check your internet connection.
                          </p>
                        </div>) : (<div className="absolute inset-0 flex flex-col items-center justify-center text-white bg-zinc-900">
                          <Lock className="h-12 w-12 mb-4 text-red-400"/>
                          <h3 className="text-xl font-semibold">
                            Unable to Load Video
                          </h3>
                          <p className="text-zinc-400 mt-2 text-center max-w-md">
                            {playbackErrorMessage || "Failed to load video. Please try again."}
                          </p>
                        </div>)}
                    </div>) : currentLesson.type === "TEXT" ? (<div className="w-full h-full bg-card overflow-y-auto">
                      <div className="max-w-3xl mx-auto px-6 py-12 md:py-16">
                        <article className="prose prose-lg dark:prose-invert max-w-none 
                          prose-headings:font-bold prose-headings:tracking-tight prose-headings:text-foreground
                          prose-p:text-muted-foreground prose-p:leading-relaxed prose-p:text-lg
                          prose-strong:text-foreground prose-strong:font-semibold
                          prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                          prose-img:rounded-xl prose-img:shadow-lg prose-img:my-8 prose-img:border prose-img:border-border/50
                          prose-blockquote:border-l-4 prose-blockquote:border-primary prose-blockquote:bg-muted/30 prose-blockquote:py-2 prose-blockquote:px-6 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
                          prose-li:text-muted-foreground prose-li:marker:text-primary
                          prose-code:bg-muted prose-code:text-foreground prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:before:content-none prose-code:after:content-none
                        ">
                          <ReactMarkdown remarkPlugins={[remarkGfm]} components={{
                    img: ({ node, ...props }) => (<div className="my-8">
                                  <img {...props} className="rounded-xl shadow-md border border-border/40 w-full"/>
                                </div>),
                }}>
                            {currentLesson.textContent || ""}
                          </ReactMarkdown>
                        </article>
                      </div>
                    </div>) : currentLesson.type === "QUIZ" ? (<div className="w-full h-full bg-card p-3 sm:p-5">
                      {currentLesson.questions &&
                    currentLesson.questions.length > 0 ? (<QuizPlayer key={currentLesson.lessonId} courseId={courseId} onUnlocked={announceUnlocked} onModuleUnlocked={announceModuleUnlocked} isFinal={!!currentLesson.quizSettings?.final || !!course?.sections?.some((s) => ["module quiz", "final exam"].includes(s.title.toLowerCase()) && s.lessons?.some((l) => l.lessonId === currentLesson.lessonId))} lessonId={currentLesson.lessonId} questions={currentLesson.questions} passingPercentage={currentLesson.quizSettings?.passingPercentage ?? 70} onComplete={() => {
                        // The server marked the quiz complete when it graded the passing attempt.
                    }}/>) : (<div className="flex flex-col items-center justify-center h-full text-center">
                          <BookOpen className="h-12 w-12 text-muted-foreground mb-4"/>
                          <h3 className="text-xl font-semibold">
                            Quiz Setup Incomplete
                          </h3>
                          <p className="text-muted-foreground">
                            This quiz has no questions yet.
                          </p>
                        </div>)}
                    </div>) : (<div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground bg-muted/30">
                      <BookOpen className="h-16 w-16 mb-4 opacity-50"/>
                      <p>This course item is not available yet</p>
                    </div>)}
                </div>

                <PaidCourseResources key={currentLesson.lessonId} lesson={currentLesson} />

                <div>
                  {endedLessonId === currentLesson.lessonId && nextLesson?.type === "VIDEO" && (<div role="status" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-4" data-testid="next-video-prompt"><div><p className="font-semibold">Watch your next video</p><p className="text-sm text-muted-foreground">{nextLesson.title}</p></div><Button size="sm" onClick={handleNext} disabled={mustFinishCurrent || nextLocked}>{mustFinishCurrent || nextLocked ? "Confirming progress…" : "Watch now"}</Button></div>)}
                  <h1 className="text-2xl font-semibold mb-4 text-[var(--ls-ink)]">
                    {currentLesson.title}
                  </h1>

                  <div className="space-y-4">
                    {currentLesson.description && (<p className="text-muted-foreground leading-relaxed text-base">
                        {currentLesson.description}
                      </p>)}
                    <div className="flex items-center gap-4 text-sm text-muted-foreground pt-2">
                      {currentLesson.duration && (<span>
                          {formatDuration(currentLesson.duration)}
                        </span>)}
                      {currentLesson.duration && (<>
                          <span>•</span>
                          <span>
                            {currentLesson.type === "VIDEO"
                    ? "Video"
                    : currentLesson.type === "TEXT"
                        ? "Reading"
                        : currentLesson.type === "QUIZ"
                            ? "Quiz"
                            : "Content"}
                          </span>
                        </>)}
                    </div>
                  </div>

                  {currentLesson.type === "VIDEO" && currentCompleted && nextLesson?.type === "QUIZ" && (<div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ls-ok)] bg-[var(--ls-ok-tint)] px-4 py-3">
                      <div className="flex items-center gap-2 text-sm font-medium text-[var(--ls-ok)]">
                        <CheckCircle2 className="h-5 w-5"/> Video complete. Check what you learned.
                      </div>
                      <Button size="sm" className="gap-2" onClick={handleNext} title={nextLesson.title}><ClipboardCheck className="h-4 w-4"/>Take the quiz</Button>
                    </div>)}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-[var(--ls-divider)]">
                    <Button variant="outline" onClick={handlePrev} disabled={!prevLesson} size="sm">
                      Previous
                    </Button>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {currentLesson.type === "TEXT" ? (<Button onClick={handleLessonComplete} disabled={!canTrackProgress || progressAccessDenied || updateProgress.isPending || currentCompleted} size="sm">
                          {currentCompleted ? "Completed" : "Mark as Complete"}
                        </Button>) : (<span className={cn("inline-flex items-center gap-1.5 text-xs", currentCompleted ? "text-[var(--ls-ok)]" : "text-[var(--ls-ink-quiet)]")}>
                          {currentCompleted ? (<><CheckCircle2 className="h-4 w-4"/>{currentLesson.type === "QUIZ" ? "Quiz passed" : "Watched"}</>) : currentLesson.type === "QUIZ" ? "Pass the quiz to complete it" : mustFinishCurrent ? (<><Lock className="h-3.5 w-3.5"/>Watch the video to the end to continue</>) : null}
                        </span>)}
                      <Button variant={mustFinishCurrent || nextLocked ? "outline" : "default"} onClick={handleNext} disabled={!nextLesson || mustFinishCurrent || nextLocked} size="sm" className="gap-1.5" title={mustFinishCurrent ? "Watch the video to the end to continue" : nextLocked && nextLesson ? lockMessage(nextLesson.lessonId) : undefined}>
                        {nextLesson?.type === "QUIZ" ? "Next: Quiz" : "Next"}<ArrowRight className="h-4 w-4"/>
                      </Button>
                    </div>
                  </div>
                </div>
              </>) : (<div className="flex flex-col items-center justify-center h-96 text-center">
                <BookOpen className="h-16 w-16 text-muted-foreground mb-4 opacity-50"/>
                <h3 className="text-xl font-semibold mb-2">
                  {flatLessons.length === 0 ? "No videos available yet" : needsPurchase ? "Unlock this course to watch" : "Select a video to start learning"}
                </h3>
                <p className="text-muted-foreground">
                  {flatLessons.length === 0
                    ? canPreviewDraft
                        ? "This course has no videos yet."
                        : accessibleSectionIds.length > 0 ? "This curriculum has no published video sources yet. Your access is active; this is not a payment restriction." : "This curriculum has no published video sources yet."
                    : needsPurchase
                        ? "Purchase this course or an available module to watch these videos."
                        : "Choose a video from this course to begin."}
                </p>
                {flatLessons.length === 0 && <div className="mt-4 flex flex-wrap justify-center gap-3"><Button onClick={() => router.push("/learner/courses")}>Browse published video modules</Button><Button variant="outline" onClick={() => router.push(`/learner/courses/${courseId}`)}>View curriculum</Button></div>}
                {needsPurchase && <Button className="mt-4" onClick={() => router.push(`/learner/courses/${courseId}`)}>View purchase options</Button>}
              </div>)}
            {canTrackProgress && !progressAccessDenied && <ModuleSuggestions afterCourseId={courseId} className="border-t border-[var(--ls-divider)]" />}
          </div>
        </div>
      </div>
    </div>);
}
