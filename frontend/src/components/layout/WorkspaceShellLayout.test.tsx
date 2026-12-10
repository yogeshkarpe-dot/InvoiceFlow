import * as React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { WorkspaceShellLayout } from "@/components/layout/WorkspaceShellLayout";
import { useShellHeader } from "@/components/layout/shell-context";
import { RequireAuth } from "@/components/routing/RouteGuards";
import { Button } from "@/components/ui/button";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import * as api from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import * as authApi from "@/services/authApi";
import * as demoApi from "@/services/demoApi";
import type { AuthTokenResponse } from "@/types/api";

function makeAuthBundle(): AuthTokenResponse {
  return {
    access_token: "jwt-shell-test",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id: "user-101",
      email: "elena@example.com",
      full_name: "Elena Rostova",
      is_active: true,
      created_at: "2026-12-01T10:00:00Z",
      password_updated_at: "2026-12-01T10:00:00Z",
      last_login_at: "2026-12-06T09:00:00Z",
    },
  };
}

function CustomHeaderPage() {
  const { setHeaderMeta } = useShellHeader();
  React.useEffect(() => {
    setHeaderMeta({
      title: "Custom Slot View",
      breadcrumbs: [{ label: "Invoices", to: "/invoices" }, { label: "Custom" }],
      actionSlot: <Button type="button">Injected Header CTA</Button>,
    });
  }, [setHeaderMeta]);

  return <div>Injected Slot Body</div>;
}

