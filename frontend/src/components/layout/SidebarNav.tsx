import { Link, NavLink } from "react-router-dom";
import {
  Database,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { BrandLogo, BrandMark } from "@/components/brand/BrandLogo";
import {
  ACCOUNT_NAV_ITEMS,
  WORKSPACE_NAV_ITEMS,
  type NavItemConfig,
} from "@/components/layout/navigation-config";
import { IconButton } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { UserProfileResponse, WorkspaceMode } from "@/types/api";

export interface SidebarNavProps {
  mode: WorkspaceMode;
  user: UserProfileResponse | null;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
  /** Hide collapse button inside mobile slide-over drawers where full labels always show. */
  isDrawer?: boolean;
  className?: string;
}

interface SidebarNavItemProps {
  item: NavItemConfig;
  collapsed: boolean;
  onNavigate?: () => void;
}

function SidebarNavItem({ item, collapsed, onNavigate }: SidebarNavItemProps) {
  const Icon = item.icon;

  const linkNode = (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "group flex h-10 w-full items-center gap-2.5 rounded-[var(--radius-sm)] border px-3 text-[14px] leading-[20px] font-medium transition-colors select-none",
          "focus-visible:outline-none focus-visible:border-brand-primary focus-visible:shadow-[var(--shadow-focus-cobalt)]",
          collapsed && "justify-center px-0",
          isActive
            ? "border-brand-soft-border bg-brand-soft-bg text-brand-primary"
            : "border-transparent text-text-secondary hover:bg-bg-surface/75 hover:text-text-primary",
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon
            className={cn(
              "size-4 shrink-0 transition-colors",
              isActive
                ? "text-brand-primary"
                : "text-text-secondary group-hover:text-text-primary",
            )}
            aria-hidden="true"
          />
          {!collapsed && <span className="truncate">{item.label}</span>}
          {collapsed && <span className="sr-only">{item.label}</span>}
        </>
      )}
    </NavLink>
  );

  if (!collapsed) {
    return linkNode;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

export function SidebarNav({
  mode,
  user,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  isDrawer = false,
  className,
}: SidebarNavProps) {
  const showCollapsed = !isDrawer && collapsed;

  return (
    <aside
      aria-label="Workspace navigation"
      className={cn(
        "flex h-full shrink-0 flex-col border-r border-border-default bg-bg-sidebar transition-[width] duration-200",
        showCollapsed ? "w-[68px]" : "w-[228px]",
        className,
      )}
    >
      {/* Top Brand + Collapse Control (aligned to 52px TopContextBar) */}
      <div
        className={cn(
          "flex h-[52px] shrink-0 items-center border-b border-border-default px-3",
          showCollapsed ? "justify-center" : "justify-between",
        )}
      >
        <Link
          to="/"
          onClick={onNavigate}
          aria-label="InvoiceFlow AI Home"
          className="flex items-center rounded-[var(--radius-sm)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
        >
          {showCollapsed ? (
            <BrandMark theme="light" size={24} />
          ) : (
            <BrandLogo variant="compact" theme="light" />
          )}
        </Link>

        {!isDrawer && onToggleCollapse && !showCollapsed && (
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton
                aria-label="Collapse sidebar"
                aria-expanded={true}
                size="icon-sm"
                variant="ghost"
                onClick={onToggleCollapse}
                className="text-text-secondary hover:bg-bg-surface hover:text-text-primary"
              >
                <PanelLeftClose className="size-4" />
              </IconButton>
            </TooltipTrigger>
            <TooltipContent side="right">Collapse sidebar</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Expand trigger when collapsed */}
      {!isDrawer && onToggleCollapse && showCollapsed && (
        <div className="flex justify-center border-b border-border-default py-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <IconButton
                aria-label="Expand sidebar"
                aria-expanded={false}
                size="icon-sm"
                variant="ghost"
                onClick={onToggleCollapse}
                className="text-text-secondary hover:bg-bg-surface hover:text-text-primary"
              >
                <PanelLeftOpen className="size-4" />
              </IconButton>
            </TooltipTrigger>
            <TooltipContent side="right">Expand sidebar</TooltipContent>
          </Tooltip>
        </div>
      )}

      {/* Primary Workspace & Account Groups */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main sections">
        <div className="space-y-1">
          {!showCollapsed && (
            <p className="px-3 pb-1 text-[11px] leading-[16px] font-medium tracking-[0.04em] text-text-secondary uppercase">
              {mode === "user" ? "Private Workspace" : "Public Demo"}
            </p>
          )}
          {WORKSPACE_NAV_ITEMS.map((item) => (
            <SidebarNavItem
              key={item.id}
              item={item}
              collapsed={showCollapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>

        {mode === "user" && (
          <div className="space-y-1 border-t border-border-default pt-4">
            {!showCollapsed && (
              <p className="px-3 pb-1 text-[11px] leading-[16px] font-medium tracking-[0.04em] text-text-secondary uppercase">
                Account
              </p>
            )}
            {ACCOUNT_NAV_ITEMS.map((item) => (
              <SidebarNavItem
                key={item.id}
                item={item}
                collapsed={showCollapsed}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}

        {import.meta.env.DEV && (
          <div className="space-y-1 border-t border-border-default pt-4">
            {!showCollapsed && (
              <p className="px-3 pb-1 text-[11px] leading-[16px] font-medium tracking-[0.04em] text-text-secondary uppercase">
                Developer
              </p>
            )}
            <SidebarNavItem
              item={{
                id: "dev-showcase",
                label: "UI Showcase",
                to: "/dev/components",
                icon: Sparkles,
              }}
              collapsed={showCollapsed}
              onNavigate={onNavigate}
            />
          </div>
        )}
      </nav>

      {/* Bottom Workspace Isolation Banner (Figma 29:44, S-01, A-05) */}
      <div className="shrink-0 border-t border-border-default p-3">
        {showCollapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                tabIndex={0}
                role="status"
                aria-label={
                  mode === "user"
                    ? `Private workspace signed in as ${user?.full_name ?? "User"}`
                    : "Public Demo Sandbox isolated synthetic workspace"
                }
                className={cn(
                  "flex h-10 w-full items-center justify-center rounded-[var(--radius-sm)] border bg-bg-surface shadow-[var(--shadow-subtle)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
                  mode === "user"
                    ? "border-brand-soft-border text-brand-primary"
                    : "border-status-warning-border text-status-warning-fg",
                )}
              >
                {mode === "user" ? (
                  <ShieldCheck className="size-4" aria-hidden="true" />
                ) : (
                  <Database className="size-4" aria-hidden="true" />
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">
              {mode === "user"
                ? `Private Workspace: ${user?.full_name ?? "Authenticated"} (${user?.email ?? ""})`
                : "Demo Sandbox (Synthetic · v1.0 MVP)"}
            </TooltipContent>
          </Tooltip>
        ) : (
          <div className="rounded-[var(--radius-md)] border border-border-default bg-bg-surface p-3 shadow-[var(--shadow-subtle)]">
            {mode === "user" && user ? (
              <div className="space-y-0.5">
                <p className="text-[11px] leading-[14px] text-text-secondary">Signed in as</p>
                <p className="truncate text-[13px] leading-[18px] font-semibold text-text-primary">
                  {user.full_name}
                </p>
                <p className="font-mono-tabular truncate text-[11px] leading-[15px] text-text-muted">
                  {user.email}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-[10px] leading-[14px] font-medium tracking-[0.04em] text-text-secondary uppercase">
                  Workspace Isolation
                </p>
                <p className="text-[12px] leading-[17px] font-semibold text-status-warning-fg">
                  Demo Sandbox (Synthetic)
                </p>
                <p className="text-[11px] leading-[14px] text-text-muted">
                  Browser-isolated edits · Accounts start empty
                </p>
                <Link
                  to="/register"
                  onClick={onNavigate}
                  className="inline-flex text-[11px] leading-[15px] font-medium text-brand-primary hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
                >
                  Create Free Account →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
