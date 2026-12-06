import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-sm)]",
    "text-sm font-medium transition-colors cursor-pointer select-none",
    "focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)] focus-visible:border-brand-primary",
    "disabled:pointer-events-none disabled:bg-bg-muted disabled:text-text-secondary disabled:border disabled:border-border-strong disabled:shadow-none",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ].join(" "),
  {
    variants: {
      variant: {
        default:
          "bg-brand-primary text-text-inverse border border-transparent shadow-[var(--shadow-subtle)] hover:bg-brand-hover",
        secondary:
          "bg-bg-surface text-text-primary border border-border-strong shadow-[var(--shadow-subtle)] hover:bg-bg-subtle",
        outline:
          "bg-bg-surface text-text-primary border border-border-strong shadow-[var(--shadow-subtle)] hover:bg-bg-subtle",
        success:
          "bg-status-success-fg text-text-inverse border border-transparent shadow-[var(--shadow-subtle)] hover:bg-[#065F46]",
        destructive:
          "bg-status-danger-fg text-text-inverse border border-transparent shadow-[var(--shadow-subtle)] hover:bg-[#991B1B]",
        ghost: "text-text-primary border border-transparent hover:bg-bg-muted",
        link: "text-brand-primary underline-offset-4 hover:underline border-transparent h-auto px-0",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 px-3 text-xs",
        lg: "h-10 px-6 text-sm",
        icon: "h-9 w-9 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export interface IconButtonProps extends Omit<ButtonProps, "size"> {
  "aria-label": string;
  size?: "icon" | "icon-sm";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ size = "icon", variant = "ghost", ...props }, ref) => {
    return <Button ref={ref} size={size} variant={variant} {...props} />;
  },
);
IconButton.displayName = "IconButton";
