import * as React from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/contexts/auth-context";
import {
  FULL_NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  mapAuthErrorMessage,
  normalizeEmailInput,
  normalizeFullNameInput,
  validateEmail,
  validateFullName,
  validateNewPassword,
  validatePasswordConfirmation,
} from "@/lib/authValidation";
import { sanitizeNextPath } from "@/lib/navigation";
import { registerAccount } from "@/services/authApi";

interface RegisterFieldErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

/**
 * A-02 Create Account screen matching approved Figma frame 30:308 and mobile R-05 (30:486).
 * Validates OWASP Argon2id password rules client-side and activates the authenticated workspace on 201.
 */
export function RegisterPage() {
  const { applyAuthBundle } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawNext = searchParams.get("next");
  const safeNext = sanitizeNextPath(rawNext);
  const nextQuerySuffix = rawNext && safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : "";

  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<RegisterFieldErrors>({});
  const [formError, setFormError] = React.useState<{
    message: string;
    isDuplicateEmail: boolean;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const submittingRef = React.useRef(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const fullNameError = validateFullName(fullName);
    const emailError = validateEmail(email);
    const passwordError = validateNewPassword(password);
    const confirmPasswordError = validatePasswordConfirmation(password, confirmPassword);

    if (fullNameError || emailError || passwordError || confirmPasswordError) {
      setFieldErrors({
        fullName: fullNameError ?? undefined,
        email: emailError ?? undefined,
        password: passwordError ?? undefined,
        confirmPassword: confirmPasswordError ?? undefined,
      });
      setFormError(null);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const bundle = await registerAccount({
        full_name: normalizeFullNameInput(fullName),
        email: normalizeEmailInput(email),
        password,
      });
      applyAuthBundle(bundle);
      setPassword("");
      setConfirmPassword("");
      navigate(safeNext, { replace: true });
    } catch (error) {
      const mapped = mapAuthErrorMessage(
        error,
        "Unable to create your workspace right now. Please try again.",
      );
      setFormError({
        message: mapped.message,
        isDuplicateEmail: mapped.isDuplicateEmail,
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="p-6 pb-4">
        <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
          Create Account
        </h1>
        <CardDescription>
          Provision your isolated private workspace with Gemini extraction and persistent audit logs.
          New accounts start empty — synthetic Public Demo invoices stay in the demo sandbox.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-6 pb-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>Registration failed</AlertTitle>
              <AlertDescription className="space-y-2">
                <p>{formError.message}</p>
                {formError.isDuplicateEmail && (
                  <div className="flex flex-wrap gap-3 text-[12px] font-medium">
                    <Link
                      to={`/login${nextQuerySuffix}`}
                      className="underline hover:opacity-80"
                    >
                      Sign in instead
                    </Link>
                    <Link to="/forgot-password" className="underline hover:opacity-80">
                      Reset password
                    </Link>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="register-full-name">Full Name</Label>
            <Input
              id="register-full-name"
              name="full_name"
              type="text"
              autoComplete="name"
              placeholder="Maya Patel"
              maxLength={FULL_NAME_MAX_LENGTH}
              value={fullName}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={fieldErrors.fullName ? "register-full-name-error" : undefined}
              onChange={(event) => {
                setFullName(event.target.value);
                if (fieldErrors.fullName) {
                  setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            {fieldErrors.fullName && (
              <p
                id="register-full-name-error"
                role="alert"
                className="text-[12px] text-status-danger-fg"
              >
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email">Work Email</Label>
            <Input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="analyst@company.com"
              value={email}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "register-email-error" : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            {fieldErrors.email && (
              <p
                id="register-email-error"
                role="alert"
                className="text-[12px] text-status-danger-fg"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-password">Password</Label>
            <PasswordInput
              id="register-password"
              name="password"
              autoComplete="new-password"
              placeholder="Create a strong password"
              maxLength={PASSWORD_MAX_LENGTH}
              value={password}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password
                  ? "register-password-error register-password-rules"
                  : "register-password-rules"
              }
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            <PasswordRequirements password={password} id="register-password-rules" />
            {fieldErrors.password && (
              <p
                id="register-password-error"
                role="alert"
                className="text-[12px] text-status-danger-fg"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-confirm-password">Confirm Password</Label>
            <PasswordInput
              id="register-confirm-password"
              name="confirm_password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              maxLength={PASSWORD_MAX_LENGTH}
              value={confirmPassword}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword ? "register-confirm-password-error" : undefined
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
                id="register-confirm-password-error"
                role="alert"
                className="text-[12px] text-status-danger-fg"
              >
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting} size="lg" className="w-full">
            {isSubmitting ? (
              <>
                <Spinner size="sm" label="Creating private workspace" />
                <span>Creating workspace...</span>
              </>
            ) : (
              <span>Create Private Workspace</span>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border-default bg-bg-subtle/60 px-6 py-4 rounded-b-[var(--radius-md)]">
        <p className="text-center text-[13px] text-text-secondary">
          Already have an account?{" "}
          <Link
            to={`/login${nextQuerySuffix}`}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] font-medium text-brand-primary hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
