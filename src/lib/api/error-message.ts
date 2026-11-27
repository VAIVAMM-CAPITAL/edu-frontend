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
    if (Array.isArray(message)) return message.find((item): item is string => typeof item === "string" && item.length > 0) ?? fallback;
    return typeof message === "string" && message ? message : fallback;
}

/** Like apiErrorMessage, but a thrown Error with no HTTP response keeps its own message. */
export function errorMessage(error: unknown, fallback: string): string {
    if ((error as HttpErrorShape | null)?.response) return apiErrorMessage(error, fallback);
    // Duck-typed rather than instanceof, so errors from another realm (iframe, worker) count too.
    const message = (error as { message?: unknown } | null)?.message;
    return typeof message === "string" && message ? message : fallback;
}
