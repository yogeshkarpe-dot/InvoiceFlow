import * as React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Layers, Shield, Sparkles } from "lucide-react";

import { BrandLogo } from "@/components/brand/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/auth-context";
import { ApiClientError, checkHealth } from "@/lib/api";
import type { HealthResponse } from "@/types/api";

export interface RoutePlaceholderPageProps {
  screenId: string;
  title: string;
  description: string;
  plannedStep: string;
  accessScope: "Public / Demo + Authenticated" | "Guest Only" | "Authenticated Only";
}

const ROUTE_DIRECTORY = [
  { id: "S-01", label: "Dashboard", path: "/" },
  { id: "S-02", label: "Invoices", path: "/invoices" },
  { id: "S-04", label: "Review", path: "/invoices/demo-preview" },
  { id: "S-05", label: "Audit Log", path: "/audit" },
  { id: "A-01", label: "Sign In", path: "/login" },
  { id: "A-02", label: "Register", path: "/register" },
  { id: "A-03", label: "Forgot PW", path: "/forgot-password" },
  { id: "A-04", label: "Reset PW", path: "/reset-password" },
  { id: "A-05", label: "Profile", path: "/settings/profile" },
] as const;

export function RoutePlaceholderPage({
  screenId,
  title,
  description,
  plannedStep,
  accessScope,
}: RoutePlaceholderPageProps) {
  const { mode, user, status } = useAuth();
  const location = useLocation();
  const params = useParams();

  const [healthState, setHealthState] = React.useState<
    | { state: "loading"; isSlow: boolean }
    | { state: "ok"; data: HealthResponse }
    | { state: "error"; code: string; message: string }
  >({ state: "loading", isSlow: false });

  React.useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void checkHealth({
      signal: controller.signal,
      onSlowRequest: () => {
        if (!active) return;
        setHealthState((prev) =>
          prev.state === "loading" ? { state: "loading", isSlow: true } : prev,
        );
      },
    })
      .then((data) => {
        if (!active) return;
        setHealthState({ state: "ok", data });
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") return;
        setHealthState({
          state: "error",
          code: err instanceof ApiClientError ? err.code : "NETWORK_ERROR",
          message: err instanceof Error ? err.message : "Backend health probe unavailable.",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <div className="min-h-screen bg-bg-canvas text-text-primary">
      <header className="border-b border-border-default bg-bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="focus-visible:outline-none">
            <BrandLogo variant="compact" />
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={mode === "user" ? "info" : "warning"}>
              {mode === "user"
                ? `Private Workspace · ${user?.full_name ?? "User"}`
                : "Public Demo Mode · Synthetic"}
            </Badge>

            {import.meta.env.DEV && (
              <Button asChild size="sm" variant="secondary">
                <Link to="/dev/components">
                  <Sparkles className="size-3.5 text-brand-primary" aria-hidden="true" />
                  UI Component Showcase
                </Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <Card>
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" shape="square" className="font-mono-tabular">
                {screenId}
              </Badge>
              <Badge variant="secondary">{plannedStep}</Badge>
              <Badge variant="info">
                <Shield className="size-3" aria-hidden="true" />
                {accessScope}
              </Badge>
            </div>
            <div>
              <h1 className="text-[24px] leading-[32px] font-semibold tracking-[-0.02em] text-text-primary">
                {title}
              </h1>
              <p className="mt-1 text-[14px] leading-[20px] text-text-secondary">
                {description}
              </p>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid gap-3 rounded-[var(--radius-md)] border border-border-default bg-bg-subtle p-4 text-[13px] sm:grid-cols-3">
              <div>
                <p className="text-[11px] font-medium tracking-[0.04em] text-text-secondary uppercase">
                  Active Path
                </p>
                <p className="font-mono-tabular mt-1 font-medium text-text-primary">
                  {location.pathname}
                  {params.id ? ` (id=${params.id})` : ""}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-[0.04em] text-text-secondary uppercase">
                  Auth State
                </p>
                <p className="font-mono-tabular mt-1 font-medium text-text-primary">{status}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium tracking-[0.04em] text-text-secondary uppercase">
                  API Health
                </p>
                <div className="mt-1">
                  {healthState.state === "loading" ? (
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-24" />
                      {healthState.isSlow && (
                        <span className="text-[11px] text-status-warning-fg">
                          Waking service...
                        </span>
                      )}
                    </div>
                  ) : healthState.state === "ok" ? (
                    <span className="inline-flex items-center gap-1 text-status-success-fg font-medium">
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      API {healthState.data.status} · DB {healthState.data.database}
                    </span>
                  ) : (
                    <span className="font-mono-tabular text-xs text-text-secondary">
                      Offline ({healthState.code})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-medium tracking-[0.04em] text-text-secondary uppercase">
                <Layers className="size-3.5" aria-hidden="true" />
                Step 7.1 Route Foundation Directory
              </p>
              <div className="flex flex-wrap gap-2">
                {ROUTE_DIRECTORY.map((route) => {
                  const isCurrent = location.pathname === route.path;
                  return (
                    <Button
                      key={route.path}
                      asChild
                      size="sm"
                      variant={isCurrent ? "default" : "outline"}
                    >
                      <Link to={route.path}>
                        <span className="font-mono-tabular text-[11px] opacity-80">{route.id}</span>
                        <span>{route.label}</span>
                      </Link>
                    </Button>
                  );
                })}
              </div>
            </div>
          </CardContent>

          {import.meta.env.DEV && (
            <CardFooter className="justify-between border-t border-border-default pt-4">
              <span className="text-[12px] text-text-secondary">
                Inspect all design system tokens and interactive primitives in DEV mode.
              </span>
              <Button asChild size="sm" variant="default">
                <Link to="/dev/components">
                  Open Component Showcase
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardFooter>
          )}
        </Card>
      </main>
    </div>
  );
}
