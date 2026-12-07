import * as React from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Loader2, LogIn, Menu, RotateCcw, Upload } from "lucide-react";

import { AccountUserMenu } from "@/components/auth/AccountUserMenu";
import { BrandLogo } from "@/components/brand/BrandLogo";
import type { ShellHeaderMetadata } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { subscribeSlowRequests } from "@/lib/api";

export interface TopContextBarProps {
  headerMeta: ShellHeaderMetadata;
  onOpenMobileMenu: () => void;
  onOpenUploadPlaceholder: () => void;
}

/**
 * Sticky 52px context topbar matching Figma TopContextBar (5:114) and responsive layouts R-01/R-04.
 */
export function TopContextBar({
  headerMeta,
  onOpenMobileMenu,
  onOpenUploadPlaceholder,
}: TopContextBarProps) {
  const { mode, user } = useAuth();
  const { resetDemoSandbox } = useDemoSandbox();
  const [coldStartNotice, setColdStartNotice] = React.useState(false);

  React.useEffect(() => {
    let resetTimer: number | undefined;
    const unsubscribe = subscribeSlowRequests(() => {
      setColdStartNotice(true);
      if (resetTimer !== undefined) {
        window.clearTimeout(resetTimer);
      }
      resetTimer = window.setTimeout(() => {
        setColdStartNotice(false);
      }, 12000);
    });

    return () => {
      unsubscribe();
      if (resetTimer !== undefined) {
        window.clearTimeout(resetTimer);
      }
    };
  }, []);

  const breadcrumbs = headerMeta.breadcrumbs ?? [];

  return (
    <header className="sticky top-0 z-20 flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-border-default bg-bg-surface px-3 sm:px-5">
      {/* Left: Drawer trigger + Mobile Logo / Desktop Breadcrumbs & Title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <IconButton
          aria-label="Open navigation menu"
          size="icon"
          variant="ghost"
          onClick={onOpenMobileMenu}
          className="shrink-0 text-text-secondary hover:text-text-primary lg:hidden"
        >
          <Menu className="size-5" />
        </IconButton>

        {/* Compact lockup on mobile (< md) */}
        <Link
          to="/"
          aria-label="InvoiceFlow AI Home"
          className="shrink-0 rounded-[var(--radius-sm)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)] md:hidden"
        >
          <BrandLogo variant="compact" theme="light" />
        </Link>

        {/* Breadcrumbs & Page Title (>= md) */}
        <div className="hidden min-w-0 items-center gap-2 md:flex">
          {breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-xs xl:flex">
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <React.Fragment key={`${crumb.label}-${index}`}>
                    {index > 0 && (
                      <ChevronRight
                        className="size-3.5 shrink-0 text-text-muted"
                        aria-hidden="true"
                      />
                    )}
                    {crumb.to && !isLast ? (
                      <Link
                        to={crumb.to}
                        className="rounded px-1 py-0.5 text-text-secondary transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="truncate px-1 text-text-muted">{crumb.label}</span>
                    )}
                  </React.Fragment>
                );
              })}
              <span className="mx-1 text-border-strong" aria-hidden="true">
                /
              </span>
            </nav>
          )}
          <h1 className="truncate text-[15px] leading-[22px] font-semibold tracking-[-0.01em] text-text-primary">
            {headerMeta.title}
          </h1>
        </div>
      </div>

      {/* Right: Cold-start indicator, Mode pill, Demo/Auth actions, Page action slot */}
      <div className="flex shrink-0 items-center gap-2">
        {coldStartNotice && (
          <Badge variant="warning" className="hidden xl:inline-flex">
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
            <span>Waking backend service...</span>
          </Badge>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <span className="hidden sm:inline-flex">
              <Badge variant={mode === "user" ? "info" : "warning"}>
                {mode === "user" ? "Private Workspace" : "Public Demo Sandbox"}
              </Badge>
            </span>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {mode === "user"
              ? "Authenticated workspace partitioned strictly by your user account."
              : "Unauthenticated mode using synthetic invoices only. Edits remain isolated to your browser."}
          </TooltipContent>
        </Tooltip>

        {/* Mobile compact mode indicator */}
        <span className="inline-flex sm:hidden">
          <Badge variant={mode === "user" ? "info" : "warning"}>
            {mode === "user" ? "Private" : "Demo"}
          </Badge>
        </span>

        {mode === "demo" ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={resetDemoSandbox}
              className="hidden md:inline-flex text-text-secondary hover:text-text-primary"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset Demo</span>
            </Button>
            <Button
              asChild
              size="sm"
              variant="ghost"
              className="hidden xl:inline-flex text-brand-primary hover:text-brand-hover"
            >
              <Link to="/register">Create Account</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link to="/login">
                <LogIn className="size-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </Link>
            </Button>
          </>
        ) : (
          user && <AccountUserMenu user={user} />
        )}

        {/* Feature-injectable action slot or default Step 7.2 Upload trigger */}
        {headerMeta.actionSlot ?? (
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={onOpenUploadPlaceholder}
            className="hidden sm:inline-flex"
          >
            <Upload className="size-3.5" aria-hidden="true" />
            <span>+ Upload / Try Sample</span>
          </Button>
        )}
      </div>
    </header>
  );
}
