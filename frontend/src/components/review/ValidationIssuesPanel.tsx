import { Clock, Copy, Lock } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import type { InvoiceDetailResponse, ValidationIssueResponse } from "@/types/api";

export interface ValidationIssuesPanelProps {
  invoice: InvoiceDetailResponse;
}

function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Unknown time";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function IssueRow({ issue }: { issue: ValidationIssueResponse }) {
  return (
    <li className="space-y-0.5 text-[12px] leading-[18px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono-tabular font-semibold">{issue.code}</span>
        <span className="text-text-secondary">({issue.field})</span>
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

export function ValidationIssuesPanel({ invoice }: ValidationIssuesPanelProps) {
  const blockingErrors = invoice.validation_issues.filter(
    (issue) => issue.severity === "error",
  );
  const warnings = invoice.validation_issues.filter(
    (issue) => issue.severity !== "error",
  );

  const hasDuplicates =
    invoice.duplicate_status === "potential_duplicate" ||
    invoice.duplicate_details.length > 0;

  return (
    <div className="space-y-3">
      {/* Terminal / Non-editable Lifecycle Banners (S-04d, S-04g, S-04f) */}
      {invoice.status === "approved" && (
        <Alert variant="success" hideIcon>
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>
            Approved &amp; Immutable
            {invoice.reviewed_by ? ` — by ${invoice.reviewed_by}` : ""} (
            {formatUtcTimestamp(invoice.reviewed_at)})
          </AlertTitle>
          <AlertDescription className="space-y-1.5">
            <p>
              Edits (PATCH), re-validation, and deletions are blocked (409 CONFLICT) to
              preserve immutable accounting audit records.
            </p>
            {invoice.review_notes && (
              <p className="rounded-[var(--radius-xs)] border border-status-success-border bg-bg-surface/80 px-2.5 py-1.5 text-[12px] text-text-primary">
                <span className="font-medium">Approval note:</span> {invoice.review_notes}
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

      {invoice.status === "rejected" && (
        <Alert variant="destructive" hideIcon>
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>
            Permanently Rejected
            {invoice.reviewed_by ? ` by ${invoice.reviewed_by}` : ""} (
            {formatUtcTimestamp(invoice.reviewed_at)})
          </AlertTitle>
          <AlertDescription className="space-y-1.5">
            <p>
              This invoice is locked and read-only (PATCH returns 409 CONFLICT) to preserve
              financial audit integrity.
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
            Structured AI extraction is currently running for this record. Fields remain read-only
            until extraction finishes or fails.
          </AlertDescription>
        </Alert>
      )}

      {invoice.status === "failed" && (
        <Alert variant="warning">
          <AlertTitle>Extraction Failed — Manual Recovery Enabled</AlertTitle>
          <AlertDescription className="space-y-1">
            <p>
              {invoice.extraction_error ??
                "Automated extraction did not finish cleanly. Enter or correct extracted fields manually below and click Save Changes to transition this invoice to Pending Review."}
            </p>
          </AlertDescription>
        </Alert>
      )}

      {/* Duplicate Detection Card (S-04b) */}
      {hasDuplicates && (
        <Alert variant="warning" hideIcon data-testid="duplicate-detection-alert">
          <Copy className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle className="flex flex-wrap items-center gap-2">
            <span>Potential Duplicate Invoice Detected</span>
            <Badge variant="warning" className="text-[10px]">
              Duplicate Check Flagged
            </Badge>
          </AlertTitle>
          <AlertDescription className="space-y-2">
            {invoice.duplicate_details.length > 0 ? (
              <ul className="space-y-2">
                {invoice.duplicate_details.map((match, idx) => (
                  <li
                    key={`${match.matched_invoice_id}-${idx}`}
                    className="rounded-[var(--radius-xs)] border border-status-warning-border/70 bg-bg-surface/80 p-2.5 text-[12px] space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-text-primary">
                        {match.signal_type} ({match.severity})
                      </span>
                      <Link
                        to={`/invoices/${match.matched_invoice_id}`}
                        className="font-medium text-brand-primary hover:underline"
                      >
                        Inspect Matched {match.matched_invoice_number ?? "Invoice"} →
                      </Link>
                    </div>
                    <p className="text-text-primary">{match.reason}</p>
                    {match.matched_vendor_name && (
                      <p className="text-text-secondary">
                        Vendor: {match.matched_vendor_name}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                This invoice matches another active record by vendor, invoice number, or
                content fingerprint. Duplicate resolution actions are reserved for Step 7.8.
              </p>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Blocking Errors */}
      {blockingErrors.length > 0 && (
        <Alert variant="destructive" data-testid="blocking-validation-alert">
          <AlertTitle>
            Blocking Validation Error{blockingErrors.length > 1 ? "s" : ""} (
            {blockingErrors.length})
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1.5 list-disc space-y-2 pl-4">
              {blockingErrors.map((issue, idx) => (
                <IssueRow key={`${issue.code}-${issue.field}-${idx}`} issue={issue} />
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Non-blocking Warnings */}
      {warnings.length > 0 && (
        <Alert variant="warning" data-testid="warning-validation-alert">
          <AlertTitle>
            Accounting Warning{warnings.length > 1 ? "s" : ""} ({warnings.length})
          </AlertTitle>
          <AlertDescription>
            <ul className="mt-1.5 list-disc space-y-2 pl-4">
              {warnings.map((issue, idx) => (
                <IssueRow key={`${issue.code}-${issue.field}-${idx}`} issue={issue} />
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Clean Validation State */}
      {blockingErrors.length === 0 &&
        warnings.length === 0 &&
        invoice.validation_status === "passed" &&
        invoice.status !== "approved" && (
          <Alert variant="success" data-testid="passed-validation-alert">
            <AlertTitle>All deterministic accounting checks passed</AlertTitle>
            <AlertDescription>
              Required fields, line-item math (±$0.02), and aggregate totals (±$0.05) reconcile cleanly.
            </AlertDescription>
          </Alert>
        )}
    </div>
  );
}
