import { apiClient } from "../client";
import type { QuizQuestionEntity } from "./lessons";
import { MARKET_HEADER, type MarketCode } from "@/lib/market";
export interface Course {
    isPurchased?: boolean;
    hasAccess?: boolean;
    courseId: string;
    title: string;
    slug: string;
    description: string;
    thumbnail?: string;
    /** Price in the visitor's country; null when the module is not on sale there. */
    price: string | null;
    /** Country price list the price comes from (US, UK, AE or IN). */
    market?: string;
    /** False when the module has no price in the visitor's country. */
    purchasable?: boolean;
    compareAtPrice?: string | null;
    currency: string;
    status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    instructorId: string;
    categoryId: string;
    createdAt: string;
    updatedAt: string;
    reviewStatus?: "PENDING_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" | "REJECTED";
    submittedAt?: string;
    reviewedAt?: string;
    reviewNotes?: string;
    rejectionReason?: string;
    sections?: SectionWithLessons[];
    instructor?: {
        firstName?: string;
        lastName?: string;
        email: string;
    };
    category?: {
        name: string;
        slug: string;
    };
    accessibleSectionIds?: string[];
    learningOutcomes?: string[];
    requirements?: string[];
    targetAudience?: string[];
    /** Advisory: the module suggested before this one. Never locks access. */
    recommendedFirstCourseId?: string | null;
    /** The suggested module, its final quiz and the learner's standing on it (GET /courses/:id). */
    recommendedFirst?: RecommendedFirstModule | null;
    /** Advertised coupon shown as a badge on this module (not owned); applied in the cart from here. */
    offer?: import("@/lib/market").MarketPrice["offer"];
}
export interface RecommendedFirstModule {
    courseId: string;
    title: string;
    slug: string;
    quiz: { lessonId: string; title: string; passingPercentage: number | null } | null;
    owned: boolean;
    quizPassed: boolean;
}
export interface SectionWithLessons {
    sectionId: string;
    title: string;
    description?: string;
    order: number;
    priceType?: "INCLUDED" | "INDIVIDUAL" | "BOTH";
    sectionPrice?: string | null;
    sectionCurrency?: string;
    sectionMarket?: string;
    sectionPurchasable?: boolean;
    lessons: LessonInCourse[];
}
export interface LessonInCourse {
    resources?: { label: string; resourceIndex?: number; locked?: boolean; url?: string }[];
    lessonId: string;
    title: string;
    type: "VIDEO" | "TEXT" | "QUIZ";
    duration?: number;
    url?: string;
    videoUrl?: string;
    textContent?: string;
    description?: string;
    questions?: QuizQuestionEntity[];
    quizSettings?: { passingPercentage?: number; attemptsAllowed?: number; mandatory?: boolean; final?: boolean } | null;
    order: number;
    status?: "DRAFT" | "PENDING_APPROVAL" | "PROCESSING" | "READY";
    isFreePreview?: boolean;
}
export interface CreateCourseDto {
    title: string;
    description: string;
    shortDescription?: string;
    thumbnail?: string;
    slug: string;
    categoryId: string;
    price?: number;
    compareAtPrice?: number;
    currency?: string;
    level?: string;
    language?: string;
    learningOutcomes?: string[];
    requirements?: string[];
    targetAudience?: string[];
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}
export interface UpdateCourseDto extends Partial<CreateCourseDto> {
    thumbnail?: string;
    recommendedFirstCourseId?: string | null;
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
}
export interface CourseFilters {
    search?: string;
    categoryId?: string;
    status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    instructorId?: string;
    page?: number;
    limit?: number;
    /** true: only modules with playable videos; false: only modules without. */
    hasVideos?: boolean;
}
export interface CoursesResponse {
    data: Course[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export const coursesApi = {
    getAll: async (filters?: CourseFilters) => {
        const params = new URLSearchParams();
        if (filters?.search)
            params.set("search", filters.search);
        if (filters?.categoryId)
            params.set("categoryId", filters.categoryId);
        if (filters?.status)
            params.set("status", filters.status);
        if (filters?.instructorId)
            params.set("instructorId", filters.instructorId);
        if (filters?.page)
            params.set("page", String(filters.page));
        if (filters?.limit)
            params.set("limit", String(filters.limit));
        const { data } = await apiClient.get(`/courses?${params.toString()}`);
        return data;
    },
    /** `market` fetches the module priced for that country instead of the visitor's. */
    getById: async (id: string, options?: { market?: MarketCode }): Promise<Course> => {
        const { data } = await apiClient.get(`/courses/${id}`, options?.market ? { headers: { [MARKET_HEADER]: options.market } } : undefined);
        return data;
    },
    getBySlug: async (slug: string): Promise<Course> => {
        const { data } = await apiClient.get(`/courses/slug/${slug}`);
        return data;
    },
    create: async (dto: CreateCourseDto): Promise<Course> => {
        const { data } = await apiClient.post("/courses", dto);
        return data;
    },
    update: async (id: string, dto: UpdateCourseDto): Promise<Course> => {
        const { data } = await apiClient.put(`/courses/${id}`, dto);
        return data;
    },
    delete: async (id: string) => {
        const { data } = await apiClient.delete(`/courses/${id}`);
        return data;
    },
    submitForReview: async (id: string) => {
        const { data } = await apiClient.post(`/courses/${id}/submit-review`);
        return data;
    },
    approve: async (id: string, notes?: string, publish?: boolean) => {
        const { data } = await apiClient.post(`/courses/${id}/approve`, {
            notes,
            publish,
        });
        return data;
    },
    requestChanges: async (id: string, notes?: string) => {
        const { data } = await apiClient.post(`/courses/${id}/request-changes`, {
            notes,
        });
        return data;
    },
    reject: async (id: string, reason: string) => {
        const { data } = await apiClient.post(`/courses/${id}/reject`, { reason });
        return data;
    },
    unpublish: async (id: string) => {
        const { data } = await apiClient.post(`/courses/${id}/unpublish`);
        return data;
    },
};
