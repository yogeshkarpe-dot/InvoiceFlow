import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Clock,
  Lock,
} from "lucide-react";

import { DuplicateComparisonPanel } from "@/components/review/DuplicateComparisonPanel";
import { StatusBadge } from "@/components/ui/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  resolveValidationFieldTarget,
  summarizeValidationIssues,
  type ApprovalEligibilityResult,
} from "@/lib/invoiceWorkflow";
import type {
  InvoiceDetailResponse,
  ValidationIssueResponse,
  WorkspaceMode,
} from "@/types/api";

export interface ValidationIssuesPanelProps {
  invoice: InvoiceDetailResponse;
  mode: WorkspaceMode;
  isDirty: boolean;
  isEditable: boolean;
  approvalEligibility: ApprovalEligibilityResult;
  onJumpToField: (field: string) => void;
  onOpenApprove: () => void;
  onOpenReject: () => void;
}

function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Unknown time";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function IssueRow({
  issue,
  canNavigate,
  onJumpToField,
}: {
  issue: ValidationIssueResponse;
  canNavigate: boolean;
  onJumpToField: (field: string) => void;
}) {
  const target = resolveValidationFieldTarget(issue.field);
  const hasDomTarget = Boolean(target.domId || target.dataAttrField);
  const isError = issue.severity === "error";

  return (
    <li className="rounded-[var(--radius-xs)] border border-border-default/70 bg-bg-surface/85 px-2.5 py-2 space-y-1 text-[12px] leading-[18px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant={isError ? "destructive" : "warning"} className="text-[10px]">
            {isError ? "Blocking Error" : "Warning"}
          </Badge>
          <span className="font-mono-tabular font-semibold text-text-primary">
            {issue.code}
          </span>
          <span className="text-text-secondary">• {target.label}</span>
        </div>

        {canNavigate && hasDomTarget && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onJumpToField(issue.field)}
            className="h-6 px-2 text-[11px] text-brand-primary"
          >
            <span>Go to field</span>
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </Button>
        )}
      </div>

      <p className="text-text-primary">{issue.message}</p>

      {(issue.expected !== null || issue.actual !== null || issue.difference !== null) && (
        <p className="font-mono-tabular text-[11px] text-text-secondary">
          {issue.expected !== null && <span>Expected: {issue.expected}</span>}
          {issue.actual !== null && <span> • Actual: {issue.actual}</span>}
          {issue.difference !== null && <span> • Diff: {issue.difference}</span>}
        </p>
      )}
    </li>
  );
}

