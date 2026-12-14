import {
  Clock,
  FileText,
  LayoutDashboard,
  type LucideIcon,
  UserCog,
} from "lucide-react";

import type { ShellHeaderMetadata } from "@/components/layout/shell-context";

export interface NavItemConfig {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

export const WORKSPACE_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    to: "/",
    icon: LayoutDashboard,
    end: true,
  },
  {
    id: "invoices",
    label: "Invoices",
    to: "/invoices",
    icon: FileText,
  },
  {
    id: "audit",
    label: "Activity",
    to: "/audit",
    icon: Clock,
  },
] as const;

export const ACCOUNT_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: "profile",
    label: "Account settings",
    to: "/settings/profile",
    icon: UserCog,
  },
] as const;

export function resolveRouteHeaderMetadata(pathname: string): ShellHeaderMetadata {
  if (pathname === "/") {
    return {
      title: "Invoice overview",
      breadcrumbs: [{ label: "Workspace" }, { label: "Dashboard" }],
    };
  }
  if (pathname === "/invoices") {
    return {
      title: "Invoices",
      breadcrumbs: [{ label: "Workspace", to: "/" }, { label: "Invoices" }],
    };
  }
  if (pathname.startsWith("/invoices/")) {
    const rawId = pathname.slice("/invoices/".length);
    const decodedId = (() => {
      try {
        return decodeURIComponent(rawId);
      } catch {
        return rawId;
      }
    })();
    return {
      title: "Invoice review",
      breadcrumbs: [
        { label: "Invoices", to: "/invoices" },
        { label: decodedId || "Detail" },
      ],
    };
  }
  if (pathname === "/audit") {
    return {
      title: "Activity",
      breadcrumbs: [{ label: "Workspace", to: "/" }, { label: "Activity" }],
    };
  }
  if (pathname === "/settings/profile") {
    return {
      title: "Account settings",
      breadcrumbs: [{ label: "Workspace", to: "/" }, { label: "Account settings" }],
    };
  }
  return {
    title: "InvoiceFlow AI",
    breadcrumbs: [{ label: "Workspace", to: "/" }],
  };
}
