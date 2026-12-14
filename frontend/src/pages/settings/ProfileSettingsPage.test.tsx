import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceShellLayout } from "@/components/layout/WorkspaceShellLayout";
import { RequireAuth } from "@/components/routing/RouteGuards";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/auth-context";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { ApiClientError, apiGet } from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import { LoginPage } from "@/pages/auth/LoginPage";
import { ProfileSettingsPage } from "@/pages/settings/ProfileSettingsPage";
import * as authApi from "@/services/authApi";
import type { AuthTokenResponse, UserProfileResponse } from "@/types/api";

function makeProfile(overrides: Partial<UserProfileResponse> = {}): UserProfileResponse {
  return {
    id: "user-settings-1",
    email: "maya.patel@company.com",
    full_name: "Maya Patel",
    is_active: true,
    created_at: "2026-11-10T09:00:00Z",
    password_updated_at: "2026-11-15T14:30:00Z",
    last_login_at: "2026-12-06T08:15:00Z",
    ...overrides,
  };
}

function makeAuthBundle(overrides: Partial<AuthTokenResponse> = {}): AuthTokenResponse {
  return {
    access_token: "jwt-initial-token",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: makeProfile(),
    ...overrides,
  };
}

function SettingsProbe() {
  const location = useLocation();
  const { mode, status, user, getAccessToken, applyAuthBundle } = useAuth();
  return (
    <div data-testid="settings-probe">
      <span data-testid="probe-path">{`${location.pathname}${location.search}`}</span>
      <span data-testid="probe-mode">{mode}</span>
      <span data-testid="probe-status">{status}</span>
      <span data-testid="probe-user">{user?.full_name ?? "none"}</span>
      <span data-testid="probe-token">{getAccessToken() ?? "none"}</span>
      <button
        type="button"
        onClick={() =>
          applyAuthBundle(
            makeAuthBundle({
              access_token: "jwt-user-b",
              user: makeProfile({
                id: "user-settings-2",
                email: "liam.chen@company.com",
                full_name: "Liam Chen",
              }),
            }),
          )
        }
      >
        Switch To User B
      </button>
    </div>
  );
}

