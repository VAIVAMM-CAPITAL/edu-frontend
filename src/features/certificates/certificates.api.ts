import { apiClient } from "@/lib/api/client";

export interface Certificate {
    certificateNumber: string;
    planId: string;
    planName: string;
    modules: Array<{ courseId: string; title: string }>;
    finalQuizScore: number | null;
    issuedAt: string;
    currentCurriculumComplete?: boolean;
    curriculumUpdated?: boolean;
}

export interface PlanCertificateStatus {
    planId: string;
    planName: string;
    eligible: boolean;
    certificate: Certificate | null;
    previousCertificate: Certificate | null;
    curriculumUpdated: boolean;
    modulesTotal: number;
    modulesCompleted: number;
    progress: number;
    nextModule: { courseId: string; title: string } | null;
}

export interface CertificateStatus {
    moduleCompleted: boolean;
    eligible: boolean;
    certificate: Certificate | null;
    previousCertificate?: Certificate | null;
    curriculumUpdated?: boolean;
    lessonsCompleted: number;
    lessonsTotal: number;
    finalQuiz: { lessonId: string; title: string; bestScore: number | null; requiredScore: number } | null;
    /** The learner's next owned module, if any, and whether it is open yet. */
    nextModule: { courseId: string; title: string; unlocked: boolean } | null;
}

export const certificatesApi = {
    plans: async (): Promise<PlanCertificateStatus[]> => (await apiClient.get("/certificates/plans")).data,
    mine: async (): Promise<Certificate[]> => (await apiClient.get("/certificates")).data,
    status: async (courseId: string): Promise<CertificateStatus> => (await apiClient.get(`/certificates/courses/${courseId}`)).data,
};

/** Same-origin download; the session cookie authorizes it and the API sends the PDF as an attachment. */
export const certificatePdfUrl = (certificateNumber: string) => `/api/certificates/${encodeURIComponent(certificateNumber)}/pdf`;

export const certificateKeys = {
    all: ["certificates"] as const,
    mine: () => ["certificates", "mine"] as const,
    status: (courseId: string) => ["certificates", "status", courseId] as const,
};
