import { Check, Circle } from "lucide-react";

import { evaluatePasswordRules } from "@/lib/authValidation";
import { cn } from "@/lib/utils";

export interface PasswordRequirementsProps {
  password: string;
  id?: string;
}

/**
 * Live password policy checklist matching backend `security.py` (8-128 chars, letter + digit).
 * Renders status badges paired with icons so color is never the sole indicator.
 */
export function PasswordRequirements({ password, id }: PasswordRequirementsProps) {
  const rules = evaluatePasswordRules(password);
  const lengthOk = rules.minLength && rules.maxLength;
  const letterAndDigitOk = rules.hasLetter && rules.hasDigit;
  const hasInput = password.length > 0;

  return (
    <div id={id} className="flex flex-wrap items-center gap-2 pt-1" aria-live="polite">
      <RequirementPill
        met={lengthOk}
        active={hasInput}
        label={rules.maxLength ? "8+ characters" : "8–128 characters"}
      />
      <RequirementPill met={letterAndDigitOk} active={hasInput} label="Letter + digit" />
    </div>
  );
}

function RequirementPill({
  met,
  active,
  label,
}: {
  met: boolean;
  active: boolean;
  label: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-[11px] leading-[16px] font-medium transition-colors",
        met
          ? "border-status-success-border bg-status-success-bg text-status-success-fg"
          : active
            ? "border-status-warning-border bg-status-warning-bg text-status-warning-fg"
            : "border-border-default bg-bg-subtle text-text-secondary",
      )}
    >
      {met ? (
        <Check className="size-3 shrink-0" aria-hidden="true" />
      ) : (
        <Circle className="size-2.5 shrink-0 opacity-75" aria-hidden="true" />
      )}
      <span>{label}</span>
    </span>
  );
}
