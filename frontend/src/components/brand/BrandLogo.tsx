import { cn } from "@/lib/utils";

export type BrandLogoVariant = "horizontal" | "compact" | "auth" | "stacked" | "mark";
export type BrandLogoTheme = "light" | "dark" | "mono-dark" | "mono-light";

export interface BrandMarkProps {
  theme?: BrandLogoTheme;
  size?: number;
  className?: string;
}

const MARK_PALETTES: Record<BrandLogoTheme, { spine: string; fold: string }> = {
  light: { spine: "#0F172A", fold: "#1D4ED8" },
  dark: { spine: "#FFFFFF", fold: "#60A5FA" },
  "mono-dark": { spine: "#0F172A", fold: "#0F172A" },
  "mono-light": { spine: "#FFFFFF", fold: "#FFFFFF" },
};

/**
 * Canonical Concept 02 ("Stream Fold") vector mark matching Figma BrandMark (48:382).
 * Built inside a 48x48 viewBox with optical [8..40] safe bounds and 4.5px negative-space channels.
 */
export function BrandMark({ theme = "light", size = 32, className }: BrandMarkProps) {
  const { spine, fold } = MARK_PALETTES[theme];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0 select-none", className)}
    >
      <path d="M8 8H40L32.5 15.5H15.5V31.5L8 39V8Z" fill={spine} />
      <path d="M20 20H36L40 27.5H20V20Z" fill={fold} />
      <path d="M20 32H35L27.5 40H11.5L20 32Z" fill={fold} />
    </svg>
  );
}

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  theme?: BrandLogoTheme;
  className?: string;
  label?: string;
}

const VARIANT_SIZING: Record<
  Exclude<BrandLogoVariant, "mark">,
  {
    markSize: number;
    gapClass: string;
    wordmarkClass: string;
    badgeClass: string;
  }
> = {
  horizontal: {
    markSize: 32,
    gapClass: "gap-2.5",
    wordmarkClass: "text-[20px] leading-[26px] tracking-[-0.025em] font-semibold",
    badgeClass: "px-1.5 py-0.5 text-[11px] leading-[14px]",
  },
  auth: {
    markSize: 28,
    gapClass: "gap-2",
    wordmarkClass: "text-[19px] leading-[24px] tracking-[-0.025em] font-semibold",
    badgeClass: "px-1.5 py-0.5 text-[10px] leading-[13px]",
  },
  compact: {
    markSize: 22,
    gapClass: "gap-2",
    wordmarkClass: "text-[16px] leading-[20px] tracking-[-0.025em] font-semibold",
    badgeClass: "px-1 py-0.5 text-[9.5px] leading-[12px]",
  },
  stacked: {
    markSize: 40,
    gapClass: "flex-col gap-2 text-center",
    wordmarkClass: "text-[20px] leading-[26px] tracking-[-0.025em] font-semibold",
    badgeClass: "px-1.5 py-0.5 text-[11px] leading-[14px]",
  },
};

export function BrandLogo({
  variant = "horizontal",
  theme = "light",
  className,
  label = "InvoiceFlow AI",
}: BrandLogoProps) {
  if (variant === "mark") {
    return (
      <span className={cn("inline-flex items-center", className)}>
        <span className="sr-only">{label}</span>
        <BrandMark theme={theme} size={32} />
      </span>
    );
  }

  const sizing = VARIANT_SIZING[variant];
  const isDarkSurface = theme === "dark" || theme === "mono-light";

  const wordmarkInk = isDarkSurface ? "text-white" : "text-text-primary";
  const aiBadgeClasses =
    theme === "dark"
      ? "bg-slate-800 border-slate-700 text-brand-dark-accent"
      : theme === "mono-dark"
        ? "bg-transparent border-text-primary text-text-primary"
        : theme === "mono-light"
          ? "bg-transparent border-white text-white"
          : "bg-brand-soft-bg border-brand-soft-border text-brand-primary";

  return (
    <span
      className={cn(
        "inline-flex items-center font-brand select-none",
        sizing.gapClass,
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      <BrandMark theme={theme} size={sizing.markSize} />
      <span aria-hidden="true" className="inline-flex items-center gap-1.5">
        <span className={cn(sizing.wordmarkClass, wordmarkInk)}>InvoiceFlow </span>
        <span
          className={cn(
            "inline-flex items-center rounded-[4px] border font-medium tracking-[0.04em]",
            sizing.badgeClass,
            aiBadgeClasses,
          )}
        >
          AI
        </span>
      </span>
    </span>
  );
}
