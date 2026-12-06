import * as React from "react";

import type {
  AuthTokenResponse,
  LogoutRequest,
  UserProfileResponse,
  WorkspaceMode,
} from "@/types/api";

export type AuthStatus = "initializing" | "authenticated" | "anonymous";

export interface AuthContextValue {
  status: AuthStatus;
  mode: WorkspaceMode;
  isAuthenticated: boolean;
  isInitializing: boolean;
  user: UserProfileResponse | null;
  expiresAt: string | null;
  sessionExpiredReason: string | null;
  /** Returns current in-memory PyJWT without reading localStorage/sessionStorage. */
  getAccessToken: () => string | null;
  /** Accepts freshly issued credentials from login, register, or change-password. */
  applyAuthBundle: (bundle: AuthTokenResponse) => void;
  /** Updates user profile metadata in memory without re-issuing tokens. */
  setUserProfile: (profile: UserProfileResponse) => void;
  /** Signs out safely, revoking refresh cookie/sessions and clearing private user caches. */
  logout: (options?: LogoutRequest) => Promise<void>;
  /** Clears session expiration modal notice cleanly. */
  dismissSessionExpired: () => void;
}

export const AuthContext = React.createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
