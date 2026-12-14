import { activitySummary } from "@/lib/productMessages";
import * as React from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CopyCheck,
  FileEdit,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import {
  extractChangedFieldsRows,
  formatAuditTimestamp,
  getAuditActorLabel,
  getAuditEventBadgeMeta,
  redactSensitiveMetadata,
  resolveAuditInvoiceLabel,
} from "@/lib/auditLog";
import { cn } from "@/lib/utils";
import type { AuditEventResponse } from "@/types/api";

export interface AuditEventCardProps {
  event: AuditEventResponse;
  showInvoiceLink?: boolean;
}

function renderEventIcon(eventType: string) {
  const baseClass = "size-3.5 shrink-0";
  switch (eventType) {
    case "invoice.approved":
      return <CheckCircle2 className={cn(baseClass, "text-status-success-fg")} aria-hidden="true" />;
    case "invoice.rejected":
      return <Ban className={cn(baseClass, "text-status-danger-fg")} aria-hidden="true" />;
    case "invoice.duplicate_detected":
      return <CopyCheck className={cn(baseClass, "text-status-warning-fg")} aria-hidden="true" />;
    case "invoice.validated":
      return <ShieldAlert className={cn(baseClass, "text-brand-primary")} aria-hidden="true" />;
    case "invoice.updated":
      return <FileEdit className={cn(baseClass, "text-text-secondary")} aria-hidden="true" />;
    case "invoice.deleted":
      return <Trash2 className={cn(baseClass, "text-status-danger-fg")} aria-hidden="true" />;
    case "invoice.uploaded":
      return <UploadCloud className={cn(baseClass, "text-text-secondary")} aria-hidden="true" />;
    case "invoice.extracted":
      return <Sparkles className={cn(baseClass, "text-brand-primary")} aria-hidden="true" />;
    default:
      return <Clock className={cn(baseClass, "text-text-muted")} aria-hidden="true" />;
  }
}

/**
 * Shared append-only audit entry card used cleanly across both S-04 Workbench Audit Tab
 * and S-05 Activity (/audit), matching Figma S-05 layout and structured diff rules.
 */
