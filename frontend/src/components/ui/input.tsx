import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const inputVariants = cva(
  [
    "flex h-9 w-full rounded-[var(--radius-sm)] border px-3 py-1.5",
    "text-[14px] leading-[20px] text-text-primary placeholder:text-text-muted",
    "transition-[border-color,box-shadow,background-color]",
    "focus-visible:outline-none focus-visible:border-brand-primary focus-visible:shadow-[var(--shadow-focus-cobalt)]",
    "disabled:cursor-not-allowed disabled:bg-bg-muted disabled:text-text-secondary disabled:border-border-default",
  ].join(" "),
  {
    variants: {
      state: {
        default: "border-border-strong bg-bg-surface shadow-[var(--shadow-subtle)]",
        "null-missing":
          "border-dashed border-status-warning-fg/70 bg-status-warning-bg/50 placeholder:text-status-warning-fg/80",
        error:
          "border-status-danger-fg bg-status-danger-bg/35 focus-visible:border-status-danger-fg focus-visible:shadow-[0_0_0_3px_#FECACA]",
        readonly:
          "border-border-default bg-bg-subtle text-text-secondary shadow-none cursor-default",
      },
    },
    defaultVariants: {
      state: "default",
    },
  },
);

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, state, readOnly, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const resolvedState =
      state ??
      (ariaInvalid === true || ariaInvalid === "true"
        ? "error"
        : readOnly
          ? "readonly"
          : "default");

    return (
      <input
        ref={ref}
        readOnly={readOnly}
        aria-invalid={ariaInvalid}
        className={cn(inputVariants({ state: resolvedState }), className)}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
