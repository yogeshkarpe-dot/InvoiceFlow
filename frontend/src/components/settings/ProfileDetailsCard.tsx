import * as React from "react";
import { Mail, ShieldCheck, UserCheck } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/components/ui/toast-context";
import { ApiClientError } from "@/lib/api";
import { formatAuditTimestamp } from "@/lib/auditLog";
import {
  FULL_NAME_MAX_LENGTH,
  normalizeFullNameInput,
  validateFullName,
} from "@/lib/authValidation";
import { updateProfile } from "@/services/authApi";
import type { UserProfileResponse } from "@/types/api";

export interface ProfileDetailsCardProps {
  profile: UserProfileResponse;
  expiresAt: string | null;
  onProfileUpdated: (updated: UserProfileResponse) => void;
  onSessionExpired: () => void;
}

/**
 * A-05 Profile Details card (GET / PATCH /api/v1/auth/profile).
 * Synchronizes full name with AuthContext, TopContextBar initials, AccountUserMenu, and Sidebar.
 */
export function ProfileDetailsCard({
  profile,
  expiresAt,
  onProfileUpdated,
  onSessionExpired,
}: ProfileDetailsCardProps) {
  const { toast } = useToast();
  const [fullNameDraft, setFullNameDraft] = React.useState(profile.full_name);
  const [syncedBaseline, setSyncedBaseline] = React.useState(
    `${profile.id}:${profile.full_name}`,
  );
  const [fieldError, setFieldError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const savingRef = React.useRef(false);

  const incomingKey = `${profile.id}:${profile.full_name}`;
  if (incomingKey !== syncedBaseline) {
    setSyncedBaseline(incomingKey);
    setFullNameDraft(profile.full_name);
    setFieldError(null);
    setSubmitError(null);
    if (!syncedBaseline.startsWith(`${profile.id}:`)) {
      setSavedNotice(null);
    }
  }

  const normalizedDraft = normalizeFullNameInput(fullNameDraft);
  const isDirty = normalizedDraft !== normalizeFullNameInput(profile.full_name);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;

    const validationErr = validateFullName(fullNameDraft);
    if (validationErr) {
      setFieldError(validationErr);
      setSubmitError(null);
      setSavedNotice(null);
      return;
    }

    if (!isDirty) {
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    setFieldError(null);
    setSubmitError(null);
    setSavedNotice(null);

    try {
      const updated = await updateProfile({
        full_name: normalizedDraft,
      });
      setSyncedBaseline(`${updated.id}:${updated.full_name}`);
      setFullNameDraft(updated.full_name);
      onProfileUpdated(updated);
      setSavedNotice("Display name updated cleanly across your active workspace session.");
      toast({
        tone: "success",
        title: "Profile updated",
        description: `Account display name saved as ${updated.full_name}.`,
      });
    } catch (err: unknown) {
      if (
        err instanceof ApiClientError &&
        (err.code === "AUTH_REQUIRED" || err.code === "AUTH_TOKEN_INVALID")
      ) {
        onSessionExpired();
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Unable to save profile changes right now. Your input remains intact.";
      setSubmitError(message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-col gap-2 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle as="h2" className="text-[16px]">Profile Details</CardTitle>
          <CardDescription>
            Canonical account metadata loaded from your authenticated workspace record.
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="success" className="gap-1">
            <ShieldCheck className="size-3" aria-hidden="true" />
            <span>Workspace Owner</span>
          </Badge>
          <Badge variant={profile.is_active ? "info" : "destructive"}>
            {profile.is_active ? "Active" : "Inactive"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {submitError && (
            <Alert variant="destructive">
              <AlertTitle>Profile update failed</AlertTitle>
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}

          {savedNotice && !submitError && (
            <Alert variant="success">
              <AlertTitle>Saved</AlertTitle>
              <AlertDescription>{savedNotice}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="profile-full-name">Full Name</Label>
                {isDirty && (
                  <span className="text-[11px] font-medium text-status-warning-fg">
                    Unsaved changes
                  </span>
                )}
              </div>
              <Input
                id="profile-full-name"
                name="full_name"
                type="text"
                autoComplete="name"
                maxLength={FULL_NAME_MAX_LENGTH}
                value={fullNameDraft}
                disabled={isSaving}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={
                  fieldError ? "profile-full-name-error" : "profile-full-name-hint"
                }
                onChange={(e) => {
                  setFullNameDraft(e.target.value);
                  if (fieldError) setFieldError(null);
                  if (submitError) setSubmitError(null);
                  if (savedNotice) setSavedNotice(null);
                }}
              />
              {fieldError ? (
                <p
                  id="profile-full-name-error"
                  role="alert"
                  className="text-[12px] text-status-danger-fg"
                >
                  {fieldError}
                </p>
              ) : (
                <p id="profile-full-name-hint" className="text-[11px] text-text-muted">
                  Between 2 and 120 characters. Used as your audit actor label.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-email">Email Address (Read-only in MVP)</Label>
              <div className="relative">
                <Input
                  id="profile-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  readOnly
                  disabled
                  value={profile.email}
                  className="font-mono-tabular bg-bg-subtle pr-8 text-text-secondary"
                />
                <Mail
                  className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-text-muted"
                  aria-hidden="true"
                />
              </div>
              <p className="text-[11px] text-text-muted">
                Email addresses cannot be changed self-serve in this MVP.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 border-t border-border-default pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-[11px] leading-[16px] text-text-muted">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-0.5 font-mono-tabular">
                <span>Created: {formatAuditTimestamp(profile.created_at)}</span>
                <span>
                  Last Sign-In:{" "}
                  {profile.last_login_at
                    ? formatAuditTimestamp(profile.last_login_at)
                    : "Not recorded"}
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-0.5 font-mono-tabular">
                <span>Password Updated: {formatAuditTimestamp(profile.password_updated_at)}</span>
                {expiresAt && (
                  <span>Access Token Expires: {formatAuditTimestamp(expiresAt)}</span>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDirty && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => {
                    setFullNameDraft(profile.full_name);
                    setFieldError(null);
                    setSubmitError(null);
                  }}
                >
                  Discard
                </Button>
              )}
              <Button
                type="submit"
                variant="default"
                disabled={!isDirty || isSaving}
              >
                {isSaving ? (
                  <>
                    <Spinner size="sm" label="Saving profile" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="size-4" aria-hidden="true" />
                    <span>Save Profile Changes</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
