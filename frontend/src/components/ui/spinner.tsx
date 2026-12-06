import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

export interface SpinnerProps {
  size?: "sm" | "default" | "lg";
  label?: string;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<SpinnerProps["size"]>, string> = {
  sm: "size-4",
  default: "size-5",
  lg: "size-7",
};

export function Spinner({ size = "default", label = "Loading", className }: SpinnerProps) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-2", className)}>
      <Loader2
        className={cn("animate-spin text-brand-primary motion-reduce:animate-none", SIZE_MAP[size])}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
