import { NavLink } from "react-router-dom";
import { Clock, FileText, LayoutDashboard, Upload } from "lucide-react";

import { cn } from "@/lib/utils";

export interface MobileBottomNavProps {
  onOpenUploadPlaceholder: () => void;
}

/**
 * Fixed mobile bottom tab bar (< 768px) matching Figma R-04 (Dashboard, Invoices, Upload, Audit).
 */
export function MobileBottomNav({ onOpenUploadPlaceholder }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-20 grid h-14 grid-cols-4 border-t border-border-default bg-bg-surface md:hidden"
    >
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          cn(
            "flex flex-col items-center justify-center gap-0.5 text-[11px] leading-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
            isActive ? "text-brand-primary" : "text-text-secondary hover:text-text-primary",
          )
        }
      >
        <LayoutDashboard className="size-4" aria-hidden="true" />
        <span>Dashboard</span>
      </NavLink>

      <NavLink
        to="/invoices"
        className={({ isActive }) =>
          cn(
            "flex flex-col items-center justify-center gap-0.5 text-[11px] leading-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
            isActive ? "text-brand-primary" : "text-text-secondary hover:text-text-primary",
          )
        }
      >
        <FileText className="size-4" aria-hidden="true" />
        <span>Invoices</span>
      </NavLink>

      <button
        type="button"
        onClick={onOpenUploadPlaceholder}
        className="flex flex-col items-center justify-center gap-0.5 text-[11px] leading-[14px] font-medium text-text-secondary transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)] cursor-pointer"
      >
        <Upload className="size-4" aria-hidden="true" />
        <span>Invoice options</span>
      </button>

      <NavLink
        to="/audit"
        className={({ isActive }) =>
          cn(
            "flex flex-col items-center justify-center gap-0.5 text-[11px] leading-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
            isActive ? "text-brand-primary" : "text-text-secondary hover:text-text-primary",
          )
        }
      >
        <Clock className="size-4" aria-hidden="true" />
        <span>Activity</span>
      </NavLink>
    </nav>
  );
}
