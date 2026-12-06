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
  });

  it("renders WorkspaceShellLayout with DashboardPage in Public Demo Mode and API health on placeholder routes", async () => {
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

    render(<App skipInitialAuthRefresh />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Accounts Payable Overview" }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByText("Public Demo Sandbox")).toBeInTheDocument();
    await screen.findByText("$14,690.00");

    vi.spyOn(api, "checkHealth").mockResolvedValueOnce({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: true,
      timestamp: "2026-12-06T10:00:00Z",
    });
    renderRoutesAt(["/audit"]);
    await waitFor(() => {
      expect(screen.getByText(/API ok · DB ok/i)).toBeInTheDocument();
    });
  });

  it("renders AuthLayout cleanly for guest auth routes and preserves Demo exit link", () => {
    renderRoutesAt(["/login"]);

    expect(
      screen.getByText("Private AI invoice triage & deterministic verification."),
    ).toBeInTheDocument();
    expect(screen.getByText(/OWASP Argon2id password hashing/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign In" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Continue in Public Demo/i }).length).toBeGreaterThan(0);
  });

  it("redirects unauthenticated visits on /settings/profile cleanly to /login inside AuthLayout", () => {
    renderRoutesAt(["/settings/profile"]);

    expect(screen.getByRole("heading", { name: "Sign In" })).toBeInTheDocument();
  });

  it("renders 404 recovery view for unknown paths", () => {
    vi.spyOn(api, "checkHealth").mockResolvedValue({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: false,
      timestamp: "2026-12-06T10:00:00Z",
    });

    renderRoutesAt(["/unknown-route"]);

    expect(screen.getByText("Page not found (404)")).toBeInTheDocument();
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
