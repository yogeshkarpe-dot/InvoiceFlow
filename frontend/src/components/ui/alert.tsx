import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";

import { cn } from "@/lib/utils";

const alertVariants = cva(
  "relative flex w-full items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-[14px] leading-[20px]",
  {
    variants: {
      variant: {
        default: "border-border-default bg-bg-surface text-text-primary",
        info: "border-status-info-border bg-status-info-bg text-status-info-fg",
        success: "border-status-success-border bg-status-success-bg text-status-success-fg",
        warning: "border-status-warning-border bg-status-warning-bg text-status-warning-fg",
        destructive: "border-status-danger-border bg-status-danger-bg text-status-danger-fg",
        advisory: "border-border-warm bg-bg-advisory-warm text-text-primary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const ALERT_ICONS: Record<NonNullable<VariantProps<typeof alertVariants>["variant"]>, React.ComponentType<{ className?: string }>> = {
  default: Info,
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  destructive: AlertCircle,
  advisory: Info,
};

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  hideIcon?: boolean;
}

export function Alert({
  className,
  variant = "default",
  hideIcon = false,
  role,
  children,
  ...props
}: AlertProps) {
  const Icon = ALERT_ICONS[variant ?? "default"];
  const computedRole =
    role ?? (variant === "destructive" || variant === "warning" ? "alert" : "status");

  return (
    <div role={computedRole} className={cn(alertVariants({ variant }), className)} {...props}>
      {!hideIcon && <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
      <div className="min-w-0 flex-1 space-y-1">{children}</div>
    </div>
  );
}

export interface AlertTitleProps extends React.HTMLAttributes<HTMLElement> {
  as?: "p" | "h2" | "h3" | "h4";
}

export function AlertTitle({ as = "p", className, ...props }: AlertTitleProps) {
  const Tag = as;
  return (
    <Tag
      className={cn("text-[14px] leading-[20px] font-semibold tracking-tight", className)}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <div className={cn("text-[13px] leading-[18px] opacity-95", className)} {...props} />;
}
