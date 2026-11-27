type HttpErrorShape = { response?: { status?: number; data?: { message?: unknown } } };

/**
 * A message from the API that is safe to show the learner. Uses the server's own
 * wording for request errors (4xx: our messages, or the first validation message);
 * server faults (5xx) and unexpected shapes fall back to the given text.
 */
export function apiErrorMessage(error: unknown, fallback: string): string {
    const response = (error as HttpErrorShape | null)?.response;
    if (!response || (response.status ?? 0) >= 500) return fallback;
    const message = response.data?.message;
    const first = Array.isArray(message)
        ? message.find((item): item is string => typeof item === "string" && item.length > 0)
        : typeof message === "string" && message ? message : undefined;
    return first ? friendlyValidationMessage(first) : fallback;
}

/**
 * class-validator's default messages name the DTO property and may embed the
 * regex ("phoneNumber must match /^\+[1-9]\d{7,14}$/ regular expression").
 * Those are rewritten to name the field in plain words. Our own messages are
 * written as sentences (capitalised, no property path) and pass through.
 */
export function friendlyValidationMessage(message: string): string {
    const raw = /^([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*)\s+(?:must|should)\b/.exec(message);
    if (!raw) return message;
    const property = raw[1].split(".").filter((part) => !/^\d+$/.test(part)).at(-1) ?? raw[1];
    const field = property.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
    return `Please check the ${field} field and try again.`;
}

/** Like apiErrorMessage, but a thrown Error with no HTTP response keeps its own message. */
export function errorMessage(error: unknown, fallback: string): string {
    if ((error as HttpErrorShape | null)?.response) return apiErrorMessage(error, fallback);
    // Duck-typed rather than instanceof, so errors from another realm (iframe, worker) count too.
    const message = (error as { message?: unknown } | null)?.message;
    return typeof message === "string" && message ? message : fallback;
}
