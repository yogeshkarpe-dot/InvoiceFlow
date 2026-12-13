import * as React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App, AppRoutes } from "@/App";
import { SessionExpiredDialog } from "@/components/auth/SessionExpiredDialog";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/auth-context";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import * as api from "@/lib/api";
import { ApiClientError, apiGet } from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import * as authApi from "@/services/authApi";
import * as dashboardApi from "@/services/dashboardApi";
import * as invoicesApi from "@/services/invoicesApi";
import type { AuthTokenResponse } from "@/types/api";

function makeAuthBundle(overrides: Partial<AuthTokenResponse> = {}): AuthTokenResponse {
  return {
    access_token: "eyJ-in-memory-jwt-user-1",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id: "user-1",
      email: "analyst@company.com",
      full_name: "Maya Patel",
      is_active: true,
      created_at: "2026-12-01T09:00:00Z",
      password_updated_at: "2026-12-01T09:00:00Z",
      last_login_at: "2026-12-06T08:00:00Z",
    },
    ...overrides,
  };
}

function RouterStateProbe() {
  const location = useLocation();
  const auth = useAuth();
  return (
    <div data-testid="probe">
      <span data-testid="probe-path">{`${location.pathname}${location.search}`}</span>
      <span data-testid="probe-status">{auth.status}</span>
      <span data-testid="probe-mode">{auth.mode}</span>
      <span data-testid="probe-user">{auth.user?.email ?? "none"}</span>
      <span data-testid="probe-token">{auth.getAccessToken() ?? "none"}</span>
      <button type="button" onClick={() => void auth.logout()}>
        Probe Logout
      </button>
      <button
        type="button"
        onClick={() =>
          auth.applyAuthBundle(
            makeAuthBundle({
              access_token: "eyJ-user-2-token",
              user: {
                ...makeAuthBundle().user,
                id: "user-2",
                email: "second@company.com",
                full_name: "Liam Chen",
              },
            }),
          )
        }
      >
        Probe Switch User
      </button>
    </div>
  );
}

function AuthenticatedBootSeed({ bundle }: { bundle: AuthTokenResponse }) {
  const { applyAuthBundle, status } = useAuth();
  const seededRef = React.useRef(false);

  React.useLayoutEffect(() => {
    if (!seededRef.current && status !== "authenticated") {
      seededRef.current = true;
      applyAuthBundle(bundle);
    }
  }, [applyAuthBundle, bundle, status]);

  return null;
}

interface RenderAuthAppOptions {
  initialEntries: string[];
  initialAuthBundle?: AuthTokenResponse | null;
}

