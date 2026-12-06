import type * as React from "react";
import { AlertCircle, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  message: string;
  errorCode?: string;
  onRetry?: () => void;
  retryLabel?: string;
  action?: React.ReactNode;
}

export function ErrorState({
  title = "Something went wrong",
  message,
  errorCode,
  onRetry,
  retryLabel = "Try again",
  action,
  className,
  ...props
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-4 rounded-[var(--radius-md)] border border-status-danger-border bg-status-danger-bg px-5 py-4 text-status-danger-fg sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
      {...props}
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-status-danger-fg" aria-hidden="true" />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14px] leading-[20px] font-semibold text-status-danger-fg">
              {title}
            </h3>
            {errorCode && (
              <code className="font-mono-tabular rounded-[var(--radius-xs)] border border-status-danger-border bg-bg-surface px-1.5 py-0.5 text-[11px] text-status-danger-fg">
                {errorCode}
              </code>
            )}
          </div>
          <p className="text-[13px] leading-[18px] text-status-danger-fg/90">{message}</p>
        </div>
      </div>

      {(onRetry || action) && (
        <div className="flex shrink-0 items-center gap-2">
          {onRetry && (
            <Button type="button" size="sm" variant="destructive" onClick={onRetry}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              {retryLabel}
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