export function AuditEventCard({
  event,
  showInvoiceLink = true,
}: AuditEventCardProps) {
  const [detailsExpanded, setDetailsExpanded] = React.useState(false);

  const safeMeta = React.useMemo(
    () =>
      (redactSensitiveMetadata(event.metadata_json ?? {}) ?? {}) as Record<
        string,
        unknown
      >,
    [event.metadata_json],
  );
  const changedRows = React.useMemo(
    () => extractChangedFieldsRows(safeMeta),
    [safeMeta],
  );
  const badgeMeta = getAuditEventBadgeMeta(event.event_type);
  const invoiceLabel = resolveAuditInvoiceLabel(event);
  const isDeletedEvent = event.event_type === "invoice.deleted";
  const actorLabel = event.actor_type === "system" ? "Automatic check"
    : event.actor_type === "demo_visitor" ? "Demo visitor"
    : event.actor_type === "demo_seed" ? "Demo setup"
    : event.actor_label || getAuditActorLabel(event.actor_type);
  const canNavigateToInvoice =
    showInvoiceLink && Boolean(event.invoice_id) && !isDeletedEvent;

  const rejectionReason =
    typeof safeMeta.rejection_reason === "string" && safeMeta.rejection_reason.trim()
      ? safeMeta.rejection_reason.trim()
      : null;
  const overrideReason =
    typeof safeMeta.duplicate_override_reason === "string" &&
    safeMeta.duplicate_override_reason.trim()
      ? safeMeta.duplicate_override_reason.trim()
      : null;
  const reviewNotes =
    typeof safeMeta.notes === "string" && safeMeta.notes.trim()
      ? safeMeta.notes.trim()
      : null;

  const extraDetailKeys = Object.keys(safeMeta).filter(
    (k) =>
      k !== "changed_fields" &&
      k !== "rejection_reason" &&
      k !== "duplicate_override_reason" &&
      k !== "notes" &&
      k !== "simulated_sandbox",
  );
  const hasExpandableDetails = extraDetailKeys.length > 0;

  return (
    <article className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle/75 p-3.5 transition-colors hover:bg-bg-subtle">
      {/* Header row matching Figma S-05 */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {renderEventIcon(event.event_type)}
          <Badge variant={badgeMeta.variant} shape="square" className="text-[11px]">
            {badgeMeta.label}
          </Badge>

          {showInvoiceLink && invoiceLabel && (
            <>
              <span className="text-text-muted" aria-hidden="true">
                •
              </span>
              {canNavigateToInvoice ? (
                <Link
                  to={`/invoices/${event.invoice_id}`}
                  className="font-mono-tabular rounded-[var(--radius-xs)] px-1 py-0.5 text-[12px] font-medium text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
                >
                  {invoiceLabel}
                </Link>
              ) : (
                <span className="font-mono-tabular text-[12px] text-text-secondary">
                  {invoiceLabel}
                  {isDeletedEvent ? " (deleted)" : ""}
                </span>
              )}
            </>
          )}

          {showInvoiceLink && event.vendor_name && (
            <span className="text-[12px] text-text-secondary truncate max-w-[240px]">
              · {event.vendor_name}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-secondary">
          <span className="font-medium text-text-secondary">
            {actorLabel}
          </span>
          <span aria-hidden="true">•</span>
          <time
            dateTime={event.created_at}
            className="font-mono-tabular whitespace-nowrap"
          >
            {formatAuditTimestamp(event.created_at)}
          </time>
        </div>
      </div>

      {/* Primary human-readable summary */}
      <p className="mt-1.5 text-[13px] leading-[19px] text-text-primary">
        {activitySummary(event)}
      </p>

      {/* Highlighted decision context */}
      {overrideReason && (
        <div className="mt-2 flex items-start gap-2 rounded-[var(--radius-xs)] border border-status-warning-border bg-status-warning-bg/60 px-2.5 py-1.5 text-[12px] text-status-warning-fg">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>Duplicate override reason:</strong> {overrideReason}
          </span>
        </div>
      )}

      {rejectionReason && (
        <div className="mt-2 rounded-[var(--radius-xs)] border border-status-danger-border bg-status-danger-bg/60 px-2.5 py-1.5 text-[12px] text-status-danger-fg">
          <strong>Rejection reason:</strong> {rejectionReason}
        </div>
      )}

      {reviewNotes && (
        <div className="mt-2 rounded-[var(--radius-xs)] border border-border-default bg-bg-surface px-2.5 py-1.5 text-[12px] text-text-secondary">
          <strong className="text-text-primary">Notes:</strong> {reviewNotes}
        </div>
      )}

      {/* Structured changed_fields diff rows */}
      {changedRows.length > 0 && (
        <div
          className="mt-2.5 space-y-1.5 rounded-[var(--radius-xs)] border border-border-default bg-bg-surface p-2.5"
          aria-label="Changed fields diff"
        >
          {changedRows.map((row) => (
            <div
              key={row.fieldKey}
              className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px]"
            >
              <span className="font-medium text-text-secondary">
                {row.fieldLabel}:
              </span>
              <span className="font-mono-tabular rounded bg-status-danger-bg/60 px-1.5 py-0.5 text-[11px] text-status-danger-fg">
                {row.beforeText}
              </span>
              <ArrowRight
                className="size-3 shrink-0 text-text-muted"
                aria-hidden="true"
              />
              <span className="font-mono-tabular rounded bg-status-success-bg/70 px-1.5 py-0.5 text-[11px] font-medium text-status-success-fg">
                {row.afterText}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Optional sanitized metadata details toggle */}
      {hasExpandableDetails && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={detailsExpanded}
            onClick={() => setDetailsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-[var(--radius-xs)] px-1.5 py-0.5 text-[11px] font-medium text-text-secondary hover:bg-bg-surface hover:text-text-primary focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
          >
            {detailsExpanded ? (
              <>
                <ChevronUp className="size-3" aria-hidden="true" />
                <span>Hide technical details</span>
              </>
            ) : (
              <>
                <ChevronDown className="size-3" aria-hidden="true" />
                <span>View technical details</span>
              </>
            )}
          </button>

          {detailsExpanded && (
            <pre className="font-mono-tabular mt-1.5 overflow-x-auto rounded-[var(--radius-xs)] border border-border-default bg-bg-surface p-2.5 text-[11px] leading-[16px] text-text-secondary">
              {JSON.stringify(
                Object.fromEntries(
                  extraDetailKeys.map((k) => [k, safeMeta[k]]),
                ),
                null,
                2,
              )}
            </pre>
          )}
        </div>
      )}
    </article>
  );
}