function renderAuthApp({ initialEntries, initialAuthBundle = null }: RenderAuthAppOptions) {
  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh>
          <DemoSandboxProvider>
            {initialAuthBundle ? <AuthenticatedBootSeed bundle={initialAuthBundle} /> : null}
            <MemoryRouter initialEntries={initialEntries}>
              <RouterStateProbe />
              <AppRoutes />
              <SessionExpiredDialog />
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("Step 7.3 — Authentication Pages, Validation, Security & Session Flows", () => {
  it("does not promise a recovery email when delivery is unavailable", async () => {
    vi.mocked(api.checkHealth).mockResolvedValue({ status: "ok", database: "ok", demo_seeded: true, gemini_configured: false, live_extraction_enabled: false, password_recovery_available: false, timestamp: new Date().toISOString() });
    const request = vi.spyOn(authApi, "forgotPassword");
    renderAuthApp({ initialEntries: ["/forgot-password"] });
    expect(await screen.findByText(/Password recovery is unavailable on this demo/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Email/)).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    vi.spyOn(api, "checkHealth").mockResolvedValue({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: true,
      live_extraction_enabled: true,
      password_recovery_available: true,
      timestamp: "2026-12-06T10:00:00Z",
    });
    vi.spyOn(dashboardApi, "getDashboardSummary").mockImplementation(async (mode) => ({
      mode,
      active_currency: "USD",
      available_currencies: ["USD"],
      kpis: {
        total_invoices: 0,
        needs_review_count: 0,
        needs_review_amount: "0.00",
        approved_count: 0,
        approved_spend_amount: "0.00",
        rejected_count: 0,
        failed_count: 0,
        flagged_issues_count: 0,
        avg_ai_confidence: null,
      },
      monthly_spend: [],
      status_breakdown: [],
      top_vendors: [],
      attention_invoices: [],
    }));
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue({
      items: [],
      pagination: { page: 1, page_size: 5, total_items: 0, total_pages: 1 },
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    localStorage.clear();
    sessionStorage.clear();
    document.cookie = "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    window.history.replaceState(null, "", "/");
  });

  it("1. signs in cleanly, keeps JWT strictly in memory, clears stale cache, and redirects to workspace", async () => {
    workspaceCache.set("user:stale", [{ id: "old" }]);
    const loginSpy = vi.spyOn(authApi, "loginAccount").mockResolvedValueOnce(makeAuthBundle());

    renderAuthApp({ initialEntries: ["/login"] });

    fireEvent.change(await screen.findByLabelText("Work Email"), {
      target: { value: "  Analyst@Company.com " },
    });
    const passwordInput = screen.getByLabelText("Password");
    expect(passwordInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");
    fireEvent.change(passwordInput, { target: { value: "ValidPass99" } });

    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId("probe-status")).toHaveTextContent("authenticated");
    });
    await screen.findByText("Total Invoices");

    expect(loginSpy).toHaveBeenCalledWith({
      email: "analyst@company.com",
      password: "ValidPass99",
    });
    expect(screen.getByTestId("probe-path")).toHaveTextContent("/");
    expect(screen.getByTestId("probe-token")).toHaveTextContent("eyJ-in-memory-jwt-user-1");
    expect(workspaceCache.get("user:stale")).toBeUndefined();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("2. rejects invalid email addresses client-side before invoking authentication APIs", async () => {
    const loginSpy = vi.spyOn(authApi, "loginAccount");
    renderAuthApp({ initialEntries: ["/login"] });

    fireEvent.change(await screen.findByLabelText("Work Email"), { target: { value: "not-an-email" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPass99" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    expect(screen.getByText(/Enter a valid work email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Work Email")).toHaveAttribute("aria-invalid", "true");
    expect(loginSpy).not.toHaveBeenCalled();
  });

  it("3. surfaces 401 INVALID_CREDENTIALS alert safely without revealing account existence", async () => {
    vi.spyOn(authApi, "loginAccount").mockRejectedValueOnce(
      new ApiClientError(401, "INVALID_CREDENTIALS", "Invalid email or password."),
    );

    renderAuthApp({ initialEntries: ["/login"] });

    fireEvent.change(await screen.findByLabelText("Work Email"), {
      target: { value: "unknown@company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "WrongPass1" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByText("Invalid email or password.")).toBeInTheDocument();
    });
    expect(screen.getByTestId("probe-status")).toHaveTextContent("anonymous");
  });

  it("4. registers a new user, normalizes inputs cleanly, satisfies password pills, and enters workspace", async () => {
    const registerSpy = vi.spyOn(authApi, "registerAccount").mockResolvedValueOnce(
      makeAuthBundle({
        access_token: "eyJ-registered-user",
        user: {
          ...makeAuthBundle().user,
          id: "user-new",
          full_name: "Maya Patel",
          email: "maya.patel@company.com",
        },
      }),
    );

    renderAuthApp({ initialEntries: ["/register"] });

    fireEvent.change(await screen.findByLabelText("Full Name"), {
      target: { value: "  Maya   Patel  " },
    });
    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "Maya.Patel@Company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "SecurePass2026" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "SecurePass2026" },
    });

    expect(screen.getByText("8+ characters")).toBeInTheDocument();
    expect(screen.getByText("Letter + digit")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Create account/i }));

    await waitFor(() => {
      expect(screen.getByTestId("probe-status")).toHaveTextContent("authenticated");
    });
    await screen.findByText("Total Invoices");

    expect(registerSpy).toHaveBeenCalledWith({
      full_name: "Maya Patel",
      email: "maya.patel@company.com",
      password: "SecurePass2026",
    });
    expect(screen.getByTestId("probe-path")).toHaveTextContent("/");
  });

  it("5. validates password confirmation mismatch on Create Account without calling the API", async () => {
    const registerSpy = vi.spyOn(authApi, "registerAccount");
    renderAuthApp({ initialEntries: ["/register"] });

    fireEvent.change(await screen.findByLabelText("Full Name"), { target: { value: "Maya Patel" } });
    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "maya@company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "SecurePass2026" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "MismatchPass2026" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create account/i }));

    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it("6. displays duplicate-email recovery links when registration returns 409 EMAIL_ALREADY_REGISTERED", async () => {
    vi.spyOn(authApi, "registerAccount").mockRejectedValueOnce(
      new ApiClientError(
        409,
        "EMAIL_ALREADY_REGISTERED",
        "Unable to create this account.",
      ),
    );

    renderAuthApp({ initialEntries: ["/register"] });

    fireEvent.change(await screen.findByLabelText("Full Name"), { target: { value: "Maya Patel" } });
    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "maya@company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "SecurePass2026" } });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "SecurePass2026" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Create account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Unable to create this account/i)).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /Sign in instead/i })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(screen.getByRole("link", { name: /Reset password/i })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });

  it("7. shows uniform anti-enumeration inbox confirmation after forgot-password submission", async () => {
    const forgotSpy = vi.spyOn(authApi, "forgotPassword").mockResolvedValueOnce({
      ok: true,
      message: "If an active account matches that email, reset instructions were issued.",
    });

    renderAuthApp({ initialEntries: ["/forgot-password"] });

    fireEvent.change(await screen.findByLabelText("Work Email"), {
      target: { value: "AnyUser@Company.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Reset Instructions/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    });

    expect(forgotSpy).toHaveBeenCalledWith({ email: "anyuser@company.com" });
    expect(
      screen.getByText(/never confirms whether an email address is registered/i),
    ).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it("8. captures reset token in memory, scrubs ?token= from URL immediately, and resets password", async () => {
    const secretToken = "reset_secret_token_abcdef123456";
    window.history.replaceState(null, "", `/reset-password?token=${secretToken}`);

    const resetSpy = vi.spyOn(authApi, "resetPassword").mockResolvedValueOnce({
      ok: true,
      message: "Your password has been updated and prior sessions revoked.",
    });

    render(<App skipInitialAuthRefresh />);

    await waitFor(() => {
      expect(window.location.pathname).toBe("/reset-password");
      expect(window.location.search).toBe("");
    });

    expect(screen.getByText(/Reset link verified. Choose a new password./i)).toBeInTheDocument();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);

    fireEvent.change(screen.getByLabelText("New Password"), {
      target: { value: "RotatedPass99" },
    });
    fireEvent.change(screen.getByLabelText("Confirm New Password"), {
      target: { value: "RotatedPass99" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Update Password & Revoke Prior Sessions/i }),
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Password updated" })).toBeInTheDocument();
    });

    expect(resetSpy).toHaveBeenCalledWith({
      token: secretToken,
      new_password: "RotatedPass99",
    });
    expect(screen.getByRole("link", { name: /Continue to Sign In/i })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("9. handles missing tokens and 400 INVALID_OR_EXPIRED_RESET_TOKEN cleanly with forgot-password recovery", async () => {
    renderAuthApp({ initialEntries: ["/reset-password"] });
    expect(screen.getByRole("heading", { name: "Reset link expired or invalid" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Request New Reset Link/i })).toHaveAttribute(
      "href",
      "/forgot-password",
    );

    vi.spyOn(authApi, "resetPassword").mockRejectedValueOnce(
      new ApiClientError(
        400,
        "INVALID_OR_EXPIRED_RESET_TOKEN",
        "Invalid or expired reset token.",
      ),
    );

    renderAuthApp({
      initialEntries: ["/reset-password?token=expired_token_value_123456"],
    });

    fireEvent.change(screen.getByLabelText("New Password"), {
      target: { value: "RotatedPass99" },
    });
    fireEvent.change(screen.getByLabelText("Confirm New Password"), {
      target: { value: "RotatedPass99" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Update Password & Revoke Prior Sessions/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Reset link expired or invalid" }),
      ).toBeInTheDocument();
    });
    expect(
      await screen.findByText(/This password reset link is invalid, expired, or has already been used/i),
    ).toBeInTheDocument();
  });

  it("10. clears memory/caches and opens SessionExpiredDialog preserving ?next on refresh failure", async () => {
    workspaceCache.set("user:invoices", [{ id: "inv-private-1" }]);
    workspaceCache.set("demo:sample", [{ id: "demo-1" }]);

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: "INVALID_TOKEN", message: "Expired", details: null },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.spyOn(authApi, "refreshSession").mockRejectedValueOnce(
      new ApiClientError(401, "INVALID_REFRESH_TOKEN", "Refresh expired."),
    );

    renderAuthApp({
      initialEntries: ["/invoices?status=needs_review"],
      initialAuthBundle: makeAuthBundle(),
    });

    await act(async () => {
      await expect(apiGet("/api/v1/invoices")).rejects.toMatchObject({ status: 401 });
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      expect(screen.getByText("Session Expired")).toBeInTheDocument();
    });

    expect(screen.getByTestId("probe-status")).toHaveTextContent("anonymous");
    expect(screen.getByTestId("probe-token")).toHaveTextContent("none");
    expect(workspaceCache.get("user:invoices")).toBeUndefined();
    expect(workspaceCache.get("demo:sample")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Sign In Again" }));

    await waitFor(() => {
      expect(screen.getByTestId("probe-path")).toHaveTextContent(
        "/login?next=%2Finvoices%3Fstatus%3Dneeds_review",
      );
    });
  });

  it("11. redirects unauthenticated protected route visits to /login?next=... and returns after sign-in", async () => {
    const bundle = makeAuthBundle();
    vi.spyOn(authApi, "loginAccount").mockResolvedValueOnce(bundle);
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(bundle.user);

    renderAuthApp({ initialEntries: ["/settings/profile"] });

    expect(await screen.findByRole("heading", { level: 1, name: "Sign In" })).toBeInTheDocument();
    expect(screen.getByTestId("probe-path")).toHaveTextContent(
      "/login?next=%2Fsettings%2Fprofile",
    );

    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "analyst@company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPass99" } });
    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId("probe-path")).toHaveTextContent("/settings/profile");
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Account settings" }),
    ).toBeInTheDocument();
    expect(await screen.findByDisplayValue("analyst@company.com")).toBeInTheDocument();
  });

  it("12. redirects already authenticated users away from guest-only auth routes", async () => {
    const guestPaths = ["/login", "/register", "/forgot-password", "/reset-password"];

    for (const path of guestPaths) {
      const { unmount } = renderAuthApp({
        initialEntries: [path],
        initialAuthBundle: makeAuthBundle(),
      });
      await waitFor(() => {
        expect(screen.getByTestId("probe-path")).toHaveTextContent("/");
      });
      expect(
        await screen.findByRole("heading", { level: 1, name: "Invoice overview" }),
      ).toBeInTheDocument();
      await screen.findByText("Total Invoices");
      unmount();
    }
  });

  it("13. keeps Demo mode accessible and isolated when declining authentication", async () => {
    renderAuthApp({ initialEntries: ["/login"] });

    expect(screen.getByTestId("probe-mode")).toHaveTextContent("demo");
    const demoLinks = screen.getAllByRole("link", { name: /Try demo/i });
    fireEvent.click(demoLinks[0]);

    await waitFor(() => {
      expect(screen.getByTestId("probe-path")).toHaveTextContent("/");
    });
    expect(screen.getByTestId("probe-mode")).toHaveTextContent("demo");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Invoice overview" }),
    ).toBeInTheDocument();
    await screen.findByText("Total Invoices");
  });

  it("14. prevents duplicate form submissions while an authentication request is pending", async () => {
    let resolveLogin!: (bundle: AuthTokenResponse) => void;
    const pendingPromise = new Promise<AuthTokenResponse>((resolve) => {
      resolveLogin = resolve;
    });
    const loginSpy = vi.spyOn(authApi, "loginAccount").mockReturnValueOnce(pendingPromise);

    renderAuthApp({ initialEntries: ["/login"] });

    fireEvent.change(await screen.findByLabelText("Work Email"), {
      target: { value: "analyst@company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPass99" } });

    const submitButton = screen.getByRole("button", { name: /Sign in/i });
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);

    expect(loginSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Signing in.../i })).toBeDisabled();

    await act(async () => {
      resolveLogin(makeAuthBundle());
      await pendingPromise;
    });

    await waitFor(() => {
      expect(screen.getByTestId("probe-status")).toHaveTextContent("authenticated");
    });
    await screen.findByText("Total Invoices");
  });

  it("15. handles network failures, server timeouts, and 429 rate-limit responses gracefully", async () => {
    const loginSpy = vi
      .spyOn(authApi, "loginAccount")
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockRejectedValueOnce(
        new ApiClientError(
          429,
          "RATE_LIMITED",
          "Too many sign-in attempts. Wait 60 seconds.",
        ),
      );

    renderAuthApp({ initialEntries: ["/login"] });

    fireEvent.change(await screen.findByLabelText("Work Email"), {
      target: { value: "analyst@company.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPass99" } });

    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));
    await waitFor(() => {
      expect(screen.getByText(/Network error reaching the authentication service/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));
    await waitFor(() => {
      expect(screen.getByText("Too many requests right now. Wait a moment before trying again.")).toBeInTheDocument();
    });

    expect(loginSpy).toHaveBeenCalledTimes(2);
  });

  it("16. blocks unsafe external or protocol-relative ?next open redirects after authentication", async () => {
    const unsafeNextTargets = [
      "/login?next=https://evil.example/phish",
      "/login?next=//evil.example",
      "/login?next=/\\evil.example",
      "/login?next=/login",
    ];

    for (const entry of unsafeNextTargets) {
      vi.spyOn(authApi, "loginAccount").mockResolvedValueOnce(makeAuthBundle());
      const { unmount } = renderAuthApp({ initialEntries: [entry] });

      fireEvent.change(await screen.findByLabelText("Work Email"), {
        target: { value: "analyst@company.com" },
      });
      fireEvent.change(screen.getByLabelText("Password"), { target: { value: "ValidPass99" } });
      fireEvent.click(screen.getByRole("button", { name: /Sign in/i }));

      await waitFor(() => {
        expect(screen.getByTestId("probe-status")).toHaveTextContent("authenticated");
      });
      await screen.findByText("Total Invoices");
      expect(screen.getByTestId("probe-path")).toHaveTextContent("/");
      unmount();
    }
  });

  it("17. clears private user caches on logout and when switching authenticated accounts", async () => {
    vi.spyOn(authApi, "logoutSession").mockResolvedValue({ ok: true, message: "Signed out." });

    renderAuthApp({
      initialEntries: ["/"],
      initialAuthBundle: makeAuthBundle(),
    });

    workspaceCache.set("user:dashboard", { total: 42 });
    workspaceCache.set("demo:metrics", { count: 6 });

    fireEvent.click(screen.getByRole("button", { name: "Probe Switch User" }));
    expect(screen.getByTestId("probe-user")).toHaveTextContent("second@company.com");
    expect(workspaceCache.get("user:dashboard")).toBeUndefined();
    expect(workspaceCache.get("demo:metrics")).toEqual({ count: 6 });

    workspaceCache.set("user:audit", [{ event: "viewed" }]);
    fireEvent.click(screen.getByRole("button", { name: "Probe Logout" }));

    await waitFor(() => {
      expect(screen.getByTestId("probe-status")).toHaveTextContent("anonymous");
    });
    expect(workspaceCache.get("user:audit")).toBeUndefined();
    expect(workspaceCache.get("demo:metrics")).toEqual({ count: 6 });
  });
});
