import * as React from "react";
import { KeyRound, ShieldAlert, ShieldOff } from "lucide-react";

import { PasswordRequirements } from "@/components/auth/PasswordRequirements";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";
import { ApiClientError } from "@/lib/api";
import {
  PASSWORD_MAX_LENGTH,
  mapAuthErrorMessage,
  validateLoginPassword,
  validateNewPassword,
  validatePasswordConfirmation,
} from "@/lib/authValidation";
import { changePassword } from "@/services/authApi";
import type { AuthTokenResponse } from "@/types/api";

export interface ChangePasswordCardProps {
  onPasswordChanged: (bundle: AuthTokenResponse) => void;
  onSignOutAllDevices: () => Promise<void>;
  onSessionExpired: () => void;
}

interface PasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

/**
 * A-05 / R-06 Change Password & Session Security card (POST /api/v1/auth/change-password).
 * Enforces OWASP Argon2id policy, updates AuthContext with fresh rotated tokens on 200,
 * zeroes plaintext password fields immediately, and accurately explains token_version revocation.
 */
export function ChangePasswordCard({
  onPasswordChanged,
  onSignOutAllDevices,
  onSessionExpired,
}: ChangePasswordCardProps) {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<PasswordFieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isRevokingAll, setIsRevokingAll] = React.useState(false);

  const submitLockRef = React.useRef(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitLockRef.current || isRevokingAll) return;

    const currentErr = validateLoginPassword(currentPassword);
    let newErr = validateNewPassword(newPassword);
    if (!newErr && currentPassword && newPassword === currentPassword) {
      newErr = "New password must differ from current password.";
    }
    const confirmErr = validatePasswordConfirmation(newPassword, confirmPassword);

    if (currentErr || newErr || confirmErr) {
      setFieldErrors({
        currentPassword: currentErr ?? undefined,
        newPassword: newErr ?? undefined,
        confirmPassword: confirmErr ?? undefined,
      });
      setFormError(null);
      setSuccessMessage(null);
      return;
    }

    submitLockRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError(null);
    setSuccessMessage(null);

    try {
      const bundle = await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });

      // Clear plaintext password state immediately before updating rotated tokens.
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      onPasswordChanged(bundle);
      setSuccessMessage(
        "Password updated and active session tokens rotated. All prior refresh tokens and other browser sessions are now invalidated.",
      );
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.code === "INVALID_CREDENTIALS") {
          setFieldErrors({ currentPassword: "Current password is incorrect." });
          setFormError("Current password verification failed.");
          return;
        }
        if (err.code === "PASSWORD_SAME_AS_CURRENT") {
          setFieldErrors({
            newPassword: "New password must differ from current password.",
          });
          setFormError("New password must differ from current password.");
          return;
        }
        if (
          err.code === "AUTH_REQUIRED" ||
          err.code === "AUTH_TOKEN_INVALID" ||
          err.code === "AUTH_REFRESH_REUSE_DETECTED"
        ) {
          onSessionExpired();
          return;
        }
      }

      const mapped = mapAuthErrorMessage(
        err,
        "Unable to update your password right now. Please try again.",
      );
      setFormError(mapped.message);
    } finally {
      submitLockRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleSignOutAll() {
    if (isRevokingAll || submitLockRef.current) return;
    setIsRevokingAll(true);
    try {
      await onSignOutAllDevices();
    } finally {
      setIsRevokingAll(false);
    }
  }

  const busy = isSubmitting || isRevokingAll;

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <CardTitle as="h2" className="text-[16px]">Change Password &amp; Session Security</CardTitle>
        <CardDescription>
          Rotate your Argon2id password and revoke previously issued refresh sessions.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>Password update failed</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          {successMessage && !formError && (
            <Alert variant="success">
              <AlertTitle>Password &amp; tokens rotated</AlertTitle>
              <AlertDescription>{successMessage}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="settings-current-password">Current Password</Label>
              <PasswordInput
                id="settings-current-password"
                name="current_password"
                autoComplete="current-password"
                placeholder="Enter current password"
                maxLength={PASSWORD_MAX_LENGTH}
                value={currentPassword}
                disabled={busy}
                aria-invalid={Boolean(fieldErrors.currentPassword)}
                aria-describedby={
                  fieldErrors.currentPassword
                    ? "settings-current-password-error"
                    : undefined
                }
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (fieldErrors.currentPassword) {
                    setFieldErrors((prev) => ({ ...prev, currentPassword: undefined }));
                  }
                  if (formError) setFormError(null);
                  if (successMessage) setSuccessMessage(null);
                }}
              />
              {fieldErrors.currentPassword && (
                <p
                  id="settings-current-password-error"
                  role="alert"
                  className="text-[12px] text-status-danger-fg"
                >
                  {fieldErrors.currentPassword}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-new-password">New Password</Label>
              <PasswordInput
                id="settings-new-password"
                name="new_password"
                autoComplete="new-password"
                placeholder="Create new password"
                maxLength={PASSWORD_MAX_LENGTH}
                value={newPassword}
                disabled={busy}
                aria-invalid={Boolean(fieldErrors.newPassword)}
                aria-describedby={
                  fieldErrors.newPassword
                    ? "settings-new-password-error settings-new-password-rules"
                    : "settings-new-password-rules"
                }
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) {
                    setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                  }
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                  if (formError) setFormError(null);
                  if (successMessage) setSuccessMessage(null);
                }}
              />
              <PasswordRequirements
                password={newPassword}
                id="settings-new-password-rules"
              />
              {fieldErrors.newPassword ? (
                <p
                  id="settings-new-password-error"
                  role="alert"
                  className="text-[12px] text-status-danger-fg"
                >
                  {fieldErrors.newPassword}
                </p>
              ) : (
                <p className="text-[11px] text-text-muted">
                  Must differ from current password.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-confirm-password">Confirm New Password</Label>
              <PasswordInput
                id="settings-confirm-password"
                name="confirm_new_password"
                autoComplete="new-password"
                placeholder="Re-enter new password"
                maxLength={PASSWORD_MAX_LENGTH}
                value={confirmPassword}
                disabled={busy}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? "settings-confirm-password-error"
                    : undefined
                }
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                  if (formError) setFormError(null);
                  if (successMessage) setSuccessMessage(null);
                }}
              />
              {fieldErrors.confirmPassword && (
                <p
                  id="settings-confirm-password-error"
                  role="alert"
                  className="text-[12px] text-status-danger-fg"
                >
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          {/* Warm Advisory accurately documenting backend token_version + session behavior */}
          <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-border-warm bg-bg-advisory-warm px-3.5 py-2.5 text-[12px] leading-[17px] text-text-secondary">
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-status-warning-fg"
              aria-hidden="true"
            />
            <p>
              Changing your password increments{" "}
              <code className="font-mono-tabular text-text-primary">token_version</code>,
              revokes all prior refresh tokens across other browsers and devices, and
              issues fresh tokens for this active session. Every older access token fails
              with HTTP 401 on its next request. Use{" "}
              <strong className="font-medium text-text-primary">
                Sign Out All Devices
              </strong>{" "}
              to terminate this current session immediately as well.
            </p>
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-border-default pt-3 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => {
                void handleSignOutAll();
              }}
              className="w-full border border-status-danger-border bg-status-danger-bg text-status-danger-fg hover:bg-status-danger-bg/80 sm:w-auto"
            >
              {isRevokingAll ? (
                <>
                  <Spinner size="sm" label="Signing out all devices" />
                  <span>Signing Out All...</span>
                </>
              ) : (
                <>
                  <ShieldOff className="size-4" aria-hidden="true" />
                  <span>Sign Out All Devices</span>
                </>
              )}
            </Button>

            <Button type="submit" variant="default" disabled={busy} className="w-full sm:w-auto">
              {isSubmitting ? (
                <>
                  <Spinner size="sm" label="Updating password" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <KeyRound className="size-4" aria-hidden="true" />
                  <span>Update Password &amp; Rotate Tokens</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
