/** Phantom King has two roles: User (stored as LEARNER) and Admin (stored as PLATFORM_ADMIN). */
export const ROLE_OPTIONS = [
    { value: "LEARNER", label: "User" },
    { value: "PLATFORM_ADMIN", label: "Admin" },
] as const;

export type AppRole = (typeof ROLE_OPTIONS)[number]["value"];

/** "User" or "Admin"; any other stored role reads as User. */
export function roleLabel(role: string | null | undefined) {
    return role === "PLATFORM_ADMIN" ? "Admin" : "User";
}
