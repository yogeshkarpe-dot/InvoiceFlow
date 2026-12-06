import * as React from "react";

import { AuthContext, type AuthContextValue, type AuthStatus } from "@/contexts/auth-context";
import {
  ApiClientError,
  getCsrfTokenFromCookie,
  registerApiAuthBridge,
} from "@/lib/api";
import { sessionFileCache } from "@/lib/sessionFileCache";
import { workspaceCache } from "@/lib/workspaceCache";
import { logoutSession, refreshSession } from "@/services/authApi";
import type {
  AuthTokenResponse,
  LogoutRequest,
  UserProfileResponse,
} from "@/types/api";

const PROACTIVE_REFRESH_WINDOW_MS = 30_000;

interface InMemoryCredentials {
  accessToken: string;
  expiresAtMs: number;
  userId: string;
}

export interface AuthProviderProps {
  children: React.ReactNode;
  /** Overrides initial boot cookie check; useful in tests. */
  skipInitialRefresh?: boolean;
}

export function AuthProvider({ children, skipInitialRefresh = false }: AuthProviderProps) {
  const [status, setStatus] = React.useState<AuthStatus>(() => {
    if (skipInitialRefresh) {
      return "anonymous";
    }
    return getCsrfTokenFromCookie() !== null ? "initializing" : "anonymous";
  });
  const [user, setUser] = React.useState<UserProfileResponse | null>(null);
  const [expiresAt, setExpiresAt] = React.useState<string | null>(null);
  const [sessionExpiredReason, setSessionExpiredReason] = React.useState<string | null>(null);

  // Strictly memory-resident credentials; never mirrored into localStorage or sessionStorage.
  const credentialsRef = React.useRef<InMemoryCredentials | null>(null);
  const singleFlightRefreshRef = React.useRef<Promise<string | null> | null>(null);

  const clearAuthenticatedMemory = React.useCallback((nextStatus: AuthStatus) => {
    credentialsRef.current = null;
    setUser(null);
    setExpiresAt(null);
    setStatus(nextStatus);
    sessionFileCache.clear();
    workspaceCache.clearUserCaches();
  }, []);

  const applyAuthBundle = React.useCallback((bundle: AuthTokenResponse) => {
    const previousUserId = credentialsRef.current?.userId ?? null;
    if (previousUserId !== bundle.user.id) {
      sessionFileCache.clear();
      workspaceCache.clearUserCaches();
    }

    const parsedExpiry = Date.parse(bundle.expires_at);
    credentialsRef.current = {
      accessToken: bundle.access_token,
      expiresAtMs: Number.isFinite(parsedExpiry)
        ? parsedExpiry
        : Date.now() + 14 * 60 * 1000,
      userId: bundle.user.id,
    };

    setUser(bundle.user);
    setExpiresAt(bundle.expires_at);
    setSessionExpiredReason(null);
    setStatus("authenticated");
  }, []);

  const performSingleFlightRefresh = React.useCallback(
    async (notifyOnFailure: boolean): Promise<string | null> => {
      if (singleFlightRefreshRef.current) {
        return singleFlightRefreshRef.current;
      }

      const pending = (async (): Promise<string | null> => {
        try {
          const bundle = await refreshSession();
          applyAuthBundle(bundle);
          return bundle.access_token;
        } catch (err) {
          const wasAuthenticated = credentialsRef.current !== null;
          clearAuthenticatedMemory("anonymous");

          if (notifyOnFailure && wasAuthenticated) {
            if (err instanceof ApiClientError && err.code === "AUTH_REFRESH_REUSE_DETECTED") {
              setSessionExpiredReason(
                "For your security, this session was revoked after detecting reuse of a rotated token. Please sign in again.",
              );
            } else {
              setSessionExpiredReason(
                "Your authenticated workspace session expired. Sign in again to continue.",
              );
            }
          }
          return null;
        } finally {
          singleFlightRefreshRef.current = null;
        }
      })();

      singleFlightRefreshRef.current = pending;
      return pending;
    },
    [applyAuthBundle, clearAuthenticatedMemory],
  );

  // Register bridge with API client so requests read memory-only JWT and trigger single-flight refresh.
  React.useEffect(() => {
    registerApiAuthBridge({
      getAccessToken: () => credentialsRef.current?.accessToken ?? null,
      ensureFreshAccessToken: async () => {
        const current = credentialsRef.current;
        if (!current) {
          return null;
        }
        if (current.expiresAtMs - Date.now() <= PROACTIVE_REFRESH_WINDOW_MS) {
          return performSingleFlightRefresh(true);
        }
        return current.accessToken;
      },
      refreshAfterUnauthorized: async () => performSingleFlightRefresh(true),
    });

    return () => {
      registerApiAuthBridge(null);
    };
  }, [performSingleFlightRefresh]);

  // Attempt silent cookie-backed session restoration on mount only when CSRF session cookie exists.
  React.useEffect(() => {
    if (skipInitialRefresh || getCsrfTokenFromCookie() === null) {
      return;
    }

    let cancelled = false;
    void (async () => {
      await performSingleFlightRefresh(false);
      if (cancelled) return;
    })();

    return () => {
      cancelled = true;
    };
  }, [skipInitialRefresh, performSingleFlightRefresh]);

  const logout = React.useCallback(
    async (options: LogoutRequest = { revoke_all: false }) => {
      const token = credentialsRef.current?.accessToken ?? null;
      try {
        await logoutSession(options, {
          token,
          skipAuth: true,
        });
      } catch {
        // Always complete local memory cleanup even if network call fails.
      } finally {
        clearAuthenticatedMemory("anonymous");
        setSessionExpiredReason(null);
      }
    },
    [clearAuthenticatedMemory],
  );

  const dismissSessionExpired = React.useCallback(() => {
    setSessionExpiredReason(null);
  }, []);

  const getAccessToken = React.useCallback(
    () => credentialsRef.current?.accessToken ?? null,
    [],
  );

  const value = React.useMemo<AuthContextValue>(
    () => ({
      status,
      mode: status === "authenticated" ? "user" : "demo",
      isAuthenticated: status === "authenticated",
      isInitializing: status === "initializing",
      user,
      expiresAt,
      sessionExpiredReason,
      getAccessToken,
      applyAuthBundle,
      setUserProfile: setUser,
      logout,
      dismissSessionExpired,
    }),
    [
      status,
      user,
      expiresAt,
      sessionExpiredReason,
      getAccessToken,
      applyAuthBundle,
      logout,
      dismissSessionExpired,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
