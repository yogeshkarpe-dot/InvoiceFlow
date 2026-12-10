import * as React from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { sanitizeNextPath } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * Shared public & authentication layout matching Figma A-01..A-04 (1440px) and R-05 (390px).
 * Displays isolated workspace architecture guarantees alongside the centered auth card outlet.
 */
export function AuthLayout() {
  const location = useLocation();
  const rawNext = new URLSearchParams(location.search).get("next");
  const safeNext = sanitizeNextPath(rawNext);
  const nextQuerySuffix = rawNext && safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : "";

  const isLogin = location.pathname === "/login";
  const isRegister = location.pathname === "/register";
  const showMobileModeTabs = isLogin || isRegister;

  return (
    <div className="flex min-h-screen flex-col justify-center bg-bg-canvas px-5 py-8 text-text-primary sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[980px] flex-col items-center gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        {/* Mobile header lockup */}
        <div className="flex flex-col items-center gap-2 lg:hidden">
          <Link
            to="/"
            aria-label="InvoiceFlow AI — Return to Public Demo"
            className="rounded-[var(--radius-sm)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
          >
            <BrandLogo variant="auth" theme="light" />
          </Link>
        </div>

        {/* Desktop architectural overview column */}
        <div className="hidden max-w-[390px] flex-col items-start gap-5 lg:flex">
          <Link
            to="/"
            aria-label="InvoiceFlow AI — Return to Public Demo"
            className="rounded-[var(--radius-sm)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
          >
            <BrandLogo variant="auth" theme="light" />
          </Link>

          <div className="space-y-2">
            <p className="text-[24px] leading-[32px] font-semibold tracking-[-0.02em] text-text-primary">
              Private AI invoice triage &amp; deterministic verification.
            </p>
            <p className="text-[14px] leading-[20px] text-text-secondary">
              Sign in to access your isolated workspace, live Gemini PDF/image extraction, and
              persistent PostgreSQL ledger.
            </p>
          </div>

          <Card variant="advisory" className="w-full p-4">
            <ul className="space-y-2.5 text-[13px] leading-[18px] text-text-primary">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-status-success-fg" aria-hidden="true" />
                <span>OWASP Argon2id password hashing (zero plaintext credentials)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-status-success-fg" aria-hidden="true" />
                <span>15m in-memory PyJWT + rotating HttpOnly refresh cookies</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-status-success-fg" aria-hidden="true" />
                <span>Strict user_id isolation across invoices, vendors &amp; audit logs</span>
              </li>
            </ul>
          </Card>

          <Button asChild variant="outline">
            <Link to="/">
              <span>Continue in Public Demo</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {/* Route Outlet Container (Auth Card Slot) */}
        <main className="w-full max-w-[440px]">
          {showMobileModeTabs && (
            <nav
              aria-label="Authentication mode"
              className="mb-4 grid grid-cols-2 rounded-[var(--radius-md)] border border-border-default bg-bg-subtle p-1 lg:hidden"
            >
              <Link
                to={`/login${nextQuerySuffix}`}
                aria-current={isLogin ? "page" : undefined}
                className={cn(
                  "rounded-[var(--radius-sm)] px-3 py-1.5 text-center text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
                  isLogin
                    ? "bg-bg-surface text-text-primary shadow-[var(--shadow-subtle)]"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                Sign In
              </Link>
              <Link
                to={`/register${nextQuerySuffix}`}
                aria-current={isRegister ? "page" : undefined}
                className={cn(
                  "rounded-[var(--radius-sm)] px-3 py-1.5 text-center text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
                  isRegister
                    ? "bg-bg-surface text-text-primary shadow-[var(--shadow-subtle)]"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                Create Account
              </Link>
            </nav>
          )}

          <React.Suspense
            fallback={
              <div
                role="status"
                aria-label="Loading authentication screen"
                className="flex min-h-[320px] items-center justify-center rounded-[var(--radius-md)] border border-border-default bg-bg-surface"
              >
                <Spinner size="lg" label="Loading authentication screen" />
              </div>
            }
          >
            <Outlet />
          </React.Suspense>

          <div className="mt-4 lg:hidden">
            <Card variant="advisory" className="p-3.5 text-center">
              <p className="text-[12px] leading-[17px] text-text-secondary">
                Public Demo &amp; registered user workspaces stay strictly isolated across invoices,
                vendors, and audit logs.
              </p>
              <div className="mt-3">
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link to="/">Continue in Public Demo</Link>
                </Button>
              </div>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
