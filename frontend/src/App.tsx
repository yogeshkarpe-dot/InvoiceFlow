import * as React from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";

import { SessionExpiredDialog } from "@/components/auth/SessionExpiredDialog";
import { ErrorBoundary, FeatureErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { WorkspaceShellLayout } from "@/components/layout/WorkspaceShellLayout";
import { GuestOnlyRoute, RequireAuth } from "@/components/routing/RouteGuards";
import { Spinner } from "@/components/ui/spinner";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { lazyWithRetry } from "@/lib/lazyImport";
import { DashboardPage } from "@/pages/DashboardPage";

const InvoicesPage = lazyWithRetry(() =>
  import("@/pages/InvoicesPage").then((mod) => ({ default: mod.InvoicesPage })),
);
const InvoiceReviewPage = lazyWithRetry(() =>
  import("@/pages/InvoiceReviewPage").then((mod) => ({ default: mod.InvoiceReviewPage })),
);
const AuditLogPage = lazyWithRetry(() =>
  import("@/pages/AuditLogPage").then((mod) => ({ default: mod.AuditLogPage })),
);
const ProfileSettingsPage = lazyWithRetry(() =>
  import("@/pages/settings/ProfileSettingsPage").then((mod) => ({
    default: mod.ProfileSettingsPage,
  })),
);
const LoginPage = lazyWithRetry(() =>
  import("@/pages/auth/LoginPage").then((mod) => ({ default: mod.LoginPage })),
);
const RegisterPage = lazyWithRetry(() =>
  import("@/pages/auth/RegisterPage").then((mod) => ({ default: mod.RegisterPage })),
);
const ForgotPasswordPage = lazyWithRetry(() =>
  import("@/pages/auth/ForgotPasswordPage").then((mod) => ({
    default: mod.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazyWithRetry(() =>
  import("@/pages/auth/ResetPasswordPage").then((mod) => ({
    default: mod.ResetPasswordPage,
  })),
);
const NotFoundPage = lazyWithRetry(() =>
  import("@/pages/NotFoundPage").then((mod) => ({ default: mod.NotFoundPage })),
);

const DevComponentShowcasePage = import.meta.env.DEV
  ? lazyWithRetry(() =>
      import("@/pages/dev/ComponentShowcasePage").then((mod) => ({
        default: mod.ComponentShowcasePage,
      })),
    )
  : null;

function RoutePageFallback({ label = "Loading workspace view" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="flex min-h-[50vh] w-full flex-col items-center justify-center gap-3 py-12"
    >
      <Spinner size="lg" label={label} />
      <p className="text-[13px] text-text-secondary">{label}...</p>
    </div>
  );
}

export interface AppRouterProps {
  skipInitialAuthRefresh?: boolean;
}

export function AppRoutes() {
  return (
    <React.Suspense fallback={<RoutePageFallback />}>
      <Routes>
        {/* Shared Application Shell (Adaptive Public Demo & Private Authenticated Workspaces) */}
        <Route element={<WorkspaceShellLayout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/invoices" element={<InvoicesPage />} />
          <Route path="/invoices/:id" element={<InvoiceReviewPage />} />
          <Route path="/audit" element={<AuditLogPage />} />

          {/* Protected Workspace Account Route inside AppShell */}
          <Route element={<RequireAuth />}>
            <Route path="/settings/profile" element={<ProfileSettingsPage />} />
          </Route>
        </Route>

        {/* Public & Authentication Layout (`AuthLayout`) */}
        <Route element={<GuestOnlyRoute />}>
          <Route element={<AuthLayout />}>
            <Route
              path="/login"
              element={
                <FeatureErrorBoundary
                  title="Sign-in view failed to load"
                  errorCode="AUTH_ROUTE_ERROR"
                >
                  <LoginPage />
                </FeatureErrorBoundary>
              }
            />
            <Route
              path="/register"
              element={
                <FeatureErrorBoundary
                  title="Registration view failed to load"
                  errorCode="AUTH_ROUTE_ERROR"
                >
                  <RegisterPage />
                </FeatureErrorBoundary>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <FeatureErrorBoundary
                  title="Password recovery view failed to load"
                  errorCode="AUTH_ROUTE_ERROR"
                >
                  <ForgotPasswordPage />
                </FeatureErrorBoundary>
              }
            />
            <Route
              path="/reset-password"
              element={
                <FeatureErrorBoundary
                  title="Password reset view failed to load"
                  errorCode="AUTH_ROUTE_ERROR"
                >
                  <ResetPasswordPage />
                </FeatureErrorBoundary>
              }
            />
          </Route>
        </Route>

        {/* Development-Only Component Showcase (tree-shaken out of production builds) */}
        {DevComponentShowcasePage && (
          <Route
            path="/dev/components"
            element={
              <React.Suspense fallback={<RoutePageFallback label="Loading component showcase" />}>
                <DevComponentShowcasePage />
              </React.Suspense>
            }
          />
        )}

        {/* Fallback 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </React.Suspense>
  );
}

export function App({ skipInitialAuthRefresh = false }: AppRouterProps) {
  return (
    <ErrorBoundary>
      <TooltipProvider delayDuration={250}>
        <ToastProvider>
          <AuthProvider skipInitialRefresh={skipInitialAuthRefresh}>
            <DemoSandboxProvider>
              <BrowserRouter>
                <AppRoutes />
                <SessionExpiredDialog />
              </BrowserRouter>
            </DemoSandboxProvider>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>
    </ErrorBoundary>
  );
}

export default App;
