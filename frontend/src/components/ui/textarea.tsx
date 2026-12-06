import * as React from "react";

import { cn } from "@/lib/utils";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, hasError, "aria-invalid": ariaInvalid, ...props }, ref) => {
    const invalid = hasError || ariaInvalid === true || ariaInvalid === "true";

    return (
      <textarea
        ref={ref}
        aria-invalid={invalid || ariaInvalid}
        className={cn(
          "flex min-h-[84px] w-full rounded-[var(--radius-sm)] border px-3 py-2 text-[14px] leading-[20px] text-text-primary placeholder:text-text-muted shadow-[var(--shadow-subtle)] transition-[border-color,box-shadow]",
          "focus-visible:outline-none focus-visible:border-brand-primary focus-visible:shadow-[var(--shadow-focus-cobalt)]",
          "disabled:cursor-not-allowed disabled:bg-bg-muted disabled:text-text-secondary disabled:border-border-default",
          invalid
            ? "border-status-danger-fg bg-status-danger-bg/35 focus-visible:border-status-danger-fg focus-visible:shadow-[0_0_0_3px_#FECACA]"
            : "border-border-strong bg-bg-surface",
          className,
        )}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";
