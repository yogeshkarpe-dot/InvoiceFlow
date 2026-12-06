import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App, AppRoutes } from "./App";
import { ErrorBoundary } from "./components/feedback/ErrorBoundary";
import { ToastProvider } from "./components/ui/toast";
import { TooltipProvider } from "./components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import * as api from "./lib/api";

function CrashChild(): never {
  throw new Error("Simulated component crash");
}

describe("App router foundation and ErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders temporary S-01 Executive Dashboard placeholder in Public Demo Mode with health status", async () => {
    vi.spyOn(api, "checkHealth").mockResolvedValueOnce({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: true,
      timestamp: "2026-12-06T10:00:00Z",
    });

    render(<App skipInitialAuthRefresh />);

    expect(
      screen.getByRole("heading", { name: "Executive Dashboard" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Public Demo Mode · Synthetic")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/API ok · DB ok/i)).toBeInTheDocument();
    });
  });

  it("renders 404 recovery view for unknown paths", () => {
    vi.spyOn(api, "checkHealth").mockResolvedValue({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: false,
      timestamp: "2026-12-06T10:00:00Z",
    });

    render(
      <TooltipProvider>
        <ToastProvider>
          <AuthProvider skipInitialRefresh>
            <MemoryRouter initialEntries={["/unknown-route"]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>,
    );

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
