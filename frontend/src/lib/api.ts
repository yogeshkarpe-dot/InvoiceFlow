import type { ApiErrorEnvelope, BinaryDownloadResult } from "@/types/api";

const DEV_API_BASE_URL = "http://localhost:8000/api/v1";
const PROD_API_BASE_URL = "/api/v1";
export const COLD_START_THRESHOLD_MS = 2500;
export const DEFAULT_TIMEOUT_MS = 15000;
export const CSRF_COOKIE_NAME = "invoiceflow_csrf_token";

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === "string" && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, "");
  }
  return import.meta.env.PROD ? PROD_API_BASE_URL : DEV_API_BASE_URL;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details: unknown = null) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isCsrfError(): boolean {
    return this.status === 403 && this.code === "CSRF_VALIDATION_FAILED";
  }

  get isConflict(): boolean {
    return this.status === 409;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }

  get isTimeout(): boolean {
    return this.status === 408 || this.code === "REQUEST_TIMEOUT";
  }
}

export function getCsrfTokenFromCookie(cookieSource?: string): string | null {
  const raw =
    cookieSource ?? (typeof document !== "undefined" ? document.cookie : "");
  if (!raw) {
    return null;
  }
  const pairs = raw.split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === CSRF_COOKIE_NAME) {
      const value = pair.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

export interface ApiAuthBridge {
  getAccessToken: () => string | null;
  ensureFreshAccessToken: () => Promise<string | null>;
  refreshAfterUnauthorized: () => Promise<string | null>;
}

let activeAuthBridge: ApiAuthBridge | null = null;
const slowRequestListeners = new Set<() => void>();

export function registerApiAuthBridge(bridge: ApiAuthBridge | null): void {
  activeAuthBridge = bridge;
}

export function subscribeSlowRequests(listener: () => void): () => void {
  slowRequestListeners.add(listener);
  return () => {
    slowRequestListeners.delete(listener);
  };
}

function notifySlowRequest(localHandler?: () => void): void {
  localHandler?.();
  slowRequestListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore UI subscriber errors cleanly.
    }
  });
}

export interface RequestOptions extends Omit<RequestInit, "signal"> {
  token?: string | null;
  timeoutMs?: number;
  signal?: AbortSignal;
  onSlowRequest?: () => void;
  /** Attach X-CSRF-Token from the readable CSRF cookie when true. */
  includeCsrf?: boolean;
  /**
   * Controls automatic 401 refresh + single replay.
   * Defaults to true strictly for idempotent GET/HEAD requests, and false for non-idempotent mutations.
   */
  allowAuthRetry?: boolean;
  /** Set true to skip reading auth bridge bearer token (e.g., anonymous demo/login endpoints). */
  skipAuth?: boolean;
}

export function buildQueryString(
  params?: Record<string, string | number | boolean | null | undefined>,
): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

function combineAbortSignals(external?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
  abortForTimeout: () => void;
  didTimeout: () => boolean;
} {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort(external?.reason);
  };

  if (external) {
    if (external.aborted) {
      controller.abort(external.reason);
    } else {
      external.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      if (external) {
        external.removeEventListener("abort", onExternalAbort);
      }
    },
    abortForTimeout: () => {
      timedOut = true;
      controller.abort();
    },
    didTimeout: () => timedOut,
  };
}

async function parseErrorResponse(response: Response): Promise<ApiClientError> {
  let parsedError: ApiErrorEnvelope | null;
  try {
    parsedError = (await response.json()) as ApiErrorEnvelope;
  } catch {
    return new ApiClientError(
      response.status,
      "HTTP_ERROR",
      `Request failed with status ${response.status}`,
    );
  }

  if (parsedError?.error?.code && parsedError?.error?.message) {
    return new ApiClientError(
      response.status,
      parsedError.error.code,
      parsedError.error.message,
      parsedError.error.details ?? null,
    );
  }

  return new ApiClientError(
    response.status,
    "HTTP_ERROR",
    `Request failed with status ${response.status}`,
  );
}

function isIdempotentHttpMethod(method: string | undefined): boolean {
  const normalized = (method ?? "GET").toUpperCase();
  return normalized === "GET" || normalized === "HEAD" || normalized === "OPTIONS";
}

