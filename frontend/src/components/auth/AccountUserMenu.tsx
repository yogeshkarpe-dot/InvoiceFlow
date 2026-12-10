import { useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, ShieldOff, UserCog } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/auth-context";
import type { UserProfileResponse } from "@/types/api";

function getInitials(fullName: string, email: string): string {
  const words = fullName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (email.trim().slice(0, 2) || "IF").toUpperCase();
}

export interface AccountUserMenuProps {
  user: UserProfileResponse;
}

/**
 * Authenticated workspace account menu matching Figma AccountUserMenu (29:43).
 */
export function AccountUserMenu({ user }: AccountUserMenuProps) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const initials = getInitials(user.full_name, user.email);

  const handleLogout = async (revokeAll = false) => {
    await logout({ revoke_all: revokeAll });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${initials} ${user.full_name}`}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-brand-soft-border bg-brand-soft-bg/80 pr-2.5 pl-1 text-left transition-colors hover:bg-brand-soft-bg focus-visible:outline-none focus-visible:border-brand-primary focus-visible:shadow-[var(--shadow-focus-cobalt)] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-primary text-[11px] font-semibold tracking-wide text-text-inverse"
          >
            {initials}
          </span>{" "}
          <span className="hidden max-w-[140px] truncate text-[13px] font-medium text-text-primary sm:inline">
            {user.full_name}
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-text-secondary" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[250px]">
        <DropdownMenuLabel className="space-y-0.5 py-2">
          <p className="truncate text-[13px] font-semibold text-text-primary">{user.full_name}</p>
          <p className="font-mono-tabular truncate text-[11px] font-normal text-text-muted">
            {user.email}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate("/settings/profile")}>
          <UserCog aria-hidden="true" />
          <span>Profile &amp; Security</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => void handleLogout(false)}>
          <LogOut aria-hidden="true" />
          <span>Sign Out (Return to Demo)</span>
        </DropdownMenuItem>
        <DropdownMenuItem destructive onSelect={() => void handleLogout(true)}>
          <ShieldOff aria-hidden="true" />
          <span>Sign Out All Devices</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
