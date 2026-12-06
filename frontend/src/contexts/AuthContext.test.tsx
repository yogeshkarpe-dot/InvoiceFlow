import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SessionExpiredDialog } from "@/components/auth/SessionExpiredDialog";
import { GuestOnlyRoute, RequireAuth } from "@/components/routing/RouteGuards";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/auth-context";
import { ApiClientError, apiGet } from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import * as authApi from "@/services/authApi";
import type { AuthTokenResponse } from "@/types/api";

function makeAuthBundle(overrides: Partial<AuthTokenResponse> = {}): AuthTokenResponse {
  return {
    access_token: "jwt-memory-token-1",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id: "user-1",
      email: "controller@example.com",
      full_name: "Elena Rostova",
      is_active: true,
      created_at: "2026-12-01T10:00:00Z",
      password_updated_at: "2026-12-01T10:00:00Z",
      last_login_at: "2026-12-06T09:00:00Z",
    },
    ...overrides,
  };
}

function AuthInspector() {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="auth-status">{auth.status}</span>
      <span data-testid="auth-mode">{auth.mode}</span>
      <span data-testid="auth-user">{auth.user?.email ?? "none"}</span>
      <span data-testid="auth-token">{auth.getAccessToken() ?? "none"}</span>
      <button type="button" onClick={() => auth.applyAuthBundle(makeAuthBundle({ access_token: "jwt-user-2", user: { ...makeAuthBundle().user, id: "user-2", email: "other@example.com" } }))}>
        Switch User
      </button>
      <button type="button" onClick={() => void auth.logout()}>
        Logout
      </button>
    </div>
  );
}

describe("AuthContext, token security, cache isolation, and route guards", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    localStorage.clear();
    sessionStorage.clear();
    document.cookie = "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("enters Public Demo Mode cleanly without calling refresh when CSRF cookie is absent", async () => {
    const refreshSpy = vi.spyOn(authApi, "refreshSession");

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthInspector />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-status")).toHaveTextContent("anonymous");
    });
    expect(screen.getByTestId("auth-mode")).toHaveTextContent("demo");
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it("restores authenticated session strictly in memory on boot when CSRF cookie exists and never writes browser storage", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf-boot-token; path=/";
    const refreshSpy = vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthInspector />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");
    });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("auth-mode")).toHaveTextContent("user");
    expect(screen.getByTestId("auth-user")).toHaveTextContent("controller@example.com");
    expect(screen.getByTestId("auth-token")).toHaveTextContent("jwt-memory-token-1");
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("uses single-flight refresh lock across concurrent 401 responses", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf-singleflight; path=/";
    const refreshSpy = vi
      .spyOn(authApi, "refreshSession")
      .mockResolvedValueOnce(makeAuthBundle({ access_token: "initial-jwt" }))
      .mockResolvedValueOnce(makeAuthBundle({ access_token: "rotated-jwt" }));

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthInspector />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");
    });

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const authHeader = (init?.headers as Headers).get("Authorization");
      if (authHeader === "Bearer rotated-jwt") {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ error: { code: "AUTH_TOKEN_EXPIRED", message: "Expired" } }),
        { status: 401 },
      );
    });

    let resA: unknown;
    let resB: unknown;
    await act(async () => {
      [resA, resB] = await Promise.all([
        apiGet<{ ok: boolean }>("/dashboard/summary"),
        apiGet<{ ok: boolean }>("/invoices"),
      ]);
    });

    expect(resA).toEqual({ ok: true });
    expect(resB).toEqual({ ok: true });
    // Boot refresh (1) + single-flight refresh for both concurrent 401s (1) = 2 total calls.
    expect(refreshSpy).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("clears user-scoped caches on user switch and logout while preserving demo caches", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf-logout; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());
    const logoutSpy = vi
      .spyOn(authApi, "logoutSession")
      .mockResolvedValueOnce({ ok: true, message: "Signed out" });

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthInspector />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");
    });

    workspaceCache.set("user:user-1:dashboard", { total: 4 });
    workspaceCache.set("demo:dashboard", { total: 8 });
    expect(workspaceCache.has("user:user-1:dashboard")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Switch User" }));
    expect(workspaceCache.has("user:user-1:dashboard")).toBe(false);
    expect(workspaceCache.has("demo:dashboard")).toBe(true);

    workspaceCache.set("user:user-2:invoices", ["a"]);
    fireEvent.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() => {
      expect(screen.getByTestId("auth-status")).toHaveTextContent("anonymous");
    });
    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(workspaceCache.has("user:user-2:invoices")).toBe(false);
    expect(workspaceCache.has("demo:dashboard")).toBe(true);
    expect(screen.getByTestId("auth-token")).toHaveTextContent("none");
  });

  it("opens SessionExpiredDialog cleanly when token reuse revocation happens during session", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf-reuse; path=/";
    vi.spyOn(authApi, "refreshSession")
      .mockResolvedValueOnce(makeAuthBundle())
      .mockRejectedValueOnce(
        new ApiClientError(401, "AUTH_REFRESH_REUSE_DETECTED", "Replay detected"),
      );

    render(
      <MemoryRouter>
        <AuthProvider>
          <AuthInspector />
          <SessionExpiredDialog />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("auth-status")).toHaveTextContent("authenticated");
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: "AUTH_TOKEN_EXPIRED", message: "Expired" } }), {
        status: 401,
      }),
    );

    await act(async () => {
      await expect(apiGet("/dashboard/summary")).rejects.toMatchObject({ status: 401 });
    });

    await waitFor(() => {
      expect(screen.getByText("Session Expired")).toBeInTheDocument();
    });
    expect(screen.getByText(/detecting reuse of a rotated token/i)).toBeInTheDocument();
  });

  it("enforces RequireAuth redirect and blocks external open redirects in GuestOnlyRoute", async () => {
    render(
      <MemoryRouter initialEntries={["/settings/profile"]}>
        <AuthProvider skipInitialRefresh>
          <Routes>
            <Route element={<RequireAuth />}>
              <Route path="/settings/profile" element={<div>Protected Profile</div>} />
            </Route>
            <Route path="/login" element={<div>Login Placeholder</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText("Login Placeholder")).toBeInTheDocument();

    document.cookie = "invoiceflow_csrf_token=csrf-guard; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());

    render(
      <MemoryRouter initialEntries={["/login?next=//evil.example"]}>
        <AuthProvider>
          <Routes>
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<div>Guest Login</div>} />
            </Route>
            <Route path="/" element={<div>Safe Home Root</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Safe Home Root")).toBeInTheDocument();
    });
  });
});
