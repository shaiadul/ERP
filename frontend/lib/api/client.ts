import type { AuthResponse, ProblemDetails } from "@/lib/types/erp";

const STORAGE_KEY = "erp_auth_session";

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  expiresAtUtc: string;
  email: string;
}

export class ApiError extends Error {
  status: number;
  title: string;
  detail: string;
  fieldErrors?: Record<string, string[]>;
  traceId?: string;

  constructor(
    status: number,
    title: string,
    detail: string,
    fieldErrors?: Record<string, string[]>,
    traceId?: string
  ) {
    super(detail || title);
    this.name = "ApiError";
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
    this.traceId = traceId;
  }
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "http://localhost:5049";
}

export function loadStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.accessToken || !parsed?.refreshToken || !parsed?.email) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(auth: AuthResponse): StoredSession {
  const session: StoredSession = {
    accessToken: auth.accessToken,
    refreshToken: auth.refreshToken,
    expiresAtUtc: auth.expiresAtUtc,
    email: auth.user.email,
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }
  return session;
}

export function clearStoredSession(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

let refreshPromise: Promise<StoredSession | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function registerUnauthorizedHandler(handler: () => void): () => void {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

async function performTokenRefresh(): Promise<StoredSession | null> {
  const current = loadStoredSession();
  if (!current) return null;

  try {
    const res = await fetch(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: current.email,
        refreshToken: current.refreshToken,
      }),
    });

    if (!res.ok) {
      clearStoredSession();
      return null;
    }

    const data = (await res.json()) as AuthResponse;
    return saveStoredSession(data);
  } catch {
    return null;
  }
}

async function getRefreshedSession(): Promise<StoredSession | null> {
  if (!refreshPromise) {
    refreshPromise = performTokenRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== "") {
      sp.set(key, String(val));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json") || contentType.includes("application/problem+json")) {
    try {
      const problem = (await res.json()) as ProblemDetails;
      const firstValidationMsg = problem.errors
        ? Object.values(problem.errors).flat()[0]
        : undefined;
      return new ApiError(
        res.status,
        problem.title || `HTTP ${res.status}`,
        problem.detail || firstValidationMsg || res.statusText || "Request failed",
        problem.errors,
        problem.traceId
      );
    } catch {
      // fall through
    }
  }
  const text = await res.text().catch(() => "");
  return new ApiError(
    res.status,
    `HTTP ${res.status}`,
    text || res.statusText || "Unexpected server error"
  );
}

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  body?: unknown;
  skipAuth?: boolean;
  signal?: AbortSignal;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, skipAuth = false, signal } = options;
  const url = path.startsWith("http") ? path : `${getApiBaseUrl()}${path}`;

  const execute = async (token?: string): Promise<Response> => {
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (!skipAuth && token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    return fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  };

  const session = skipAuth ? null : loadStoredSession();
  let res = await execute(session?.accessToken);

  if (res.status === 401 && !skipAuth && session?.refreshToken) {
    const refreshed = await getRefreshedSession();
    if (refreshed) {
      res = await execute(refreshed.accessToken);
    } else {
      clearStoredSession();
      unauthorizedHandler?.();
      throw new ApiError(401, "Session Expired", "Your session has expired. Please sign in again.");
    }
  }

  if (!res.ok) {
    if (res.status === 401 && !skipAuth) {
      clearStoredSession();
      unauthorizedHandler?.();
    }
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export function extractErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.fieldErrors) {
      const msgs = Object.entries(err.fieldErrors)
        .flatMap(([field, errors]) => errors.map((e) => (field ? `${field}: ${e}` : e)));
      if (msgs.length > 0) return msgs.join(" • ");
    }
    return err.detail || err.title;
  }
  if (err instanceof Error) return err.message;
  return "An unexpected error occurred.";
}