export function ValidationIssuesPanel({
  invoice,
  mode,
  isDirty,
  isEditable,
  approvalEligibility,
  onJumpToField,
  onOpenApprove,
  onOpenReject,
}: ValidationIssuesPanelProps) {
  const summary = summarizeValidationIssues(invoice);
  const hasDuplicates =
    invoice.duplicate_status === "potential_duplicate" ||
    invoice.duplicate_details.length > 0;

  return (
    <div className="space-y-3" data-testid="validation-summary-panel">
      {/* Authoritative Backend Validation Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle px-3 py-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-text-primary">Validation Summary:</span>
          <StatusBadge domain="validation" value={invoice.validation_status} />
          <span
            className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-text-secondary"
            data-testid="validation-counts-summary"
          >
            <AlertCircle className="size-3.5 text-status-danger-fg" aria-hidden="true" />
            <span>Blocking Errors: {summary.blockingCount}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-text-secondary">
            <AlertTriangle className="size-3.5 text-status-warning-fg" aria-hidden="true" />
            <span>Warnings: {summary.warningCount}</span>
          </span>
        </div>

        <span className="text-[11px] text-text-secondary">
          {isDirty
            ? "Draft modified — server check runs on Save Changes"
            : summary.isPassedClean
              ? "Server checks passed"
              : "Authoritative backend evaluation"}
        </span>
      </div>

      {/* Terminal / Non-editable Lifecycle Banners (S-04d, S-04g, S-04f) */}
      {invoice.status === "approved" && (
        <Alert variant="success" hideIcon data-testid="approved-terminal-banner">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>
            Approved &amp; Immutable
            {invoice.reviewed_by ? ` — by ${invoice.reviewed_by}` : ""} (
            {formatUtcTimestamp(invoice.reviewed_at)})
          </AlertTitle>
          <AlertDescription className="space-y-1.5">
            <p>
              Edits (PATCH), re-validation, rejection, and deletions are blocked (409
              CONFLICT) to preserve immutable accounting audit records.
            </p>
            {invoice.review_notes && (
              <p className="rounded-[var(--radius-xs)] border border-status-success-border bg-bg-surface/80 px-2.5 py-1.5 text-[12px] text-text-primary">
                <span className="font-medium">Approval note / justification:</span>{" "}
                {invoice.review_notes}
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

      {invoice.status === "rejected" && (
        <Alert variant="destructive" hideIcon data-testid="rejected-terminal-banner">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>
            Permanently Rejected
            {invoice.reviewed_by ? ` by ${invoice.reviewed_by}` : ""} (
            {formatUtcTimestamp(invoice.reviewed_at)})
          </AlertTitle>
          <AlertDescription className="space-y-1.5">
            <p>
              This invoice is locked and read-only (409 CONFLICT). Extracted metadata, line
              items, and audit history remain preserved.
            </p>
            {invoice.rejection_reason && (
              <p className="font-mono-tabular rounded-[var(--radius-xs)] border border-status-danger-border bg-bg-surface/90 px-2.5 py-1.5 text-[12px] text-text-primary">
                Rejection Reason: {invoice.rejection_reason}
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

      {(invoice.status === "uploaded" || invoice.status === "extracting") && (
        <Alert variant="info" hideIcon>
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>Extraction In Progress ({invoice.status_label})</AlertTitle>
          <AlertDescription>
            Structured AI extraction is currently running for this record. Edits, approvals,
            and rejections unlock once extraction settles.
          </AlertDescription>
        </Alert>
      )}

      {invoice.status === "failed" && (
        <Alert variant="warning">
          <AlertTitle>Extraction Failed — Recovery or Rejection Allowed</AlertTitle>
          <AlertDescription className="space-y-1">
            <p>
              {invoice.extraction_error ??
                "Automated extraction did not finish cleanly. Enter or correct extracted fields below and click Save Changes to move to Pending Review before approving, or reject the invoice."}
            </p>
          </AlertDescription>
        </Alert>
      )}

      {/* Duplicate Detection & Side-by-Side Candidate Comparison Card (S-04b) */}
      {hasDuplicates && (
        <DuplicateComparisonPanel
          invoice={invoice}
          mode={mode}
          canApproveWithOverride={
            approvalEligibility.canApprove && approvalEligibility.requiresDuplicateOverride
          }
          approveBlockedReason={approvalEligibility.blockReason}
          canReject={approvalEligibility.canReject}
          onOpenOverrideApprove={onOpenApprove}
          onOpenConfirmDuplicateReject={onOpenReject}
        />
      )}

      {/* Blocking Validation Errors */}
      {summary.blockingErrors.length > 0 && (
        <Alert variant="destructive" data-testid="blocking-validation-alert">
          <AlertTitle>
            Blocking Validation Error{summary.blockingErrors.length > 1 ? "s" : ""} (
            {summary.blockingErrors.length})
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1.5 space-y-2">
              {summary.blockingErrors.map((issue, idx) => (
                <IssueRow
                  key={`${issue.code}-${issue.field}-${idx}`}
                  issue={issue}
                  canNavigate={isEditable}
                  onJumpToField={onJumpToField}
                />
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Non-blocking Warnings */}
      {summary.warnings.length > 0 && (
        <Alert variant="warning" data-testid="warning-validation-alert">
          <AlertTitle>
            Non-Blocking Warning{summary.warnings.length > 1 ? "s" : ""} (
            {summary.warnings.length})
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1.5 space-y-2">
              {summary.warnings.map((issue, idx) => (
                <IssueRow
                  key={`${issue.code}-${issue.field}-${idx}`}
                  issue={issue}
                  canNavigate={isEditable}
                  onJumpToField={onJumpToField}
                />
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Clean Ready State (S-04e) */}
      {summary.isPassedClean && invoice.status === "needs_review" && (
        <Alert
          variant="success"
          data-testid="passed-validation-alert"
        >
          <AlertTitle>All deterministic accounting checks passed</AlertTitle>
          <AlertDescription>
            Required fields, line-item math (±$0.02), and aggregate totals (±$0.05) reconcile
            cleanly.{" "}
            {isDirty
              ? "Save Changes so the server revalidates your latest edits before approval."
              : hasDuplicates
                ? "Resolve the duplicate flag above before approving."
                : "Explicit reviewer confirmation is still required to approve."}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
