import { CheckCircle2, Info, Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { tryParseScaledDecimal } from "@/lib/decimal";
import { cn } from "@/lib/utils";
import type { InvoiceDetailResponse } from "@/types/api";

export interface ReviewStepHeaderProps {
  invoice: InvoiceDetailResponse;
  isDirty: boolean;
  canApprove: boolean;
}

function formatConfidencePercent(rawConfidence: string | null | undefined): string | null {
  const scaled = tryParseScaledDecimal(rawConfidence, 3);
  if (scaled === null) return null;
  const tenthsPercent = scaled;
  const whole = tenthsPercent / 10n;
  const frac = tenthsPercent < 0n ? -(tenthsPercent % 10n) : tenthsPercent % 10n;
  return `${whole.toString()}.${frac.toString()}%`;
}

export function ReviewStepHeader({
  invoice,
  isDirty,
  canApprove,
}: ReviewStepHeaderProps) {
  const isFinalized = invoice.status === "approved" || invoice.status === "rejected";
  const hasBlockingErrors =
    invoice.validation_status === "failed" ||
    invoice.validation_issues.some((issue) => issue.severity === "error");
  const verificationPassed =
    !isFinalized &&
    !isDirty &&
    invoice.status === "needs_review" &&
    !hasBlockingErrors;
  const confidencePct = formatConfidencePercent(invoice.ai_confidence);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-border-warm bg-bg-advisory-warm px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-status-success-border bg-status-success-bg px-2.5 py-1 text-[12px] font-medium text-status-success-fg">
          <CheckCircle2 className="size-3.5" aria-hidden="true" />
          <span>1. Inspect Source</span>
        </span>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium",
            isFinalized || verificationPassed
              ? "border-status-success-border bg-status-success-bg text-status-success-fg"
              : "border-brand-soft-border bg-brand-soft-bg text-brand-primary",
          )}
        >
          {(isFinalized || verificationPassed) && (
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
          )}
          <span>
            2. Verify Math &amp; Duplicates{isDirty ? " (Unsaved)" : ""}
          </span>
        </span>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium",
            invoice.status === "approved"
              ? "border-status-success-border bg-status-success-bg text-status-success-fg"
              : invoice.status === "rejected"
                ? "border-status-danger-border bg-status-danger-bg text-status-danger-fg"
                : canApprove
                  ? "border-brand-soft-border bg-brand-soft-bg text-brand-primary"
                  : "border-border-default bg-bg-surface text-text-secondary",
          )}
        >
          {isFinalized && <Lock className="size-3" aria-hidden="true" />}
          <span>
            3.{" "}
            {invoice.status === "approved"
              ? "Approved (Locked)"
              : invoice.status === "rejected"
                ? "Rejected (Locked)"
                : canApprove
                  ? "Approve or Reject"
                  : isDirty
                    ? "Save Edits to Unlock Decision"
                    : hasBlockingErrors || invoice.status === "failed"
                      ? "Resolve Issues First"
                      : "Pending Extraction"}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="inline-flex items-center gap-1.5">
              <Badge
                variant={confidencePct ? "secondary" : "outline"}
                className="font-mono-tabular gap-1 text-[11px]"
              >
                <Info className="size-3" aria-hidden="true" />
                <span>
                  {confidencePct
                    ? `AI Confidence: ${confidencePct}`
                    : "AI Confidence: Unavailable"}
                </span>
              </Badge>
            </div>
          </TooltipTrigger>
          <TooltipContent className="max-w-[260px]">
            {confidencePct
              ? "Document-level extraction confidence reported by AI. Field-level confidence is not provided, and AI confidence does not guarantee accounting accuracy."
              : "No reliable model confidence score was recorded for this invoice."}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
