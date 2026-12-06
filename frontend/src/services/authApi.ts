import { apiGet, apiPatch, apiPost, type RequestOptions } from "@/lib/api";
import type {
  ActionMessageResponse,
  AuthTokenResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  LogoutRequest,
  ProfileUpdateRequest,
  RegisterRequest,
  ResetPasswordRequest,
  SessionStatusResponse,
  UserProfileResponse,
} from "@/types/api";

export function getSessionStatus(
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<SessionStatusResponse> {
  return apiGet<SessionStatusResponse>("/auth/session", {
    credentials: "include",
    ...options,
  });
}

export function registerAccount(
  payload: RegisterRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<AuthTokenResponse> {
  return apiPost<AuthTokenResponse, RegisterRequest>("/auth/register", payload, {
    skipAuth: true,
    credentials: "include",
    ...options,
  });
}

export function loginAccount(
  payload: LoginRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<AuthTokenResponse> {
  return apiPost<AuthTokenResponse, LoginRequest>("/auth/login", payload, {
    skipAuth: true,
    credentials: "include",
    ...options,
  });
}

export function refreshSession(
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<AuthTokenResponse> {
  return apiPost<AuthTokenResponse>("/auth/refresh", undefined, {
    skipAuth: true,
    includeCsrf: true,
    credentials: "include",
    ...options,
  });
}

export function logoutSession(
  payload: LogoutRequest = { revoke_all: false },
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<ActionMessageResponse> {
  return apiPost<ActionMessageResponse, LogoutRequest>("/auth/logout", payload, {
    includeCsrf: true,
    credentials: "include",
    ...options,
  });
}

export function getProfile(
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<UserProfileResponse> {
  return apiGet<UserProfileResponse>("/auth/profile", options);
}

export function updateProfile(
  payload: ProfileUpdateRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<UserProfileResponse> {
  return apiPatch<UserProfileResponse, ProfileUpdateRequest>("/auth/profile", payload, options);
}

export function changePassword(
  payload: ChangePasswordRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<AuthTokenResponse> {
  return apiPost<AuthTokenResponse, ChangePasswordRequest>("/auth/change-password", payload, {
    credentials: "include",
    ...options,
  });
}

export function forgotPassword(
  payload: ForgotPasswordRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<ActionMessageResponse> {
  return apiPost<ActionMessageResponse, ForgotPasswordRequest>("/auth/forgot-password", payload, {
    skipAuth: true,
    ...options,
  });
}

export function resetPassword(
  payload: ResetPasswordRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<ActionMessageResponse> {
  return apiPost<ActionMessageResponse, ResetPasswordRequest>("/auth/reset-password", payload, {
    skipAuth: true,
    credentials: "include",
    ...options,
  });
}
