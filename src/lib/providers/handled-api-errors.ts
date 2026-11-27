/**
 * React Query v4 reports every failed request with `console.error(error)`.
 * The Next.js dev overlay shows each such call as a red error, including API
 * answers the page already handles and shows to the user (a validation
 * message, a locked lesson, an expired session, "video not found"…).
 *
 * This filter skips exactly those calls: a single argument that is a 4xx API
 * response, the playback hook's handled error, or a request that never
 * reached the API (it is restarting or unreachable: the Next.js proxy answers
 * with a plain-text 5xx, or there is no response at all). Pages show their own
 * "try again" state for those. Errors the API itself returns (JSON 5xx) and
 * code errors are still logged as before.
 */
export function isApiUnreachable(error: unknown): boolean {
    const axiosLike = error as { isAxiosError?: boolean; response?: { status?: number; data?: unknown } } | null;
    if (!axiosLike?.isAxiosError) return false;
    if (!axiosLike.response) return true;
    const { status, data } = axiosLike.response;
    // The API answers errors as JSON ({ statusCode, message }); the proxy does not.
    return typeof status === "number" && status >= 500 && (data === undefined || data === null || typeof data === "string");
}

export function isHandledApiAnswer(error: unknown): boolean {
    const status = (error as { response?: { status?: number } } | null)?.response?.status;
    if (typeof status === "number" && status >= 400 && status < 500) return true;
    if (isApiUnreachable(error)) return true;
    // The video player's own errors ({ type, message }): the player shows each one on screen.
    const playback = error as { type?: string; message?: unknown } | null;
    return ["access_denied", "not_found", "not_ready", "network", "unknown"].includes(playback?.type ?? "") && typeof playback?.message === "string";
}

/**
 * Google One Tap (FedCM) logs these when the browser itself ends a pending
 * "Continue as …" request: the page navigated or redirected (sign out, back
 * button, session ended), or no Google account is signed in. Nothing failed;
 * the prompt starts again on the next sign-in page. Other Google errors still show.
 */
const BENIGN_GOOGLE_PROMPT = /^\[GSI_LOGGER\]: FedCM get\(\) rejects with (AbortError|NetworkError)\b/;

export function isBenignGooglePromptLog(args: unknown[]): boolean {
    return typeof args[0] === "string" && BENIGN_GOOGLE_PROMPT.test(args[0]);
}

let installed = false;

export function ignoreHandledApiAnswersInConsole() {
    if (installed || typeof window === "undefined") return;
    installed = true;
    const original = console.error.bind(console);
    console.error = (...args: unknown[]) => {
        if (args.length === 1 && isHandledApiAnswer(args[0])) return;
        if (isBenignGooglePromptLog(args)) return;
        original(...args);
    };
}
