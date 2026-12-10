import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App, AppRoutes } from "./App";
import { ErrorBoundary } from "./components/feedback/ErrorBoundary";
import { ToastProvider } from "./components/ui/toast";
import { TooltipProvider } from "./components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import { DemoSandboxProvider } from "./contexts/DemoSandboxContext";
import * as api from "./lib/api";
import * as auditApi from "./services/auditApi";
import * as authApi from "./services/authApi";
import * as dashboardApi from "./services/dashboardApi";
import * as invoicesApi from "./services/invoicesApi";

function CrashChild(): never {
  throw new Error("Simulated component crash");
}

function renderRoutesAt(initialEntries: string[]) {
  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh>
          <DemoSandboxProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <AppRoutes />
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("App router foundation, AuthLayout, WorkspaceShellLayout, and ErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie =
      "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("renders WorkspaceShellLayout with DashboardPage in Public Demo Mode and AuditLogPage + placeholder health", async () => {
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValueOnce({
      mode: "demo",
      active_currency: "USD",
      available_currencies: ["USD", "EUR"],
      kpis: {
        total_invoices: 8,
        needs_review_count: 3,
        needs_review_amount: "3290.00",
        approved_count: 4,
        approved_spend_amount: "14690.00",
        rejected_count: 1,
        failed_count: 0,
        flagged_issues_count: 2,
        avg_ai_confidence: "0.942",
      },
      monthly_spend: [],
      status_breakdown: [],
      top_vendors: [],
      attention_invoices: [],
    });
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce({
      items: [],
      pagination: { page: 1, page_size: 5, total_items: 0, total_pages: 1 },
    });

    const firstRender = render(<App skipInitialAuthRefresh />);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Accounts Payable Overview" }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByText("Public Demo Sandbox")).toBeInTheDocument();
    await screen.findByText("$14,690.00");
    firstRender.unmount();

    vi.spyOn(auditApi, "listAuditEvents").mockResolvedValueOnce({
      items: [],
      pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 1 },
    });
    const auditRender = renderRoutesAt(["/audit"]);
    expect(
      await screen.findByText(
        /Append-Only Immutable Compliance & State Transition Log/i,
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    auditRender.unmount();

    // Authenticated /settings/profile renders real ProfileSettingsPage (A-05)
    document.cookie = "invoiceflow_csrf_token=app-test-csrf; path=/";
    const profilePayload = {
      id: "user-app-1",
      email: "app@example.com",
      full_name: "App Tester",
      is_active: true,
      created_at: "2026-12-01T00:00:00Z",
      password_updated_at: "2026-12-01T00:00:00Z",
      last_login_at: "2026-12-06T00:00:00Z",
    };
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce({
      access_token: "app-jwt",
      token_type: "bearer",
      mode: "user",
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      user: profilePayload,
    });
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(profilePayload);
    render(
      <TooltipProvider>
        <ToastProvider>
          <AuthProvider>
            <DemoSandboxProvider>
              <MemoryRouter initialEntries={["/settings/profile"]}>
                <AppRoutes />
              </MemoryRouter>
            </DemoSandboxProvider>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>,
    );
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Account Profile & Security" }),
      ).toBeInTheDocument();
    });
    expect(await screen.findByDisplayValue("app@example.com")).toBeInTheDocument();
  });

  it("renders AuthLayout cleanly for guest auth routes and preserves Demo exit link", async () => {
    renderRoutesAt(["/login"]);

    expect(
      screen.getByText("Private AI invoice triage & deterministic verification."),
    ).toBeInTheDocument();
    expect(screen.getByText(/OWASP Argon2id password hashing/i)).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Sign In" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Continue in Public Demo/i }).length).toBeGreaterThan(0);
  });

  it("redirects unauthenticated visits on /settings/profile cleanly to /login inside AuthLayout", async () => {
    renderRoutesAt(["/settings/profile"]);

    expect(await screen.findByRole("heading", { name: "Sign In" })).toBeInTheDocument();
  });

  it("renders 404 recovery view for unknown paths", async () => {
    vi.spyOn(api, "checkHealth").mockResolvedValue({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: false,
      timestamp: "2026-12-06T10:00:00Z",
    });

    renderRoutesAt(["/unknown-route"]);

    expect(await screen.findByText("Page not found (404)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Home/i })).toBeInTheDocument();
  });

  it("catches unexpected render failures inside ErrorBoundary", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <CrashChild />
      </ErrorBoundary>,
    );

    expect(
      screen.getByText("Application encountered an unexpected error"),
    ).toBeInTheDocument();
    expect(screen.getByText("UNHANDLED_UI_ERROR")).toBeInTheDocument();
    expect(screen.queryByText(/Simulated component crash/)).not.toBeInTheDocument();
  });
});
