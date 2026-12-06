import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ValidationIssueResponse } from "@/types/api";

export interface LedgerInputFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  wasOriginallyNull?: boolean;
  required?: boolean;
  readOnly?: boolean;
  type?: "text" | "email" | "date";
  multiline?: boolean;
  mono?: boolean;
  maxLength?: number;
  clientError?: string;
  backendIssues?: ValidationIssueResponse[];
  nullCaption?: string;
  placeholder?: string;
}

export function LedgerInputField({
  id,
  label,
  value,
  onChange,
  wasOriginallyNull = false,
  required = false,
  readOnly = false,
  type = "text",
  multiline = false,
  mono = false,
  maxLength,
  clientError,
  backendIssues = [],
  nullCaption = "Null from extraction (preserved, not 0.00)",
  placeholder,
}: LedgerInputFieldProps) {
  const isEmptyNullState = value.trim().length === 0;
  const showDashedNullStyle = wasOriginallyNull && isEmptyNullState && !clientError;

  const hasBlockingBackend = backendIssues.some((i) => i.severity === "error");
  const hasWarningBackend = backendIssues.some((i) => i.severity !== "error");
  const hasError = Boolean(clientError || hasBlockingBackend);
  const describedById = `${id}-hint`;

  const resolvedPlaceholder =
    placeholder ?? (isEmptyNullState ? "Not detected (null)" : undefined);

  const sharedInputClass = cn(
    mono && "font-mono-tabular",
    showDashedNullStyle &&
      "border-dashed border-status-warning-border bg-status-warning-bg/45 text-text-primary placeholder:text-status-warning-fg/90",
    hasError &&
      !clientError &&
      "border-status-danger-fg bg-status-danger-bg/45 text-status-danger-fg focus-visible:border-status-danger-fg",
    hasWarningBackend &&
      !hasError &&
      "border-status-warning-border bg-status-warning-bg/35",
    readOnly && "bg-bg-muted/80 text-text-secondary cursor-default",
  );

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={id}
          className="text-[12px] leading-[16px] font-medium text-text-secondary"
        >
          {label}
          {required && <span className="ml-0.5 text-status-danger-fg">*</span>}
        </Label>
        {isEmptyNullState && wasOriginallyNull && (
          <span className="rounded bg-status-warning-bg px-1.5 py-0.5 text-[10px] font-medium text-status-warning-fg">
            null
          </span>
        )}
      </div>

      {multiline ? (
        <Textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          disabled={readOnly}
          maxLength={maxLength}
          placeholder={resolvedPlaceholder}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby={describedById}
          rows={2}
          className={cn("min-h-[68px] text-[13px]", sharedInputClass)}
        />
      ) : (
        <Input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          readOnly={readOnly}
          disabled={readOnly}
          maxLength={maxLength}
          placeholder={resolvedPlaceholder}
          aria-invalid={hasError ? "true" : undefined}
          aria-describedby={describedById}
          className={cn("h-9 text-[13px]", sharedInputClass)}
        />
      )}

      <div id={describedById} className="min-h-[14px] space-y-0.5">
        {clientError && (
          <p className="text-[11px] leading-[15px] font-medium text-status-danger-fg">
            {clientError}
          </p>
        )}

        {!clientError &&
          backendIssues.map((issue, idx) => (
            <p
              key={`${issue.code}-${idx}`}
              className={cn(
                "text-[11px] leading-[15px]",
                issue.severity === "error"
                  ? "font-medium text-status-danger-fg"
                  : "text-status-warning-fg",
              )}
            >
              <span className="font-mono-tabular font-semibold">{issue.code}:</span>{" "}
              {issue.expected ? `Expected ${issue.expected} — ` : ""}
              {issue.message}
            </p>
          ))}

        {!clientError &&
          backendIssues.length === 0 &&
          showDashedNullStyle && (
            <p className="text-[11px] leading-[15px] text-status-warning-fg">
              {nullCaption}
            </p>
          )}
      </div>
    </div>
  );
}
