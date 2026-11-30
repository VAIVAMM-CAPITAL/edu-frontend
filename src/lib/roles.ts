export const ROLE_OPTIONS = [
    { value: "LEARNER", label: "Learner" },
    { value: "INSTRUCTOR", label: "Instructor" },
    { value: "CONTENT_ADMIN", label: "Content admin" },
    { value: "CORPORATE_ADMIN", label: "Corporate admin" },
    { value: "PLATFORM_ADMIN", label: "Platform admin" },
] as const;

/** Roles an admin may assign through the edit-user dialog (the API accepts only these). */
export const ASSIGNABLE_ROLE_OPTIONS = [
    { value: "LEARNER", label: "Learner" },
    { value: "PLATFORM_ADMIN", label: "Platform admin" },
] as const;

export type AssignableRole = (typeof ASSIGNABLE_ROLE_OPTIONS)[number]["value"];

export function isAssignableRole(role: string | null | undefined): role is AssignableRole {
    return ASSIGNABLE_ROLE_OPTIONS.some((option) => option.value === role);
}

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
