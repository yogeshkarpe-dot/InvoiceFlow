import type { ApiErrorEnvelope, HealthResponse } from "@/types/api";

const DEFAULT_API_BASE_URL = "http://localhost:8000/api/v1";
const COLD_START_THRESHOLD_MS = 2500;
const DEFAULT_TIMEOUT_MS = 15000;

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === "string" && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, "");
  }
  return DEFAULT_API_BASE_URL;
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
}

export interface RequestOptions extends Omit<RequestInit, "signal"> {
  token?: string | null;
  timeoutMs?: number;
  onSlowRequest?: () => void;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    token,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    onSlowRequest,
    headers: customHeaders,
    ...fetchOptions
  } = options;

  const baseUrl = getApiBaseUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${baseUrl}${normalizedPath}`;

  const headers = new Headers(customHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  const slowTimerId = onSlowRequest
    ? window.setTimeout(() => onSlowRequest(), COLD_START_THRESHOLD_MS)
    : undefined;

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      let parsedError: ApiErrorEnvelope | null = null;
      try {
        parsedError = (await response.json()) as ApiErrorEnvelope;
      } catch {
        parsedError = null;
      }

      if (parsedError?.error?.code && parsedError?.error?.message) {
        throw new ApiClientError(
          response.status,
          parsedError.error.code,
          parsedError.error.message,
          parsedError.error.details ?? null,
        );
      }

      throw new ApiClientError(
        response.status,
        "HTTP_ERROR",
        `Request failed with status ${response.status}`,
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(
        408,
        "REQUEST_TIMEOUT",
        "Backend request timed out while waiting for a response.",
      );
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      err instanceof Error ? err.message : "Unable to reach the backend API.",
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (slowTimerId !== undefined) {
      window.clearTimeout(slowTimerId);
    }
  }
}

export function checkHealth(options?: RequestOptions): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/health", options);
}