function renderShell(initialEntries: string[] = ["/"], skipInitialRefresh = true) {
  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh={skipInitialRefresh}>
          <DemoSandboxProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <Routes>
                <Route element={<WorkspaceShellLayout />}>
                  <Route path="/" element={<div>Dashboard Page Body</div>} />
                  <Route path="/invoices" element={<div>Invoices Page Body</div>} />
                  <Route path="/invoices/slot-test" element={<CustomHeaderPage />} />
                  <Route path="/invoices/:id" element={<div>Review Page Body</div>} />
                  <Route path="/audit" element={<div>Audit Log Page Body</div>} />
                  <Route element={<RequireAuth />}>
                    <Route path="/settings/profile" element={<div>Profile Settings Body</div>} />
                  </Route>
                </Route>
                <Route path="/login" element={<div>Auth Login Route</div>} />
              </Routes>
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("WorkspaceShellLayout, navigation, AccountUserMenu, and mobile drawer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();
    localStorage.clear();
    document.cookie = "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("renders Demo navigation, active link state, collapsible sidebar, Reset Demo, and Upload modal", async () => {
    sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify({ edited: true }));
    workspaceCache.set("demo:summary", { total: 8 });
    workspaceCache.set("user:other:invoices", ["isolated"]);

    renderShell(["/"]);

    const sidebar = screen.getByRole("complementary", { name: "Workspace navigation" });
    expect(sidebar).toHaveClass("w-[228px]");
    expect(within(sidebar).getByText("Demo Sandbox (Synthetic)")).toBeInTheDocument();
    expect(within(sidebar).queryByText("Profile & Security")).not.toBeInTheDocument();

    const dashboardLink = within(sidebar).getByRole("link", { name: "Dashboard" });
    expect(dashboardLink).toHaveAttribute("aria-current", "page");

    // Navigate to Invoices via sidebar
    fireEvent.click(within(sidebar).getByRole("link", { name: "Invoices" }));
    expect(screen.getByText("Invoices Page Body")).toBeInTheDocument();
    expect(
      within(screen.getByRole("banner")).getByText("Invoice History & Ledger Queue"),
    ).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Invoices" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    // Toggle sidebar collapse <-> expand
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(sidebar).toHaveClass("w-[68px]");
    const expandBtn = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expandBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(expandBtn);
    expect(sidebar).toHaveClass("w-[228px]");

    // Reset Demo clears only demo sessionStorage/cache without touching user:* namespace
    fireEvent.click(screen.getByRole("button", { name: "Reset Demo" }));
    expect(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY)).toBeNull();
    expect(workspaceCache.has("demo:summary")).toBe(false);
    expect(workspaceCache.has("user:other:invoices")).toBe(true);
    expect(screen.getByText("Demo sandbox reset")).toBeInTheDocument();

    // Open S-03 Upload & Sample Modal cleanly
    vi.spyOn(demoApi, "listDemoSamples").mockResolvedValueOnce({ items: [] });
    fireEvent.click(screen.getByRole("button", { name: "+ Upload / Try Sample" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "Process Invoice — AI Structured Extraction",
    );
    await waitFor(() => {
      expect(demoApi.listDemoSamples).toHaveBeenCalledTimes(1);
    });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
  });

  it("supports authenticated AccountUserMenu navigation and logout cleanup with protected route redirect", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf-auth-shell; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());
    const logoutSpy = vi
      .spyOn(authApi, "logoutSession")
      .mockResolvedValue({ ok: true, message: "Signed out" });

    renderShell(["/"], false);

    await waitFor(() => {
      expect(within(screen.getByRole("banner")).getByText("Private Workspace")).toBeInTheDocument();
    });

    workspaceCache.set("user:user-101:dashboard", { count: 3 });

    const sidebar = screen.getByRole("complementary", { name: "Workspace navigation" });
    expect(within(sidebar).getByText("elena@example.com")).toBeInTheDocument();
    expect(within(sidebar).getByRole("link", { name: "Profile & Security" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset Demo" })).not.toBeInTheDocument();

    // Open AccountUserMenu dropdown and go to Profile & Security
    const menuTrigger = screen.getByRole("button", { name: "Account menu for ER Elena Rostova" });
    fireEvent.keyDown(menuTrigger, { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: /Profile & Security/i }));

    expect(screen.getByText("Profile Settings Body")).toBeInTheDocument();
    expect(
      within(screen.getByRole("banner")).getByText("Account Profile & Security"),
    ).toBeInTheDocument();

    // Sign out from protected route -> clears user cache & redirects via RequireAuth to /login
    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu for ER Elena Rostova" }), {
      key: "Enter",
    });
    fireEvent.click(screen.getByRole("menuitem", { name: /Sign Out \(Return to Demo\)/i }));

    await waitFor(() => {
      expect(screen.getByText("Auth Login Route")).toBeInTheDocument();
    });
    expect(logoutSpy).toHaveBeenCalledWith(
      { revoke_all: false },
      expect.objectContaining({ token: "jwt-shell-test" }),
    );
    expect(workspaceCache.has("user:user-101:dashboard")).toBe(false);
  });

  it("supports Sign Out All Devices while staying cleanly in Demo Mode on public routes", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf-revoke-all; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());
    const logoutSpy = vi
      .spyOn(authApi, "logoutSession")
      .mockResolvedValue({ ok: true, message: "Signed out all" });

    renderShell(["/invoices"], false);

    await waitFor(() => {
      expect(within(screen.getByRole("banner")).getByText("Private Workspace")).toBeInTheDocument();
    });

    fireEvent.keyDown(screen.getByRole("button", { name: "Account menu for ER Elena Rostova" }), {
      key: "Enter",
    });
    fireEvent.click(screen.getByRole("menuitem", { name: /Sign Out All Devices/i }));

    await waitFor(() => {
      expect(within(screen.getByRole("banner")).getByText("Public Demo Sandbox")).toBeInTheDocument();
    });
    expect(logoutSpy).toHaveBeenCalledWith(
      { revoke_all: true },
      expect.objectContaining({ token: "jwt-shell-test" }),
    );
    expect(screen.getByText("Invoices Page Body")).toBeInTheDocument();
  });

  it("opens mobile drawer cleanly, navigates on link click, and dismisses via Escape", () => {
    renderShell(["/"]);

    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const drawer = screen.getByRole("dialog", { name: "Workspace Navigation Drawer" });
    expect(drawer).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("link", { name: "Audit Log" }));
    expect(screen.getByText("Audit Log Page Body")).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Workspace Navigation Drawer" })).not.toBeInTheDocument();

    // Open again and dismiss via Escape
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const reopened = screen.getByRole("dialog", { name: "Workspace Navigation Drawer" });
    fireEvent.keyDown(reopened, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Workspace Navigation Drawer" })).not.toBeInTheDocument();
  });

  it("allows route pages to inject custom header actions and resets automatically on navigation", () => {
    vi.spyOn(api, "checkHealth").mockResolvedValue({
      status: "ok",
      database: "ok",
      demo_seeded: true,
      gemini_configured: false,
      timestamp: "2026-12-06T10:30:00Z",
    });

    renderShell(["/invoices/slot-test"]);

    expect(within(screen.getByRole("banner")).getByText("Custom Slot View")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Injected Header CTA" })).toBeInTheDocument();

    const sidebar = screen.getByRole("complementary", { name: "Workspace navigation" });
    fireEvent.click(within(sidebar).getByRole("link", { name: "Dashboard" }));

    expect(screen.queryByRole("button", { name: "Injected Header CTA" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("banner")).getByText("Executive Dashboard")).toBeInTheDocument();
  });
});
