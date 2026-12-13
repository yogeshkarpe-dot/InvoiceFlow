import * as React from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { PasswordRequirements } from "@/components/auth/PasswordRequirements";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";
import {
  PASSWORD_MAX_LENGTH,
  isValidResetTokenFormat,
  mapAuthErrorMessage,
  validateNewPassword,
  validatePasswordConfirmation,
} from "@/lib/authValidation";
import { resetPassword } from "@/services/authApi";

interface ResetFieldErrors {
  newPassword?: string;
  confirmPassword?: string;
}

/**
 * A-04 Reset Password screen matching approved Figma frame 30:382.
 * Captures the single-use ?token= parameter strictly in memory and scrubs it from the address bar immediately.
 */
export function ResetPasswordPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read token synchronously on initial render before stripping it from browser URL history.
  // Never persists reset secrets to localStorage, sessionStorage, or telemetry.
  const urlTokenParam = searchParams.get("token")?.trim() ?? "";
  const [capturedToken, setCapturedToken] = React.useState<string>(() => urlTokenParam);
  const [lastUrlToken, setLastUrlToken] = React.useState<string>(() => urlTokenParam);

  if (urlTokenParam && urlTokenParam !== lastUrlToken) {
    setLastUrlToken(urlTokenParam);
    setCapturedToken(urlTokenParam);
  }

  React.useEffect(() => {
    if (!searchParams.has("token")) {
      return;
    }
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("token");
    setSearchParams(nextParams, { replace: true });
  }, [searchParams, setSearchParams]);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<ResetFieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [tokenInvalidError, setTokenInvalidError] = React.useState<string | null>(null);
  const [resetCompletedMessage, setResetCompletedMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const submittingRef = React.useRef(false);

  const hasFormatValidToken = isValidResetTokenFormat(capturedToken);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || !hasFormatValidToken) {
      return;
    }

    const passwordError = validateNewPassword(newPassword);
    const confirmError = validatePasswordConfirmation(newPassword, confirmPassword);

    if (passwordError || confirmError) {
      setFieldErrors({
        newPassword: passwordError ?? undefined,
        confirmPassword: confirmError ?? undefined,
      });
      setFormError(null);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const response = await resetPassword({
        token: capturedToken,
        new_password: newPassword,
      });
      setCapturedToken("");
      setNewPassword("");
      setConfirmPassword("");
      setResetCompletedMessage(
        response.message ||
          "Your password has been updated and all prior workspace sessions were revoked.",
      );
    } catch (error) {
      const mapped = mapAuthErrorMessage(
        error,
        "Unable to update password right now. Please try again.",
      );
      if (mapped.isInvalidResetToken) {
        setCapturedToken("");
        setTokenInvalidError(mapped.message);
      } else {
        setFormError(mapped.message);
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (resetCompletedMessage) {
    return (
      <Card>
        <CardHeader className="p-6 pb-4">
          <div className="mb-2 flex size-10 items-center justify-center rounded-[var(--radius-md)] border border-status-success-border bg-status-success-bg text-status-success-fg">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
            Password updated
          </h1>
          <CardDescription>{resetCompletedMessage}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 px-6 pb-6">
          <Button asChild size="lg" className="w-full">
            <Link to="/login">
              <span>Continue to Sign In</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!hasFormatValidToken || tokenInvalidError) {
    return (
      <Card>
        <CardHeader className="p-6 pb-4">
          <div className="mb-2 flex size-10 items-center justify-center rounded-[var(--radius-md)] border border-status-danger-border bg-status-danger-bg text-status-danger-fg">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
            Reset link expired or invalid
          </h1>
          <CardDescription>
            {tokenInvalidError ??
              "This password reset link is missing, malformed, or no longer valid."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 px-6 pb-6">
          <Alert variant="destructive">
            <AlertTitle>Reset link unavailable</AlertTitle>
            <AlertDescription>
              Password reset links expire after 30 minutes and can only be used once. Request a
              fresh link to continue.
            </AlertDescription>
          </Alert>

          <Button asChild size="lg" className="w-full">
            <Link to="/forgot-password">
              <span>Request New Reset Link</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>

        <CardFooter className="justify-center border-t border-border-default bg-bg-subtle/60 px-6 py-4 rounded-b-[var(--radius-md)]">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] text-[13px] font-medium text-brand-primary hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="p-6 pb-4">
        <div className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-[var(--radius-pill)] border border-status-success-border bg-status-success-bg px-2.5 py-1 text-[11px] font-medium text-status-success-fg">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          <span>Reset link verified. Choose a new password.</span>
        </div>
        <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
          Reset Password
        </h1>
        <CardDescription>
          Choose a strong new password. All prior sessions will be revoked automatically.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-6 pb-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>Reset failed</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reset-new-password">New Password</Label>
            <PasswordInput
              id="reset-new-password"
              name="new_password"
              autoComplete="new-password"
              placeholder="Enter a strong new password"
              maxLength={PASSWORD_MAX_LENGTH}
              value={newPassword}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.newPassword)}
              aria-describedby={
                fieldErrors.newPassword
                  ? "reset-new-password-error reset-password-rules"
                  : "reset-password-rules"
              }
              onChange={(event) => {
                setNewPassword(event.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            <PasswordRequirements password={newPassword} id="reset-password-rules" />
            {fieldErrors.newPassword && (
              <p
                id="reset-new-password-error"
                role="alert"
                className="text-[12px] text-status-danger-fg"
              >
                {fieldErrors.newPassword}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm-password">Confirm New Password</Label>
            <PasswordInput
              id="reset-confirm-password"
              name="confirm_password"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              maxLength={PASSWORD_MAX_LENGTH}
              value={confirmPassword}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? "reset-confirm-password-error" : undefined
              }
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
            />
            {fieldErrors.confirmPassword && (
              <p
                id="reset-confirm-password-error"
                role="alert"
                className="text-[12px] text-status-danger-fg"
              >
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Card variant="advisory" className="p-3">
            <p className="text-[12px] leading-[17px] text-text-secondary">
              Completing this reset immediately revokes all active sessions across browsers and
              devices.
            </p>
          </Card>

          <Button type="submit" disabled={isSubmitting} size="lg" className="w-full">
            {isSubmitting ? (
              <>
                <Spinner size="sm" label="Updating password" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Update Password &amp; Revoke Prior Sessions</span>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border-default bg-bg-subtle/60 px-6 py-4 rounded-b-[var(--radius-md)]">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] text-[13px] font-medium text-brand-primary hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>
      </CardFooter>
    </Card>
  );
}