function renderSettingsShell(options?: {
  bundle?: AuthTokenResponse | null;
  initialEntries?: string[];
}) {
  const bundle = options && "bundle" in options ? (options.bundle ?? null) : makeAuthBundle();
  const initialEntries = options?.initialEntries ?? ["/settings/profile"];

  if (bundle) {
    document.cookie = "invoiceflow_csrf_token=csrf-settings-test; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(bundle);
  }

  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh={!bundle}>
          <DemoSandboxProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <Routes>
                <Route element={<WorkspaceShellLayout />}>
                  <Route path="/" element={<div>Dashboard Body</div>} />
                  <Route element={<RequireAuth />}>
                    <Route path="/settings/profile" element={<ProfileSettingsPage />} />
                  </Route>
                </Route>
                <Route path="/login" element={<LoginPage />} />
              </Routes>
              <SettingsProbe />
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("Step 7.10 — Account settings Settings (A-05 / R-06)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    workspaceCache.clearAll();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    workspaceCache.clearAll();
    document.cookie =
      "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("1 & 2. fetches canonical GET /auth/profile, populates read-only email & timestamps, and retries cleanly on error", async () => {
    const profileSpy = vi
      .spyOn(authApi, "getProfile")
      .mockRejectedValueOnce(new ApiClientError(503, "SERVICE_UNAVAILABLE", "This service is temporarily unavailable. Try again shortly."))
      .mockResolvedValueOnce(makeProfile({ full_name: "Maya Canonical" }));

    renderSettingsShell();

    expect(await screen.findByText("Unable to load account profile")).toBeInTheDocument();
    expect(screen.getByText("This service is temporarily unavailable. Try again shortly.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));

    expect(await screen.findByDisplayValue("Maya Canonical")).toBeInTheDocument();
    const emailInput = screen.getByLabelText("Email address") as HTMLInputElement;
    expect(emailInput.value).toBe("maya.patel@company.com");
    expect(emailInput).toBeDisabled();
    expect(emailInput).toHaveAttribute("readonly");
    expect(screen.getByText(/Created:/i)).toBeInTheDocument();
    expect(screen.getByText(/Last Sign-In:/i)).toBeInTheDocument();
    expect(screen.getByText(/Password Updated:/i)).toBeInTheDocument();
    expect(screen.queryByText(/Access Token Expires:/i)).not.toBeInTheDocument();
    expect(profileSpy).toHaveBeenCalledTimes(2);
  });

  it("3 & 4. validates full_name boundaries, enables save only on dirty changes, saves profile cleanly across AuthContext/header/sidebar, and isolates cache invalidation", async () => {
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(makeProfile());
    const updateSpy = vi.spyOn(authApi, "updateProfile").mockResolvedValueOnce(
      makeProfile({ full_name: "Maya R. Patel" }),
    );
    workspaceCache.set("user:user-settings-1:audit:default", { stale: true });
    workspaceCache.set("demo:audit:default", { keepDemo: true });

    renderSettingsShell();

    const nameInput = (await screen.findByLabelText("Full Name")) as HTMLInputElement;
    const saveButton = screen.getByRole("button", { name: /Save Profile Changes/i });
    expect(saveButton).toBeDisabled();

    // Too short -> inline validation blocks request
    fireEvent.change(nameInput, { target: { value: "M" } });
    fireEvent.click(saveButton);
    expect(
      await screen.findByText(/Full name must be at least 2 characters/i),
    ).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    // Valid edit enables Discard & submits trimmed name cleanly
    fireEvent.change(nameInput, { target: { value: "  Maya R. Patel  " } });
    expect(screen.getByRole("button", { name: "Discard" })).toBeInTheDocument();
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({ full_name: "Maya R. Patel" });
    });

    await screen.findByText("Display name updated.");
    expect(nameInput.value).toBe("Maya R. Patel");
    expect(saveButton).toBeDisabled();
    expect(screen.getByTestId("probe-user")).toHaveTextContent("Maya R. Patel");

    const banner = screen.getByRole("banner");
    expect(within(banner).getByText("Maya R. Patel")).toBeInTheDocument();
    expect(within(banner).getByText("MP")).toBeInTheDocument();

    const sidebar = screen.getByRole("complementary", { name: "Workspace navigation" });
    expect(within(sidebar).getByText("Maya R. Patel")).toBeInTheDocument();

    expect(workspaceCache.has("user:user-settings-1:audit:default")).toBe(false);
    expect(workspaceCache.has("demo:audit:default")).toBe(true);
  });

  it("5. keeps dirty unsaved name intact on PATCH /auth/profile failure and surfaces server error", async () => {
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(makeProfile());
    vi.spyOn(authApi, "updateProfile").mockRejectedValueOnce(
      new ApiClientError(500, "INTERNAL_SERVER_ERROR", "We could not complete this action. Check the invoice before trying again."),
    );

    renderSettingsShell();

    const nameInput = (await screen.findByLabelText("Full Name")) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Edited Draft Name" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Profile Changes/i }));

    expect(await screen.findByText("Profile update failed")).toBeInTheDocument();
    expect(screen.getByText("We could not complete this action. Please try again shortly.")).toBeInTheDocument();
    expect(nameInput.value).toBe("Edited Draft Name");
    expect(screen.getByTestId("probe-user")).toHaveTextContent("Maya Patel");
  });

  it("6 & 7. validates password change client rules and maps 401 INVALID_CREDENTIALS / 422 PASSWORD_SAME_AS_CURRENT", async () => {
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(makeProfile());
    const changeSpy = vi
      .spyOn(authApi, "changePassword")
      .mockRejectedValueOnce(
        new ApiClientError(401, "INVALID_CREDENTIALS", "Invalid credentials"),
      )
      .mockRejectedValueOnce(
        new ApiClientError(
          422,
          "PASSWORD_SAME_AS_CURRENT",
          "New password must differ from current password",
        ),
      );

    renderSettingsShell();

    const currentInput = (await screen.findByLabelText("Current Password")) as HTMLInputElement;
    const newInput = screen.getByLabelText("New Password") as HTMLInputElement;
    const confirmInput = screen.getByLabelText("Confirm New Password") as HTMLInputElement;
    const submitBtn = screen.getByRole("button", { name: /Change password/i });

    // 1) Client-side validation catches weak + mismatched password without network request
    fireEvent.change(currentInput, { target: { value: "OldPass123" } });
    fireEvent.change(newInput, { target: { value: "weakonlyletters" } });
    fireEvent.change(confirmInput, { target: { value: "different123" } });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/Password must include at least one letter and one number/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Passwords do not match/i)).toBeInTheDocument();
    expect(changeSpy).not.toHaveBeenCalled();

    // 2) Client-side check catches new === current cleanly
    fireEvent.change(newInput, { target: { value: "OldPass123" } });
    fireEvent.change(confirmInput, { target: { value: "OldPass123" } });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText("New password must differ from current password."),
    ).toBeInTheDocument();
    expect(changeSpy).not.toHaveBeenCalled();

    // 3) Backend 401 INVALID_CREDENTIALS maps cleanly to current password field + alert
    fireEvent.change(newInput, { target: { value: "BrandNewPass99" } });
    fireEvent.change(confirmInput, { target: { value: "BrandNewPass99" } });
    fireEvent.click(submitBtn);

    expect(await screen.findByText("Current password is incorrect.")).toBeInTheDocument();
    expect(screen.getByText("Current password verification failed.")).toBeInTheDocument();

    // 4) Backend 422 PASSWORD_SAME_AS_CURRENT maps cleanly
    fireEvent.click(submitBtn);
    expect(await screen.findByText("Password update failed")).toBeInTheDocument();
    expect(
      screen.getAllByText("New password must differ from current password.").length,
    ).toBeGreaterThanOrEqual(1);
    expect(changeSpy).toHaveBeenCalledTimes(2);
  });

  it("8. updates password, zeroes password inputs immediately, applies rotated access token in memory, and refreshes audit cache", async () => {
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(makeProfile());
    workspaceCache.set("user:user-settings-1:audit:default", { stale: true });

    let resolveChange!: (bundle: AuthTokenResponse) => void;
    const changeSpy = vi.spyOn(authApi, "changePassword").mockReturnValueOnce(
      new Promise<AuthTokenResponse>((resolve) => {
        resolveChange = resolve;
      }),
    );

    renderSettingsShell();

    const currentInput = (await screen.findByLabelText("Current Password")) as HTMLInputElement;
    const newInput = screen.getByLabelText("New Password") as HTMLInputElement;
    const confirmInput = screen.getByLabelText("Confirm New Password") as HTMLInputElement;
    const submitBtn = screen.getByRole("button", { name: /Change password/i });

    fireEvent.change(currentInput, { target: { value: "OldPass123" } });
    fireEvent.change(newInput, { target: { value: "RotatedPass2026" } });
    fireEvent.change(confirmInput, { target: { value: "RotatedPass2026" } });

    // Submit once and verify concurrent second submit is ignored while pending
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);
    expect(changeSpy).toHaveBeenCalledTimes(1);
    expect(submitBtn).toBeDisabled();

    const rotatedBundle = makeAuthBundle({
      access_token: "jwt-rotated-fresh-token",
      user: makeProfile({
        password_updated_at: "2026-12-07T06:00:00Z",
      }),
    });
    resolveChange(rotatedBundle);

    expect((await screen.findAllByText(/Password changed/i)).length).toBeGreaterThan(0);
    expect(currentInput.value).toBe("");
    expect(newInput.value).toBe("");
    expect(confirmInput.value).toBe("");
    expect(screen.getByTestId("probe-token")).toHaveTextContent("jwt-rotated-fresh-token");
    expect(workspaceCache.has("user:user-settings-1:audit:default")).toBe(false);

    // Subsequent authenticated API call sends rotated Bearer JWT cleanly
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    await apiGet("/dashboard/summary");
    const [, init] = fetchSpy.mock.calls[0];
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-rotated-fresh-token");
  });

  it("9. signs out all devices with revoke_all=true, clears JWT & user caches, and navigates cleanly to /login", async () => {
    vi.spyOn(authApi, "getProfile").mockResolvedValueOnce(makeProfile());
    const logoutSpy = vi
      .spyOn(authApi, "logoutSession")
      .mockResolvedValueOnce({ ok: true, message: "Signed out all devices" });
    workspaceCache.set("user:user-settings-1:invoices:p1", { private: true });
    workspaceCache.set("demo:invoices:p1", { demo: true });

    renderSettingsShell();

    const revokeBtn = await screen.findByRole("button", { name: /Sign Out All Devices/i });
    fireEvent.click(revokeBtn);

    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledWith(
        { revoke_all: true },
        { skipAuth: true, token: "jwt-initial-token" },
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("probe-path")).toHaveTextContent("/login");
    });
    expect(screen.getByTestId("probe-mode")).toHaveTextContent("demo");
    expect(screen.getByTestId("probe-token")).toHaveTextContent("none");
    expect(workspaceCache.has("user:user-settings-1:invoices:p1")).toBe(false);
    expect(workspaceCache.has("demo:invoices:p1")).toBe(true);
  });

  it("10. blocks unauthenticated visitors cleanly by redirecting to /login?next=... without calling getProfile", async () => {
    const profileSpy = vi.spyOn(authApi, "getProfile");

    renderSettingsShell({ bundle: null, initialEntries: ["/settings/profile"] });

    expect(await screen.findByRole("heading", { level: 1, name: "Sign In" })).toBeInTheDocument();
    expect(screen.getByTestId("probe-path")).toHaveTextContent(
      "/login?next=%2Fsettings%2Fprofile",
    );
    expect(profileSpy).not.toHaveBeenCalled();
  });

  it("21. prevents stale profile state leak when switching authenticated account User A -> User B", async () => {
    const profileSpy = vi
      .spyOn(authApi, "getProfile")
      .mockResolvedValueOnce(makeProfile({ full_name: "Maya Patel" }))
      .mockResolvedValueOnce(
        makeProfile({
          id: "user-settings-2",
          email: "liam.chen@company.com",
          full_name: "Liam Chen",
        }),
      );

    renderSettingsShell();
    expect(await screen.findByDisplayValue("Maya Patel")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Switch To User B" }));

    expect(await screen.findByDisplayValue("Liam Chen")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Maya Patel")).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("liam.chen@company.com")).toBeInTheDocument();
    expect(profileSpy).toHaveBeenCalledTimes(2);
  });
});
