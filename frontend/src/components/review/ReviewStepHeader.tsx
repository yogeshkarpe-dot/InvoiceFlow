import { CheckCircle2, Info, Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { tryParseScaledDecimal } from "@/lib/decimal";
import { cn } from "@/lib/utils";
import type { InvoiceDetailResponse } from "@/types/api";

export interface ReviewStepHeaderProps {
  invoice: InvoiceDetailResponse;
  isDirty: boolean;
}

function formatConfidencePercent(rawConfidence: string | null | undefined): string | null {
  const scaled = tryParseScaledDecimal(rawConfidence, 3);
  if (scaled === null) return null;
  // Convert 0.000..1.000 (scale 3) -> exact integer tenths percent without float error
  const tenthsPercent = scaled; // 0.945 -> 945 tenths of a percent = 94.5%
  const whole = tenthsPercent / 10n;
  const frac = tenthsPercent < 0n ? -(tenthsPercent % 10n) : tenthsPercent % 10n;
  return `${whole.toString()}.${frac.toString()}%`;
}

export function ReviewStepHeader({ invoice, isDirty }: ReviewStepHeaderProps) {
  const isFinalized = invoice.status === "approved" || invoice.status === "rejected";
  const hasBlockingErrors = invoice.validation_status === "failed";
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
            isFinalized
              ? "border-status-success-border bg-status-success-bg text-status-success-fg"
              : "border-brand-soft-border bg-brand-soft-bg text-brand-primary",
          )}
        >
          <span>
            2. Verify Math &amp; Corrections{isDirty ? " (Unsaved)" : ""}
          </span>
        </span>

        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium",
            invoice.status === "approved"
              ? "border-status-success-border bg-status-success-bg text-status-success-fg"
              : invoice.status === "rejected"
                ? "border-status-danger-border bg-status-danger-bg text-status-danger-fg"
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
                : hasBlockingErrors
                  ? "Decision (Fix Errors First · Step 7.8)"
                  : "Decision (Step 7.8)"}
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
