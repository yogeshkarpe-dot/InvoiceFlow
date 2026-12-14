import type * as React from "react";

import { BrandMark } from "@/components/brand/BrandLogo";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description: React.ReactNode;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  secondaryAction,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-border-strong bg-bg-surface px-6 py-10 text-center",
        className,
      )}
      {...props}
    >
      <div className="mb-3 flex size-10 items-center justify-center rounded-[var(--radius-md)] border border-border-default bg-bg-subtle">
        {icon ?? <BrandMark theme="mono-dark" size={24} />}
      </div>
      <h3 className="text-[15px] leading-[22px] font-semibold text-text-primary">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] leading-[18px] text-text-secondary">{description}</p>
      {(action || secondaryAction) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