function isFormDataBody(body: BodyInit | null | undefined): boolean {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

async function executeRawFetch(
  path: string,
  options: RequestOptions,
  responseMode: "json" | "blob" | "void",
  hasRetriedAuth = false,
): Promise<unknown> {
  const {
    token,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal: externalSignal,
    onSlowRequest,
    includeCsrf = false,
    allowAuthRetry,
    skipAuth = false,
    headers: customHeaders,
    method,
    body,
    credentials,
    ...fetchOptions
  } = options;

  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  let resolvedToken = token ?? null;
  if (!resolvedToken && !skipAuth && activeAuthBridge) {
    if (hasRetriedAuth) {
      resolvedToken = activeAuthBridge.getAccessToken();
    } else {
      resolvedToken = await activeAuthBridge.ensureFreshAccessToken();
    }
  }

  const headers = new Headers(customHeaders);
  if (!headers.has("Accept")) {
    headers.set(
      "Accept",
      responseMode === "blob" ? "*/*" : "application/json",
    );
  }
  if (!isFormDataBody(body) && body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (resolvedToken) {
    headers.set("Authorization", `Bearer ${resolvedToken}`);
  }
  if (includeCsrf && !headers.has("X-CSRF-Token")) {
    const csrfToken = getCsrfTokenFromCookie();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  const combined = combineAbortSignals(externalSignal);
  const timeoutId = window.setTimeout(() => combined.abortForTimeout(), timeoutMs);
  const slowTimerId = window.setTimeout(() => notifySlowRequest(onSlowRequest), COLD_START_THRESHOLD_MS);

  const shouldIncludeCredentials =
    credentials ?? (normalizedPath.startsWith("/auth") ? "include" : undefined);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      method,
      body,
      headers,
      ...(shouldIncludeCredentials ? { credentials: shouldIncludeCredentials } : {}),
      signal: combined.signal,
    });

    const canRetry401 =
      !hasRetriedAuth &&
      !skipAuth &&
      activeAuthBridge !== null &&
      (allowAuthRetry ?? isIdempotentHttpMethod(method));

    if (response.status === 401 && canRetry401 && activeAuthBridge) {
      const nextToken = await activeAuthBridge.refreshAfterUnauthorized();
      if (nextToken) {
        return executeRawFetch(
          path,
          { ...options, token: nextToken },
          responseMode,
          true,
        );
      }
    }

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    if (responseMode === "void" || response.status === 204) {
      return undefined;
    }

    if (responseMode === "blob") {
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition");
      const filenameMatch = disposition?.match(/filename="?([^";]+)"?/i);
      const result: BinaryDownloadResult = {
        blob,
        filename: filenameMatch?.[1] ?? null,
        contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
      };
      return result;
    }

    const text = await response.text();
    return text.length > 0 ? JSON.parse(text) : undefined;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (combined.didTimeout()) {
      throw new ApiClientError(
        408,
        "REQUEST_TIMEOUT",
        "Backend request timed out while waiting for a response.",
      );
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        499,
        "REQUEST_ABORTED",
        "Request was cancelled.",
      );
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      err instanceof Error ? err.message : "Unable to reach the backend API.",
    );
  } finally {
    window.clearTimeout(timeoutId);
    window.clearTimeout(slowTimerId);
    combined.cleanup();
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await executeRawFetch(path, options, "json")) as T;
}

export function apiGet<T>(
  path: string,
  options: Omit<RequestOptions, "method" | "body"> = {},
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "GET" });
}

export function apiPost<T, B = unknown>(
  path: string,
  body?: B,
  options: Omit<RequestOptions, "method" | "body"> = {},
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "POST",
    allowAuthRetry: false,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function apiPatch<T, B = unknown>(
  path: string,
  body: B,
  options: Omit<RequestOptions, "method" | "body"> = {},
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "PATCH",
    allowAuthRetry: false,
    body: JSON.stringify(body),
  });
}

export function apiDelete(
  path: string,
  options: Omit<RequestOptions, "method" | "body"> = {},
): Promise<void> {
  return executeRawFetch(
    path,
    { ...options, method: "DELETE", allowAuthRetry: false },
    "void",
  ) as Promise<void>;
}

export function apiUpload<T>(
  path: string,
  formData: FormData,
  options: Omit<RequestOptions, "method" | "body"> = {},
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    method: "POST",
    allowAuthRetry: false,
    body: formData,
  });
}

export async function apiBlob(
  path: string,
  options: Omit<RequestOptions, "method" | "body"> = {},
): Promise<BinaryDownloadResult> {
  return (await executeRawFetch(
    path,
    { ...options, method: "GET" },
    "blob",
  )) as BinaryDownloadResult;
}

export function checkHealth(
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<import("@/types/api").HealthResponse> {
  return apiGet<import("@/types/api").HealthResponse>("/health", {
    skipAuth: true,
    ...options,
  });
}
