import { z } from "zod";

/** Mirrors the API's rule (signup, reset and change password). */
/** Whole string, 8–128 characters: at least one of each kind, and only letters, digits and @$!%*?&. */
export const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,128}$/;
export const PASSWORD_HISTORY_DEPTH = 3;

export const newPasswordSchema = z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .max(128, "Password must not exceed 128 characters")
    .regex(PASSWORD_PATTERN, "Use at least one uppercase letter, one lowercase letter, one number and one of @$!%*?&, and only those characters");

export const PASSWORD_CHECKS: { label: string; test: (value: string) => boolean }[] = [
    { label: "At least 8 characters", test: (v) => v.length >= 8 },
    { label: "An uppercase and a lowercase letter", test: (v) => /[a-z]/.test(v) && /[A-Z]/.test(v) },
    { label: "A number", test: (v) => /\d/.test(v) },
    { label: "A special character (@$!%*?&)", test: (v) => /[@$!%*?&]/.test(v) },
];
