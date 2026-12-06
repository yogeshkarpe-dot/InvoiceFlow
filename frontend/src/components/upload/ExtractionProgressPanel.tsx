import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import type {
  ExtractionErrorInfo,
  ExtractionWorkflowStage,
} from "@/hooks/useInvoiceExtraction";
import { formatCurrency, formatNullableField } from "@/lib/decimal";
import { detectFriendlyFileType, formatFileSize } from "@/lib/uploadValidation";
import { cn } from "@/lib/utils";
import type {
  DemoSampleSummary,
  DuplicateStatus,
  ExtractionResponse,
  InvoiceSummaryItem,
  WorkspaceMode,
} from "@/types/api";

export interface ExtractionProgressPanelProps {
  mode: WorkspaceMode;
  stage: ExtractionWorkflowStage;
  selectedFile: File | null;
  activeSample: DemoSampleSummary | null;
  uploadPercent: number | null;
  isSlowWake: boolean;
  isBusy: boolean;
  result: ExtractionResponse | null;
  effectiveDemoDuplicateStatus: DuplicateStatus | null;
  reconciledInvoice: InvoiceSummaryItem | null;
  errorInfo: ExtractionErrorInfo | null;
  onCancel: () => void;
  onRetry: () => void;
  onBackToDropzone: () => void;
  onProcessAnother: () => void;
  onOpenReview: (invoiceId: string) => void;
  onCloseModal: () => void;
}

interface StepRowProps {
  status: "done" | "active" | "pending" | "error";
  label: string;
  children?: React.ReactNode;
}

