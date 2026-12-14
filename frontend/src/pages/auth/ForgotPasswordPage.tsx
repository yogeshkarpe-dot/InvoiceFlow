import { useCapabilities } from "@/hooks/useCapabilities";
import * as React from "react";
import { ArrowLeft, MailCheck } from "lucide-react";
import { Link } from "react-router-dom";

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
import { Spinner } from "@/components/ui/spinner";
import {
  mapAuthErrorMessage,
  normalizeEmailInput,
  validateEmail,
} from "@/lib/authValidation";
import { forgotPassword } from "@/services/authApi";

/**
 * A-03 Forgot Password screen matching approved Figma frame 30:356.
 * Enforces anti-enumeration UX by presenting the same confirmation guidance regardless of account existence.
 */
export function ForgotPasswordPage() {
  const capability = useCapabilities();
  const [email, setEmail] = React.useState("");
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [submittedState, setSubmittedState] = React.useState<{
    email: string;
    serverMessage: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const submittingRef = React.useRef(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || capability.status !== "ready" || !capability.passwordRecovery) {
      return;
    }

    const validationError = validateEmail(email);
    if (validationError) {
      setEmailError(validationError);
      setFormError(null);
      return;
    }

    const normalizedEmail = normalizeEmailInput(email);
    submittingRef.current = true;
    setIsSubmitting(true);
    setEmailError(null);
    setFormError(null);

    try {
      const response = await forgotPassword({ email: normalizedEmail });
      setSubmittedState({
        email: normalizedEmail,
        serverMessage:
          response.message ||
          "If an active account exists for that email address, reset instructions have been issued.",
      });
    } catch (error) {
      const mapped = mapAuthErrorMessage(
        error,
        "Unable to submit password reset request. Please try again.",
      );
      setFormError(mapped.message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  if (capability.status !== "ready" || !capability.passwordRecovery) {
    return <Card><CardHeader><h1>Forgot password</h1><CardDescription>
      {capability.status === "loading" ? "Checking password recovery availability..." : capability.status === "unavailable" ? "Password recovery availability could not be checked. Please try again later." : "Password recovery is unavailable on this demo. You can return to sign in or explore sample invoices."}
    </CardDescription></CardHeader><CardContent><Link to="/login">Back to sign in</Link><Link to="/" className="ml-4">Try demo</Link></CardContent></Card>;
  }

  if (submittedState) {
    return (
      <Card>
        <CardHeader className="p-6 pb-4">
          <div className="mb-2 flex size-10 items-center justify-center rounded-[var(--radius-md)] border border-status-success-border bg-status-success-bg text-status-success-fg">
            <MailCheck className="size-5" aria-hidden="true" />
          </div>
          <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
            Check your inbox
          </h1>
          <CardDescription>{submittedState.serverMessage}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 px-6 pb-6">
          <Card variant="advisory" className="p-3.5">
            <p className="text-[13px] leading-[18px] text-text-primary">
              Reset instructions targeting{" "}
              <span className="font-mono text-[12px] font-medium">{submittedState.email}</span>{" "}
              remain valid for <span className="font-medium">30 minutes</span> and work only once.
            </p>
            <p className="mt-1.5 text-[12px] leading-[17px] text-text-secondary">
              For security, InvoiceFlow AI never confirms whether an email address is registered.
            </p>
          </Card>

          <div className="flex flex-col gap-2.5">
            <Button asChild size="lg" className="w-full">
              <Link to="/login">Back to Sign In</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setSubmittedState(null);
                setFormError(null);
                setEmailError(null);
              }}
            >
              Try a different email
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="p-6 pb-4">
        <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.015em] text-text-primary">
          Forgot Password
        </h1>
        <CardDescription>
          Enter your work email and we will issue single-use reset instructions if an active
          account matches.
        </CardDescription>
      </CardHeader>

      <CardContent className="px-6 pb-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <Alert variant="destructive">
              <AlertTitle>Request failed</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="forgot-email">Work Email</Label>
            <Input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="analyst@company.com"
              value={email}
              disabled={isSubmitting}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) {
                  setEmailError(null);
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            {emailError && (
              <p id="forgot-email-error" role="alert" className="text-[12px] text-status-danger-fg">
                {emailError}
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting} size="lg" className="w-full">
            {isSubmitting ? (
              <>
                <Spinner size="sm" label="Sending reset instructions" />
                <span>Sending instructions...</span>
              </>
            ) : (
              <span>Send Reset Instructions</span>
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
