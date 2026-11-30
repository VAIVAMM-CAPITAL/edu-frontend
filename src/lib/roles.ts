export const ROLE_OPTIONS = [
    { value: "LEARNER", label: "Learner" },
    { value: "INSTRUCTOR", label: "Instructor" },
    { value: "CONTENT_ADMIN", label: "Content admin" },
    { value: "CORPORATE_ADMIN", label: "Corporate admin" },
    { value: "PLATFORM_ADMIN", label: "Platform admin" },
] as const;

export type AppRole = (typeof ROLE_OPTIONS)[number]["value"];

const ROLE_LABELS: Record<string, string> = {
    LEARNER: "Learner",
    INSTRUCTOR: "Instructor",
    CONTENT_ADMIN: "Content admin",
    CORPORATE_ADMIN: "Corporate admin",
    PLATFORM_ADMIN: "Platform admin",
};

/** Human-readable role label for any stored role value. */
export function roleLabel(role: string | null | undefined): string {
    if (!role) return "Unknown";
    return ROLE_LABELS[role] ?? role;
}
