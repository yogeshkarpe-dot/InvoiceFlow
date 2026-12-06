import * as React from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { SessionExpiredDialog } from "@/components/auth/SessionExpiredDialog";
import { ErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { GuestOnlyRoute, RequireAuth } from "@/components/routing/RouteGuards";
import { Spinner } from "@/components/ui/spinner";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { RoutePlaceholderPage } from "@/pages/RoutePlaceholderPage";

const DevComponentShowcasePage = import.meta.env.DEV
  ? React.lazy(() =>
      import("@/pages/dev/ComponentShowcasePage").then((mod) => ({
        default: mod.ComponentShowcasePage,
      })),
    )
  : null;

export interface AppRouterProps {
  skipInitialAuthRefresh?: boolean;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Adaptive Public Demo / Private Workspace Routes (implemented in Steps 7.3–7.4) */}
      <Route
        path="/"
        element={
          <RoutePlaceholderPage
            screenId="S-01"
            title="Executive Dashboard"
            description="Single-currency financial KPI summary, spend analytics, and priority review queue (scoped to Public Demo or Authenticated Workspace)."
            plannedStep="Step 7.3"
            accessScope="Public / Demo + Authenticated"
          />
        }
      />
      <Route
        path="/invoices"
        element={
          <RoutePlaceholderPage
            screenId="S-02"
            title="Invoice History & Management"
            description="Searchable, filterable invoice ledger queue, CWE-1236 safe CSV export, and document upload entry."
            plannedStep="Step 7.3"
            accessScope="Public / Demo + Authenticated"
          />
        }
      />
      <Route
        path="/invoices/:id"
        element={
          <RoutePlaceholderPage
            screenId="S-04"
            title="Split-Screen Invoice Review Workbench"
            description="Side-by-side document preview, Decimal line-item editor, deterministic validation verification, and duplicate/approval workflow."
            plannedStep="Step 7.4"
            accessScope="Public / Demo + Authenticated"
          />
        }
      />
      <Route
        path="/audit"
        element={
          <RoutePlaceholderPage
            screenId="S-05"
            title="Global Audit Log"
            description="Chronological append-only workspace audit trail covering extraction, field edits, validations, approvals, rejections, and deletions."
            plannedStep="Step 7.3"
            accessScope="Public / Demo + Authenticated"
          />
        }
      />

      {/* Guest-only Auth Routes (implemented in Step 7.2) */}
      <Route element={<GuestOnlyRoute />}>
        <Route
          path="/login"
          element={
            <RoutePlaceholderPage
              screenId="A-01"
              title="Sign In"
              description="Authenticate into your isolated private invoice workspace with OWASP Argon2id credentials."
              plannedStep="Step 7.2"
              accessScope="Guest Only"
            />
          }
        />
        <Route
          path="/register"
          element={
            <RoutePlaceholderPage
              screenId="A-02"
              title="Create Account"
              description="Self-serve workspace account creation with password policy guidance and automatic private partition setup."
              plannedStep="Step 7.2"
              accessScope="Guest Only"
            />
          }
        />
        <Route
          path="/forgot-password"
          element={
            <RoutePlaceholderPage
              screenId="A-03"
              title="Forgot Password"
              description="Anti-enumeration single-use password reset request flow."
              plannedStep="Step 7.2"
              accessScope="Guest Only"
            />
          }
        />
        <Route
          path="/reset-password"
          element={
            <RoutePlaceholderPage
              screenId="A-04"
              title="Reset Password"
              description="Single-use token reset confirmation that rotates credentials and revokes prior sessions."
              plannedStep="Step 7.2"
              accessScope="Guest Only"
            />
          }
        />
      </Route>

      {/* Protected Workspace Routes (implemented in Step 7.2) */}
      <Route element={<RequireAuth />}>
        <Route
          path="/settings/profile"
          element={
            <RoutePlaceholderPage
              screenId="A-05"
              title="Profile & Security Settings"
              description="Update profile display name, rotate password, inspect sign-in history, and sign out all devices."
              plannedStep="Step 7.2"
              accessScope="Authenticated Only"
            />
          }
        />
      </Route>

      {/* Development-Only Component Showcase (tree-shaken out of production builds) */}
      {DevComponentShowcasePage && (
        <Route
          path="/dev/components"
          element={
            <React.Suspense
              fallback={
                <div className="flex min-h-[60vh] items-center justify-center">
                  <Spinner size="lg" label="Loading component showcase" />
                </div>
              }
            >
              <DevComponentShowcasePage />
            </React.Suspense>
          }
        />
      )}

      {/* Fallback 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export function App({ skipInitialAuthRefresh = false }: AppRouterProps) {
  return (
    <ErrorBoundary>
      <TooltipProvider delayDuration={250}>
        <ToastProvider>
          <AuthProvider skipInitialRefresh={skipInitialAuthRefresh}>
            <BrowserRouter>
              <AppRoutes />
              <SessionExpiredDialog />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>
    </ErrorBoundary>
  );
}

export default App;
