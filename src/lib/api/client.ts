import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

import { useAuthStore } from "@/lib/store/auth-store";
import { securitySnapshot, waitForSessionUnlock, lockSession, sessionRevoked, bootstrapSecurity } from "@/lib/session-security";
import { MARKET_HEADER, readMarketCookie, marketForCountry } from "@/lib/market";

const getBaseUrl = (): string => {
  // Use same-origin /api so Next.js rewrites proxy to the backend (avoids CORS and network errors)
  if (typeof window !== "undefined") {
    return "/api";
  }
  // Server-side: call backend directly so rewrites are not used for SSR
  const url = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  return url.replace(/\/$/, "");
};

export const apiClient = axios.create({
  baseURL: getBaseUrl(),
  headers: {
    "Content-Type": "application/json",
  },
  // Session cookies are HTTP-only; the browser attaches them to /api requests.
  withCredentials: true,
  timeout: 30000,
});

apiClient.interceptors.request.use(
  async (config) => {
    if (typeof window !== "undefined" && !isAuthControl(config.url ?? "")) {
      const protectedContext = isSignedInArea(window.location.pathname) || !!useAuthStore.getState().user;
      if (protectedContext && !securitySnapshot().verified) await bootstrapSecurity();
      const state = securitySnapshot();
      if (protectedContext && (!state.verified || state.status === "revoked" || state.status === "signed_out")) throw new axios.CanceledError("Session ended before the request was sent.");
    }
    if (typeof window !== "undefined" && securitySnapshot().status === "locked" && !isAuthControl(config.url ?? "")) await waitForSessionUnlock();
    // Remember the sending epoch so a late 401 cannot relock a freshly unlocked tab.
    const request = config as InternalAxiosRequestConfig & { _sessionId?: string | null; _sessionUserId?: string | null };
    request._sessionId = securitySnapshot().sessionId;
    request._sessionUserId = securitySnapshot().userId;
    // Account prices use the saved country; the visitor cookie is only a display hint.
    const account = useAuthStore.getState().user;
    const market = account?.country ? marketForCountry(account.country) : readMarketCookie();
    if (market) {
      config.headers[MARKET_HEADER] = market;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/** Pages that exist only for signed-in users (the router admits them only with a session cookie). */
export function isSignedInArea(pathname: string): boolean {
  return /^\/(learner|instructor|admin|corporate|dashboard)(\/|$)/.test(pathname);
}

/** One refresh at a time: parallel 401s wait for the same request. */
let refreshing: Promise<boolean> | null = null;
export function refreshSession(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (!refreshing) {
    refreshing = axios
      .post(`${getBaseUrl()}/auth/refresh`, null, { withCredentials: true, timeout: 15000 })
      .then(() => true)
      .catch(error => {
        const code = error?.response?.data?.code;
        if (code === "SESSION_EXPIRED") void lockSession();
        else if (code === "SESSION_REVOKED") sessionRevoked(error.response.data.message);
        return false;
      })
      .finally(() => {
        setTimeout(() => {
          refreshing = null;
        }, 0);
      });
  }
  return refreshing;
}

const NO_REFRESH = ["/auth/signup-otp/", "/auth/providers","/auth/me", "/auth/login", "/auth/refresh", "/auth/logout", "/auth/register", "/auth/lock", "/auth/reauthenticate"];
const isAuthControl = (url: string) => {
  const pathname = new URL(url, "http://local.invalid").pathname.replace(/^\/api(?=\/)/, "");
  return NO_REFRESH.some(path => path.endsWith("/") ? pathname.startsWith(path) : pathname === path);
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean; _unlockReplayed?: boolean; _sessionId?: string | null; _sessionUserId?: string | null }) | undefined;
    const url = original?.url ?? "";
    if (error.response?.status === 401 && original && typeof window !== "undefined" && !isAuthControl(url)) {
      const answer = error.response.data as { code?: string; message?: string };
      const current = securitySnapshot();
      if (!original._unlockReplayed && current.status === "active" && original._sessionId && current.sessionId && original._sessionId !== current.sessionId && original._sessionUserId === current.userId) {
        original._unlockReplayed = true;
        original._retried = false;
        return apiClient(original);
      }
      if (answer?.code === "SESSION_REVOKED") {
        sessionRevoked(answer.message);
      } else if (answer?.code === "SESSION_EXPIRED" || securitySnapshot().status === "locked") {
        void lockSession();
        if (!original._unlockReplayed) {
          await waitForSessionUnlock();
          original._unlockReplayed = true;
          original._retried = false;
          return apiClient(original);
        }
      } else if (!original._retried) {
        original._retried = true;
        if (await refreshSession()) return apiClient(original);
        if (securitySnapshot().status === "locked" && !original._unlockReplayed) {
          await waitForSessionUnlock();
          original._unlockReplayed = true;
          original._retried = false;
          return apiClient(original);
        }
        if (securitySnapshot().status !== "revoked") sessionRevoked('Your session has ended. Please sign in again.');
      }
    }
    // Make "Network Error" more actionable (often CORS or backend unreachable)
    if (error.message === "Network Error" || error.code === "ERR_NETWORK") {
      const base = apiClient.defaults.baseURL || "unknown";
      const target = error.config?.url ? `${base}${error.config.url}` : base;
      const hint =
        "Check that the API is running, NEXT_PUBLIC_API_URL is correct, and the backend allows your origin (CORS).";
      Object.assign(error, {
        message: `Network Error calling ${target}. ${hint}`,
      });
    }
    return Promise.reject(error);
  }
);

export default apiClient;

export const axiosGet = async <T = any>(
  url: string,
  params?: Record<string, any>
): Promise<{ data: T }> => {
  const queryParams = new URLSearchParams();

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (value instanceof Date) {
          queryParams.append(key, value.toISOString());
        } else if (typeof value === 'object') {
          queryParams.append(key, JSON.stringify(value));
        } else {
          queryParams.append(key, String(value));
        }
      }
    });
  }

  const queryString = queryParams.toString();
  const fullUrl = queryString ? `${url}?${queryString}` : url;
  const response = await apiClient.get<T>(fullUrl);
  return response;
};

export const axiosPost = async <T = any>(
  url: string,
  data?: any
): Promise<{ data: T }> => {
  const response = await apiClient.post<T>(url, data);
  return response;
};

export const axiosPut = async <T = any>(
  url: string,
  data?: any
): Promise<{ data: T }> => {
  const response = await apiClient.put<T>(url, data);
  return response;
};

export const axiosPatch = async <T = any>(
  url: string,
  data?: any
): Promise<{ data: T }> => {
  const response = await apiClient.patch<T>(url, data);
  return response;
};

export const axiosDelete = async <T = any>(
  url: string
): Promise<{ data: T }> => {
  const response = await apiClient.delete<T>(url);
  return response;
};
