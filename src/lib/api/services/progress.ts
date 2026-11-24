import { apiClient } from '../client';
export interface CourseProgress {
    courseProgressId: string;
    userId: string;
    courseId: string;
    progress: string;
    /** Current published curriculum, including required quiz results; computed by the backend. */
    moduleCompleted?: boolean;
    lessonsCompleted?: number;
    lessonsTotal?: number;
    /** Module progress counts videos only: started (even one second) or finished, out of the module's videos. */
    videosWatched?: number;
    videosCompleted?: number;
    videosTotal?: number;
    timeSpent: number;
    lastAccessed: string;
    lessonProgress: LessonProgress[];
    /** Unlock state of every published lesson, computed by the API for this learner. */
    lessons?: LessonState[];
    /** Set on a save that finished a lesson: the one lesson it just opened. */
    nextUnlocked?: UnlockedLesson | null;
    /** Set while this whole module waits for an earlier module's final quiz (85%+). */
    moduleLock?: ModuleLock | null;
}
export interface ModuleLock {
    courseId: string;
    courseTitle: string;
    quizLessonId: string;
    quizTitle: string;
    bestScore: number | null;
    requiredScore: number;
}
export interface UnlockedLesson {
    lessonId: string;
    title: string;
    type: "VIDEO" | "TEXT" | "QUIZ";
}
export interface LessonState {
    lessonId: string;
    title: string;
    type: "VIDEO" | "TEXT" | "QUIZ";
    completed: boolean;
    unlocked: boolean;
    /** What must be finished first: a video to watch to the end, or a quiz to pass. */
    lockedBy: { lessonId: string; title: string; type: "VIDEO" | "QUIZ" | "MODULE"; courseId?: string; courseTitle?: string } | null;
}
export interface LessonProgress {
    lessonProgressId: string;
    progressId: string;
    lessonId: string;
    completed: boolean;
    timeSpent: number;
    lastPosition?: number;
    lastAccessed: string;
}
export interface UpdateProgressDto {
    lessonId?: string;
    completed?: boolean;
    progress?: number;
    timeSpent?: number;
    lastPosition?: number;
}
export const progressApi = {
    getCourseProgress: async (courseId: string): Promise<CourseProgress> => {
        const { data } = await apiClient.get(`/progress/courses/${courseId}`);
        return data;
    },
    updateProgress: async (courseId: string, dto: UpdateProgressDto): Promise<CourseProgress> => {
        const { data } = await apiClient.put(`/progress/courses/${courseId}`, dto);
        return data;
    },
};
