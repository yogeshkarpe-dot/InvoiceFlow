import * as React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { CheckCircle2, Layers, Shield } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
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
  layoutVariant?: "workspace" | "auth";
}

const AUTH_PLACEHOLDER_LINKS = [
  { id: "A-01", label: "Sign In", path: "/login" },
  { id: "A-02", label: "Create Account", path: "/register" },
  { id: "A-03", label: "Forgot Password", path: "/forgot-password" },
  { id: "A-04", label: "Reset Password", path: "/reset-password?token=placeholder" },
] as const;

const WORKSPACE_QUICK_LINKS = [
  { id: "S-01", label: "Dashboard", path: "/" },
  { id: "S-02", label: "Invoices", path: "/invoices" },
  { id: "S-04", label: "Review Demo Item", path: "/invoices/demo-preview" },
  { id: "S-05", label: "Audit Log", path: "/audit" },
] as const;

export function RoutePlaceholderPage({
  screenId,
  title,
  description,
  plannedStep,
  accessScope,
  layoutVariant = "workspace",
}: RoutePlaceholderPageProps) {
  const { mode, status, user } = useAuth();
  const location = useLocation();
  const params = useParams();

  const [healthState, setHealthState] = React.useState<
    | { state: "loading"; isSlow: boolean }
    | { state: "ok"; data: HealthResponse }
    | { state: "error"; code: string }
  >({ state: "loading", isSlow: false });

  React.useEffect(() => {
    if (layoutVariant !== "workspace") {
      return;
    }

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
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [layoutVariant]);

  if (layoutVariant === "auth") {
    return (
      <Card className="w-full">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" shape="square" className="font-mono-tabular">
              {screenId}
            </Badge>
            <Badge variant="secondary">{plannedStep}</Badge>
            <Badge variant="info">{accessScope}</Badge>
          </div>
          <CardTitle className="text-[20px] leading-[28px] font-semibold text-text-primary">
            {title}
          </CardTitle>
          <p className="text-[13px] leading-[18px] text-text-secondary">{description}</p>
        </CardHeader>

        <CardContent className="space-y-4">
          <Alert variant="advisory">
            <AlertTitle>Authentication Placeholder (Step 7.2)</AlertTitle>
            <AlertDescription>
              Rendered cleanly inside <code className="font-mono-tabular">AuthLayout</code>. Live
              credential forms will be implemented in Step 7.3.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <p className="text-xs font-medium tracking-[0.04em] text-text-secondary uppercase">
              Auth Flow Routes
            </p>
            <div className="flex flex-wrap gap-2">
              {AUTH_PLACEHOLDER_LINKS.map((item) => {
                const targetPath = item.path.split("?")[0];
                const isActive = location.pathname === targetPath;
                return (
                  <Button
                    key={item.path}
                    asChild
                    size="sm"
                    variant={isActive ? "default" : "outline"}
                  >
                    <Link to={item.path}>
                      <span className="font-mono-tabular text-[11px] opacity-80">{item.id}</span>
                      <span>{item.label}</span>
                    </Link>
                  </Button>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" shape="square" className="font-mono-tabular">
            {screenId}
          </Badge>
          <Badge variant="secondary">{plannedStep}</Badge>
          <Badge variant="info">
            <Shield className="size-3" aria-hidden="true" />
            <span>{accessScope}</span>
          </Badge>
        </div>
        <div>
          <h2 className="text-[22px] leading-[30px] font-semibold tracking-[-0.02em] text-text-primary">
            {title}
          </h2>
          <p className="mt-1 text-[14px] leading-[20px] text-text-secondary">{description}</p>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <Alert variant={mode === "user" ? "info" : "advisory"}>
          <AlertTitle>Shell Placeholder Route — Module Pending Implementation</AlertTitle>
          <AlertDescription>
            This temporary view validates application shell routing, workspace scoping, and
            responsive layout boundaries without displaying fabricated financial data.
          </AlertDescription>
        </Alert>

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
              Workspace Scope
            </p>
            <p className="mt-1 font-medium text-text-primary">
              {mode === "user"
                ? `Private (${user?.full_name ?? status})`
                : "Public Demo Sandbox"}
            </p>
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
                    <span className="text-[11px] text-status-warning-fg">Waking service...</span>
                  )}
                </div>
              ) : healthState.state === "ok" ? (
                <span className="inline-flex items-center gap-1 font-medium text-status-success-fg">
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
            Quick Workspace Route Navigation
          </p>
          <div className="flex flex-wrap gap-2">
            {WORKSPACE_QUICK_LINKS.map((route) => {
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
            Step 7.1 component primitives showcase remains available in DEV mode.
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/dev/components">UI Showcase</Link>
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
