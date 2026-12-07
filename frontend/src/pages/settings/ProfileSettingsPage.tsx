import * as React from "react";
import { RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { ColdStartWakeNotice } from "@/components/dashboard/DashboardStates";
import { useShellHeader } from "@/components/layout/shell-context";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { ProfileDetailsCard } from "@/components/settings/ProfileDetailsCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast-context";
import { useAuth } from "@/contexts/auth-context";
import { ApiClientError } from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import { getProfile } from "@/services/authApi";
import type { AuthTokenResponse, UserProfileResponse } from "@/types/api";

function ProfileSettingsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading account profile" className="space-y-5">
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-5 w-28 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="h-9 w-44" />
      </Card>
      <Card className="p-6 space-y-4">
        <Skeleton className="h-5 w-56" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <Skeleton className="h-12 w-full" />
      </Card>
    </div>
  );
}

/**
 * A-05 / R-06: Account Profile & Security Settings (/settings/profile).
 * Fetches canonical authenticated user data from GET /api/v1/auth/profile, supports
 * name updates (PATCH /api/v1/auth/profile), password rotation (POST /api/v1/auth/change-password),
 * and global session termination (POST /api/v1/auth/logout with revoke_all=true).
 */
export function ProfileSettingsPage() {
  const { user, expiresAt, setUserProfile, applyAuthBundle, logout } = useAuth();
  const { setHeaderMeta } = useShellHeader();
  const { toast } = useToast();
  const navigate = useNavigate();

  React.useEffect(() => {
    setHeaderMeta({
      title: "Profile & Security",
      breadcrumbs: [{ label: "Dashboard", to: "/" }, { label: "Account" }],
    });
  }, [setHeaderMeta]);

  const userId = user?.id ?? null;

  const [fetchedEntry, setFetchedEntry] = React.useState<{
    userId: string;
    profile: UserProfileResponse;
  } | null>(null);
  const [fetchError, setFetchError] = React.useState<ApiClientError | Error | null>(null);
  const [settledKey, setSettledKey] = React.useState<string | null>(null);
  const [isSlowWake, setIsSlowWake] = React.useState(false);
  const [reloadNonce, setReloadNonce] = React.useState(0);

  const requestKey = userId ? `${userId}:${reloadNonce}` : null;
  const isLoading = Boolean(requestKey && settledKey !== requestKey);

  // Guard against any stale profile snapshot across account transitions.
  const activeProfile =
    fetchedEntry && fetchedEntry.userId === userId ? fetchedEntry.profile : null;

  const refetchProfile = React.useCallback(() => {
    setFetchError(null);
    setIsSlowWake(false);
    setReloadNonce((n) => n + 1);
  }, []);

  React.useEffect(() => {
    if (!userId || !requestKey) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    void getProfile({
      signal: controller.signal,
      onSlowRequest: () => {
        if (!cancelled) {
          setIsSlowWake(true);
        }
      },
    })
      .then((fresh) => {
        if (cancelled) return;
        setFetchedEntry({ userId: fresh.id, profile: fresh });
        setUserProfile(fresh);
        setFetchError(null);
        setIsSlowWake(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") {
          return;
        }
        setFetchError(
          err instanceof Error
            ? err
            : new Error("Unable to load your account profile right now."),
        );
        setIsSlowWake(false);
      })
      .finally(() => {
        if (!cancelled) {
          setSettledKey(requestKey);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [requestKey, setUserProfile, userId]);

  const handleSessionExpired = React.useCallback(async () => {
    await logout({ revoke_all: false });
    toast({
      tone: "warning",
      title: "Session expired",
      description: "Please sign in again to manage account settings.",
    });
    navigate(`/login?next=${encodeURIComponent("/settings/profile")}`, { replace: true });
  }, [logout, navigate, toast]);

  const handleProfileUpdated = React.useCallback(
    (updated: UserProfileResponse) => {
      setFetchedEntry({ userId: updated.id, profile: updated });
      setUserProfile(updated);
      workspaceCache.invalidatePrefix(`user:${updated.id}:audit:`);
    },
    [setUserProfile],
  );

  const handlePasswordChanged = React.useCallback(
    (bundle: AuthTokenResponse) => {
      applyAuthBundle(bundle);
      setFetchedEntry({ userId: bundle.user.id, profile: bundle.user });
      workspaceCache.invalidatePrefix(`user:${bundle.user.id}:audit:`);
      toast({
        tone: "success",
        title: "Password updated",
        description:
          "Password rotated cleanly. Other device sessions and prior refresh tokens have been revoked.",
      });
    },
    [applyAuthBundle, toast],
  );

  const handleSignOutAllDevices = React.useCallback(async () => {
    await logout({ revoke_all: true });
    toast({
      tone: "info",
      title: "Signed out everywhere",
      description: "All active refresh sessions and access tokens were revoked.",
    });
    navigate("/login", { replace: true });
  }, [logout, navigate, toast]);

  const displayedProfile = activeProfile ?? (user && user.id === userId ? user : null);

  return (
    <div className="mx-auto max-w-[840px] space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-text-primary sm:text-[22px] sm:leading-[30px]">
              Account Profile &amp; Security
            </h2>
            <Badge variant="info">Private Workspace</Badge>
          </div>
          <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">
            Manage your authenticated identity, password credentials, and active session security.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isLoading}
          onClick={refetchProfile}
          aria-label="Refresh profile"
          className="self-start sm:self-auto"
        >
          <RefreshCw
            className={`size-3.5 ${isLoading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>
      </div>

      {isSlowWake && <ColdStartWakeNotice />}

      {fetchError && !activeProfile ? (
        <ErrorState
          title="Unable to load account profile"
          message={
            fetchError instanceof ApiClientError
              ? fetchError.message
              : "Could not load your authenticated profile details. Please try again."
          }
          errorCode={fetchError instanceof ApiClientError ? fetchError.code : undefined}
          onRetry={refetchProfile}
        />
      ) : isLoading && !activeProfile ? (
        <ProfileSettingsSkeleton />
      ) : displayedProfile ? (
        <>
          <ProfileDetailsCard
            profile={displayedProfile}
            expiresAt={expiresAt}
            onProfileUpdated={handleProfileUpdated}
            onSessionExpired={() => {
              void handleSessionExpired();
            }}
          />

          <ChangePasswordCard
            onPasswordChanged={handlePasswordChanged}
            onSignOutAllDevices={handleSignOutAllDevices}
            onSessionExpired={() => {
              void handleSessionExpired();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
