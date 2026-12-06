import * as React from "react";
import { ArrowRight } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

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
  mapAuthErrorMessage,
  normalizeEmailInput,
  validateEmail,
  validateLoginPassword,
} from "@/lib/authValidation";
import { sanitizeNextPath } from "@/lib/navigation";
import { loginAccount } from "@/services/authApi";

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

/**
 * A-01 Sign In screen matching approved Figma frame 30:271 and mobile R-05 (30:486).
 * Authenticates via Argon2id credentials, stores PyJWT strictly in memory, and preserves safe ?next redirects.
 */
export function LoginPage() {
  const { applyAuthBundle } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawNext = searchParams.get("next");
  const safeNext = sanitizeNextPath(rawNext);
  const nextQuerySuffix = rawNext && safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : "";

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<LoginFieldErrors>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const submittingRef = React.useRef(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const emailError = validateEmail(email);
    const passwordError = validateLoginPassword(password);

    if (emailError || passwordError) {
      setFieldErrors({
        email: emailError ?? undefined,
        password: passwordError ?? undefined,
      });
      setFormError(null);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const bundle = await loginAccount({
        email: normalizeEmailInput(email),
        password,
      });
      applyAuthBundle(bundle);
      setPassword("");
      navigate(safeNext, { replace: true });
    } catch (error) {
      const mapped = mapAuthErrorMessage(
        error,
        "Unable to sign in right now. Please try again.",
      );
      setFormError(mapped.message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="p-6 pb-4">
        <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
          Sign In
        </h1>
        <CardDescription>
          Access your isolated workspace, Gemini extraction queue, and persistent audit ledger.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-6 pb-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>Sign-in failed</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="login-email">Work Email</Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="analyst@company.com"
              value={email}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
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
              <p id="login-email-error" role="alert" className="text-[12px] text-status-danger-fg">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                to="/forgot-password"
                className="rounded-[var(--radius-sm)] text-[12px] font-medium text-brand-primary hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "login-password-error" : "login-session-hint"
              }
              onChange={(event) => {
                setPassword(event.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            {fieldErrors.password ? (
              <p id="login-password-error" role="alert" className="text-[12px] text-status-danger-fg">
                {fieldErrors.password}
              </p>
            ) : (
              <p id="login-session-hint" className="text-[12px] leading-[16px] text-text-muted">
                Session expires in 15m (auto-refreshes up to 7d via HttpOnly cookie).
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting} size="lg" className="w-full">
            {isSubmitting ? (
              <>
                <Spinner size="sm" label="Signing in" />
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In to Workspace</span>
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center border-t border-border-default bg-bg-subtle/60 px-6 py-4 rounded-b-[var(--radius-md)]">
        <p className="text-center text-[13px] text-text-secondary">
          Don&apos;t have an account?{" "}
          <Link
            to={`/register${nextQuerySuffix}`}
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] font-medium text-brand-primary hover:text-brand-hover hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
          >
            <span>Create free account</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