function ExtractionStepRow({ status, label, children }: StepRowProps) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-sm)] border px-4 py-3 text-[13px] leading-[19px] transition-colors",
        status === "done" && "border-border-default bg-bg-subtle text-status-success-fg",
        status === "active" && "border-brand-soft-border bg-bg-surface text-brand-primary",
        status === "pending" && "border-border-default bg-bg-subtle/60 text-text-secondary",
        status === "error" && "border-status-danger-border bg-status-danger-bg/60 text-status-danger-fg",
      )}
    >
      <div className="flex items-start gap-2.5">
        {status === "done" && (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-success-fg" aria-hidden="true" />
        )}
        {status === "active" && (
          <Loader2
            className="mt-0.5 size-4 shrink-0 animate-spin text-brand-primary"
            aria-hidden="true"
          />
        )}
        {status === "pending" && (
          <Circle className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden="true" />
        )}
        {status === "error" && (
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-status-danger-fg" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-medium">{label}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function ExtractionProgressPanel({
  mode,
  stage,
  selectedFile,
  activeSample,
  uploadPercent,
  isSlowWake,
  isBusy,
  result,
  effectiveDemoDuplicateStatus,
  reconciledInvoice,
  errorInfo,
  onCancel,
  onRetry,
  onBackToDropzone,
  onProcessAnother,
  onOpenReview,
  onCloseModal,
}: ExtractionProgressPanelProps) {
  const isDemoSampleRun = Boolean(activeSample && mode === "demo");
  const effectiveDuplicate: DuplicateStatus = result
    ? (effectiveDemoDuplicateStatus ?? result.duplicate_status)
    : "none";

  const sourceDescription = isDemoSampleRun && activeSample
    ? `Synthetic fixture: ${activeSample.filename}`
    : selectedFile
      ? `${detectFriendlyFileType(selectedFile)} (${formatFileSize(selectedFile.size)})`
      : "Invoice document";

  const containerDone =
    stage === "extracting" ||
    stage === "reconciling" ||
    stage === "succeeded" ||
    (stage === "failed" &&
      Boolean(errorInfo) &&
      errorInfo?.code !== "PAYLOAD_TOO_LARGE" &&
      errorInfo?.code !== "UNSUPPORTED_MEDIA_TYPE" &&
      errorInfo?.code !== "PDF_ENCRYPTED" &&
      errorInfo?.code !== "PDF_PAGE_LIMIT_EXCEEDED");

  const step1Status: StepRowProps["status"] =
    stage === "uploading"
      ? "active"
      : containerDone
        ? "done"
        : "error";

  const step2Status: StepRowProps["status"] =
    stage === "uploading"
      ? "pending"
      : stage === "extracting" || stage === "reconciling"
        ? "active"
        : stage === "succeeded"
          ? "done"
          : containerDone
            ? "error"
            : "pending";

  const step3Status: StepRowProps["status"] =
    stage === "succeeded" ? "done" : "pending";

  const headingText =
    stage === "succeeded"
      ? "Invoice Extracted — Ready for Review"
      : stage === "failed"
        ? "Extraction Stopped — Action Required"
        : stage === "reconciling"
          ? "Verifying Server Persistence..."
          : "Extracting Invoice Data...";

  const pageCountNote =
    result?.metadata.page_count != null
      ? ` • ${result.metadata.page_count} page${result.metadata.page_count === 1 ? "" : "s"}`
      : "";

  const step1Label =
    stage === "uploading"
      ? `Step 1: Uploading ${sourceDescription}${uploadPercent !== null ? ` (${uploadPercent}%)` : "..."}`
      : step1Status === "done"
        ? `Step 1: Verified ${result ? `${result.metadata.original_filename} (${formatFileSize(result.metadata.file_size_bytes)}${pageCountNote})` : sourceDescription} & SHA-256 hash`
        : `Step 1: Document check failed for ${sourceDescription}`;

  const step2Label =
    stage === "uploading"
      ? "Step 2: Waiting for upload to finish before AI extraction"
      : stage === "extracting"
        ? isDemoSampleRun
          ? "Step 2: Replaying documented DemoExtractionProvider fixture..."
          : "Step 2: Running Gemini 2.5 Flash Pydantic JSON schema extraction..."
        : stage === "reconciling"
          ? "Step 2: Request interrupted — checking workspace ledger for newly saved invoice..."
          : stage === "succeeded" && result
            ? `Step 2: Structured JSON completed via ${result.metadata.model} (${result.metadata.prompt_version})`
            : errorInfo
              ? `Step 2: Failed (${errorInfo.code})`
              : "Step 2: Extraction incomplete";

  const step3Label =
    stage === "succeeded" && result
      ? result.validation_status === "passed" && effectiveDuplicate === "none"
        ? "Step 3: Deterministic Python Decimal math & duplicate checks passed"
        : "Step 3: Deterministic checks completed — review flagged math or duplicate alerts"
      : "Step 3: Waiting for deterministic Python math & duplicate validation";

  return (
    <div className="space-y-4" aria-live="polite">
      <div className="space-y-1">
        <h3 className="text-[17px] leading-[24px] font-semibold text-text-primary">
          {headingText}
        </h3>
        <p className="text-[13px] text-text-secondary">
          {isDemoSampleRun && activeSample
            ? `${activeSample.title} (${activeSample.filename})`
            : selectedFile?.name ?? "Uploaded document"}
        </p>
      </div>

      <div className="space-y-2.5">
        <ExtractionStepRow status={step1Status} label={step1Label}>
          {stage === "uploading" && (
            <div className="space-y-1">
              <div
                role="progressbar"
                aria-label="Invoice file upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={uploadPercent ?? undefined}
                className="h-2 w-full overflow-hidden rounded-full bg-bg-muted"
              >
                <div
                  className={cn(
                    "h-full rounded-full bg-brand-primary transition-[width] duration-150",
                    uploadPercent === null && "w-1/2 animate-pulse",
                  )}
                  style={uploadPercent !== null ? { width: `${uploadPercent}%` } : undefined}
                />
              </div>
              <p className="font-mono-tabular text-[11px] text-text-secondary">
                {uploadPercent !== null ? `${uploadPercent}% uploaded` : "Uploading multipart payload..."}
              </p>
            </div>
          )}
        </ExtractionStepRow>

        <ExtractionStepRow status={step2Status} label={step2Label}>
          {(stage === "extracting" || stage === "reconciling") && (
            <div
              role="progressbar"
              aria-label="Structured AI extraction in progress"
              className="h-1.5 w-full overflow-hidden rounded-full bg-bg-muted"
            >
              <div className="h-full w-2/3 animate-pulse rounded-full bg-brand-primary" />
            </div>
          )}
        </ExtractionStepRow>

        <ExtractionStepRow status={step3Status} label={step3Label} />
      </div>

      {isBusy && isSlowWake && (
        <Alert variant="info">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>Waking backend service...</AlertTitle>
          <AlertDescription>
            The free-tier backend may take 15–30 seconds on cold start before returning structured
            results. Keep this window open.
          </AlertDescription>
        </Alert>
      )}

      {isBusy && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[12px] text-text-secondary">
            Modal close is paused while processing so results are not lost mid-flight.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel Upload
          </Button>
        </div>
      )}

      {stage === "succeeded" && result && (
        <div className="space-y-4">
          <div className="rounded-[var(--radius-md)] border border-border-default bg-bg-subtle/60 p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[15px] font-semibold text-text-primary">
                  {formatNullableField(result.extracted_data.vendor_name)}
                </p>
                <p className="font-mono-tabular text-[12px] text-text-secondary">
                  Invoice #{formatNullableField(result.extracted_data.invoice_number)} •{" "}
                  {result.extracted_data.line_items.length} line item
                  {result.extracted_data.line_items.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-tabular text-[16px] font-semibold text-text-primary">
                  {formatCurrency(
                    result.extracted_data.total_amount,
                    result.extracted_data.currency,
                  )}
                </p>
                <p className="text-[11px] text-text-secondary">
                  AI confidence:{" "}
                  <span className="font-mono-tabular">
                    {formatNullableField(result.extracted_data.ai_confidence)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge domain="invoice" value={result.status} />
              <StatusBadge domain="validation" value={result.validation_status} />
              <StatusBadge domain="duplicate" value={effectiveDuplicate} />
            </div>

            {(result.validation_issues.length > 0 ||
              result.duplicate_details.length > 0 ||
              effectiveDuplicate === "potential_duplicate") && (
              <div className="space-y-1.5 border-t border-border-default pt-2.5 text-[12px] text-text-secondary">
                {result.validation_issues.slice(0, 3).map((issue, idx) => (
                  <p key={`${issue.code}-${idx}`} className="flex items-start gap-1.5">
                    <AlertTriangle
                      className="mt-0.5 size-3.5 shrink-0 text-status-warning-fg"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="font-mono-tabular font-semibold text-text-primary">
                        {issue.code}:
                      </span>{" "}
                      {issue.message}
                    </span>
                  </p>
                ))}
                {(result.duplicate_details.length > 0 ||
                  effectiveDuplicate === "potential_duplicate") && (
                  <p className="flex items-start gap-1.5 text-status-warning-fg">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {result.duplicate_details[0]?.reason ??
                        "Matching vendor and invoice number detected in your active session. Inspect in Review before any decision."}
                    </span>
                  </p>
                )}
              </div>
            )}

            {mode === "user" && !result.metadata.persisted_original_file && (
              <p className="text-[11px] text-text-secondary">
                Note: Original uploaded bytes are not stored on disk; an ephemeral in-memory preview
                remains ready for immediate review in this tab until sign-out.
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={onProcessAnother}>
                Process Another
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={onCloseModal}>
                Close
              </Button>
            </div>
            <Button
              type="button"
              variant="default"
              onClick={() => onOpenReview(result.invoice_id)}
            >
              Review Invoice →
            </Button>
          </div>
        </div>
      )}

      {stage === "failed" && errorInfo && (
        <div className="space-y-4">
          <Alert
            variant={
              errorInfo.isAuthExpired || errorInfo.isConflict ? "warning" : "destructive"
            }
          >
            <AlertTitle>{errorInfo.code}</AlertTitle>
            <AlertDescription className="space-y-1.5">
              <p>{errorInfo.message}</p>
              {errorInfo.reconciliationNote && (
                <p className="font-medium text-text-primary">{errorInfo.reconciliationNote}</p>
              )}
            </AlertDescription>
          </Alert>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onBackToDropzone}>
              Back to File Selection
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              {reconciledInvoice && (
                <Button
                  type="button"
                  variant="default"
                  size="sm"
                  onClick={() => onOpenReview(reconciledInvoice.id)}
                >
                  Open Existing Review →
                </Button>
              )}

              {errorInfo.isAuthExpired && (
                <Button asChild variant="default" size="sm">
                  <Link to="/login" onClick={onCloseModal}>
                    Sign In to Workspace →
                  </Link>
                </Button>
              )}

              {errorInfo.isConflict && !reconciledInvoice && (
                <Button asChild variant="default" size="sm">
                  <Link to="/invoices" onClick={onCloseModal}>
                    Open Invoices Ledger →
                  </Link>
                </Button>
              )}

              {errorInfo.isRetryable && !reconciledInvoice && (
                <Button type="button" variant="default" size="sm" onClick={onRetry}>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Retry Extraction</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
