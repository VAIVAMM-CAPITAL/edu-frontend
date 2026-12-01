import { apiClient } from "../client";
export interface QuizQuestionEntity {
    quizQuestionId: string;
    lessonId: string;
    question: string;
    /** isCorrect is present only for course managers; learners never receive the answer key. */
    answers: {
        text: string;
        isCorrect?: boolean;
    }[];
    explanation?: string;
    order: number;
}
/** Server-graded quiz attempt. */
export interface QuizAttemptResult {
    quizAttemptId: string;
    submittedAt: string;
    score: number;
    passed: boolean;
    passingPercentage: number;
    correctCount: number;
    totalQuestions: number;
    attemptsUsed: number;
    attemptsAllowed: number | null;
    attemptsRemaining: number | null;
    courseProgress: number | null;
    nextUnlocked?: { lessonId: string; title: string; type: "VIDEO" | "TEXT" | "QUIZ" } | null;
    /** Set when this final-quiz score opened the learner's next owned module. */
    moduleUnlocked?: { courseId: string; title: string } | null;
    results: {
        quizQuestionId: string;
        selectedIndex: number;
        correct: boolean;
        /** Revealed after submission for review; never included in an unsubmitted learner quiz. */
        correctIndex: number | null;
        explanation: string | null;
    }[];
}
export interface QuizAttemptsSummary {
    lessonId: string;
    passingPercentage: number;
    attemptsAllowed: number | null;
    attemptsUsed: number;
    attemptsRemaining: number | null;
    passed: boolean;
    bestScore: number;
    attempts: { quizAttemptId: string; score: number; passed: boolean; createdAt: string }[];
}
export interface Lesson {
    lessonId: string;
    sectionId: string;
    title: string;
    description?: string;
    type: "VIDEO" | "TEXT" | "QUIZ";
    bunnyVideoId?: string | null;
    pendingBunnyVideoId?: string | null;
    textContent?: string;
    resources?: {
        label: string;
        url: string;
    }[];
    quizSettings?: {
        final?: boolean;
        passingPercentage?: number;
        timeLimitMinutes?: number;
        attemptsAllowed?: number;
        shuffleQuestions?: boolean;
        mandatory?: boolean;
    };
    duration?: number;
    isFreePreview?: boolean;
    status: string;
    order: number;
    questions?: QuizQuestionEntity[];
}
export interface QuizQuestion {
    quizQuestionId?: string;
    text: string;
    options: string[];
    correctOptionIndex: number;
    explanation?: string;
}
export interface CreateLessonDto {
    sectionId: string;
    title: string;
    type: "VIDEO" | "TEXT" | "QUIZ";
    order: number;
    description?: string;
    duration?: number;
    isFreePreview?: boolean;
    resources?: {
        label: string;
        url: string;
    }[];
    quizSettings?: Lesson["quizSettings"];
}
export interface UpdateLessonDto {
    title?: string;
    description?: string;
    textContent?: string;
    resources?: {
        label: string;
        url: string;
    }[];
    quizSettings?: Lesson["quizSettings"];
    bumpQuizVersion?: boolean;
    duration?: number;
    isFreePreview?: boolean;
    status?: string;
    order?: number;
}
export const lessonsApi = {
    getById: async (id: string): Promise<Lesson> => {
        const { data } = await apiClient.get(`/lessons/${id}`);
        return data;
    },
    submitQuiz: async (lessonId: string, answers: Record<string, number>): Promise<QuizAttemptResult> => {
        const { data } = await apiClient.post(`/lessons/${lessonId}/quiz/attempts`, { answers });
        return data;
    },
    getQuizAttempts: async (lessonId: string): Promise<QuizAttemptsSummary> => {
        const { data } = await apiClient.get(`/lessons/${lessonId}/quiz/attempts`);
        return data;
    },
    create: async (dto: CreateLessonDto): Promise<Lesson> => {
        const { data } = await apiClient.post("/lessons", dto);
        return data;
    },
    update: async (id: string, dto: UpdateLessonDto): Promise<Lesson> => {
        const { data } = await apiClient.put(`/lessons/${id}`, dto);
        return data;
    },
    delete: async (id: string) => {
        const { data } = await apiClient.delete(`/lessons/${id}`);
        return data;
    },
    approve: async (id: string) => {
        const { data } = await apiClient.post(`/lessons/${id}/approve`);
        return data;
    },
    reorder: async (sectionId: string, lessons: {
        lessonId: string;
        order: number;
    }[]) => {
        const { data } = await apiClient.post("/lessons/reorder", {
            sectionId,
            lessons,
        });
        return data;
    },
    updateQuizQuestions: async (lessonId: string, questions: QuizQuestion[]) => {
        const { data } = await apiClient.post(`/lessons/${lessonId}/quiz-questions`, { questions });
        return data;
    },
};
