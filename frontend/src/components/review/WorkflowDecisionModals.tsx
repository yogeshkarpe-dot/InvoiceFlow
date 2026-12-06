import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldAlert, XCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/decimal";
import {
  describeDuplicateSignal,
  validateReasonMinimum,
} from "@/lib/invoiceWorkflow";
import type { InvoiceDetailResponse, WorkspaceMode } from "@/types/api";

export interface ApproveInvoiceDialogProps {
  open: boolean;
  invoice: InvoiceDetailResponse;
  mode: WorkspaceMode;
  isSubmitting: boolean;
  submitError: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (notes: string | null) => Promise<void>;
}

export function ApproveInvoiceDialog({
  open,
  invoice,
  mode,
  isSubmitting,
  submitError,
  onOpenChange,
  onConfirm,
}: ApproveInvoiceDialogProps) {
  const [notes, setNotes] = React.useState("");
  const warningCount = invoice.validation_issues.filter(
    (issue) => issue.severity !== "error",
  ).length;
  const vendorLabel =
    invoice.vendor_name_extracted ?? invoice.vendor?.name ?? "Unknown Vendor";
  const amountLabel = formatCurrency(invoice.total_amount, invoice.currency);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isSubmitting) {
      setNotes("");
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-[480px] border-[1.5px] border-status-success-border"
        data-testid="approve-confirmation-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-status-success-fg">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>Confirm Invoice Approval</span>
          </DialogTitle>
          <DialogDescription>
            {mode === "demo"
              ? "Simulating approval in Public Demo Sandbox (sessionStorage only — zero backend database writes)."
              : "Approve this verified invoice and commit an immutable audit record to your Private Workspace."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-3 text-[12px] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-tabular font-semibold text-text-primary">
                {invoice.invoice_number ?? invoice.original_filename}
              </span>
              <Badge variant="info">{invoice.status_label}</Badge>
            </div>
            <p className="text-text-secondary">
              Vendor: <span className="font-medium text-text-primary">{vendorLabel}</span>
            </p>
            <p className="text-text-secondary">
              Grand Total:{" "}
              <span className="font-mono-tabular font-semibold text-text-primary">
                {amountLabel}
              </span>{" "}
              ({invoice.currency ?? "—"})
            </p>
          </div>

          {warningCount > 0 && (
            <Alert variant="warning">
              <AlertDescription>
                {warningCount} non-blocking warning{warningCount > 1 ? "s remain" : " remains"} on
                this invoice. Verify any flagged dates or missing optional metadata before
                confirming.
              </AlertDescription>
            </Alert>
          )}

          <Alert variant="info">
            <AlertDescription>
              Approval marks this invoice verified for accounting records and permanently locks
              edits (409 Conflict). It does not execute any payment, transfer, or settlement.
            </AlertDescription>
          </Alert>

          <div className="space-y-1.5">
            <Label htmlFor="approve-notes-input" className="text-[12px]">
              Approval Notes (Optional)
            </Label>
            <Textarea
              id="approve-notes-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSubmitting}
              maxLength={2000}
              rows={3}
              placeholder="Verified against purchase order or signed agreement..."
              className="text-[13px]"
            />
          </div>

          {submitError && (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="success"
            disabled={isSubmitting}
            onClick={() => void onConfirm(notes.trim() || null)}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Approving...</span>
              </>
            ) : (
              <span>Confirm Approval</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface DuplicateOverrideDialogProps {
  open: boolean;
  invoice: InvoiceDetailResponse;
  mode: WorkspaceMode;
  isSubmitting: boolean;
  submitError: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirmOverride: (params: {
    duplicate_override_reason: string;
    notes: string | null;
  }) => Promise<void>;
}

export function DuplicateOverrideDialog({
  open,
  invoice,
  mode,
  isSubmitting,
  submitError,
  onOpenChange,
  onConfirmOverride,
}: DuplicateOverrideDialogProps) {
  const [confirmedNotDuplicate, setConfirmedNotDuplicate] = React.useState(false);
  const [overrideReason, setOverrideReason] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const primaryMatch = invoice.duplicate_details[0] ?? null;
  const vendorLabel =
    invoice.vendor_name_extracted ?? invoice.vendor?.name ?? "Unknown Vendor";
  const amountLabel = formatCurrency(invoice.total_amount, invoice.currency);
  const reasonCheck = validateReasonMinimum(overrideReason, 5);
  const canSubmit = confirmedNotDuplicate && reasonCheck.valid && !isSubmitting;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isSubmitting) {
      setConfirmedNotDuplicate(false);
      setOverrideReason("");
      setNotes("");
      setTouched(false);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-[500px] border-[1.5px] border-status-warning-border"
        data-testid="duplicate-override-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-status-warning-fg">
            <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
            <span>Confirm Duplicate Approval Override</span>
          </DialogTitle>
          <DialogDescription>
            {mode === "demo"
              ? "Simulating duplicate override approval in Public Demo Sandbox (session-only)."
              : "Matches candidate records in your workspace. Explicit confirmation and justification (>= 5 characters) will be recorded in the audit log."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-3 text-[12px] space-y-1">
            <p className="font-medium text-text-primary">
              Current Invoice:{" "}
              <span className="font-mono-tabular">
                {invoice.invoice_number ?? invoice.original_filename}
              </span>{" "}
              — {vendorLabel} ({amountLabel})
            </p>
            {primaryMatch && (
              <p className="text-text-secondary">
                Flagged Candidate:{" "}
                <span className="font-mono-tabular font-medium text-text-primary">
                  {primaryMatch.matched_invoice_number ??
                    primaryMatch.matched_invoice_id.slice(0, 8)}
                </span>{" "}
                ({describeDuplicateSignal(primaryMatch.signal_type).badgeLabel}) —{" "}
                {primaryMatch.reason}
              </p>
            )}
          </div>

          <label className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-status-warning-border bg-status-warning-bg p-3 text-[12px] font-medium text-status-warning-fg cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedNotDuplicate}
              onChange={(e) => setConfirmedNotDuplicate(e.target.checked)}
              disabled={isSubmitting}
              className="mt-0.5 size-4 rounded border-status-warning-border accent-brand-primary"
            />
            <span>
              I confirm I inspected the candidate record and this is NOT an unintended
              duplicate or double-billing submission (confirm_duplicate_override=true).
            </span>
          </label>

          <div className="space-y-1.5">
            <Label htmlFor="duplicate-override-reason" className="text-[12px]">
              Override Reason * (min 5 characters)
            </Label>
            <Textarea
              id="duplicate-override-reason"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              onBlur={() => setTouched(true)}
              disabled={isSubmitting}
              maxLength={2000}
              rows={3}
              aria-invalid={touched && !reasonCheck.valid ? "true" : undefined}
              placeholder="e.g., Separate switchgear panel milestone approved per PO #992."
              className="text-[13px]"
            />
            {touched && !reasonCheck.valid ? (
              <p className="flex items-center gap-1 text-[11px] text-status-danger-fg">
                <AlertCircle className="size-3 shrink-0" aria-hidden="true" />
                <span>{reasonCheck.error}</span>
              </p>
            ) : (
              <p className="text-[11px] text-text-muted">
                Recorded permanently inside audit metadata and approval notes.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="duplicate-override-notes" className="text-[12px]">
              Additional Reviewer Notes (Optional)
            </Label>
            <Textarea
              id="duplicate-override-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isSubmitting}
              maxLength={2000}
              rows={2}
              placeholder="Optional supporting context..."
              className="text-[13px]"
            />
          </div>

          {submitError && (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="success"
            disabled={!canSubmit}
            onClick={() =>
              void onConfirmOverride({
                duplicate_override_reason: reasonCheck.cleaned,
                notes: notes.trim() || null,
              })
            }
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Approving Override...</span>
              </>
            ) : (
              <span>Approve with Override</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface RejectInvoiceDialogProps {
  open: boolean;
  invoice: InvoiceDetailResponse;
  mode: WorkspaceMode;
  isDirty: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirmReject: (rejectionReason: string) => Promise<void>;
}

export function RejectInvoiceDialog({
  open,
  invoice,
  mode,
  isDirty,
  isSubmitting,
  submitError,
  onOpenChange,
  onConfirmReject,
}: RejectInvoiceDialogProps) {
  const [reason, setReason] = React.useState("");
  const [touched, setTouched] = React.useState(false);

  const vendorLabel =
    invoice.vendor_name_extracted ?? invoice.vendor?.name ?? "Unknown Vendor";
  const amountLabel = formatCurrency(invoice.total_amount, invoice.currency);
  const reasonCheck = validateReasonMinimum(reason, 5);
  const canSubmit = reasonCheck.valid && !isSubmitting;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isSubmitting) {
      setReason("");
      setTouched(false);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-[480px] border-[1.5px] border-status-danger-border"
        data-testid="reject-invoice-dialog"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-status-danger-fg">
            <XCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>Reject Invoice — Permanent Terminal Lock</span>
          </DialogTitle>
          <DialogDescription>
            {mode === "demo"
              ? "Simulating permanent rejection in Public Demo Sandbox (session-only; zero backend writes)."
              : "Once rejected, edits, re-validation, and approvals are permanently blocked (409 Conflict) while audit logs and extracted records stay preserved."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-3 text-[12px] space-y-1">
            <p className="font-mono-tabular font-semibold text-text-primary">
              {invoice.invoice_number ?? invoice.original_filename}
            </p>
            <p className="text-text-secondary">
              {vendorLabel} • {amountLabel} ({invoice.currency ?? "—"})
            </p>
          </div>

          {isDirty && (
            <Alert variant="warning">
              <AlertDescription>
                You have unsaved field edits on this page. Confirming rejection discards
                unpersisted draft changes and locks the stored record.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="rejection-reason-input" className="text-[12px]">
              Rejection Reason * (min 5 characters)
            </Label>
            <Textarea
              id="rejection-reason-input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              disabled={isSubmitting}
              maxLength={2000}
              rows={3}
              aria-invalid={touched && !reasonCheck.valid ? "true" : undefined}
              placeholder="e.g., Duplicate submission of already-approved INV-MES-2026-410."
              className="text-[13px]"
            />
            {touched && !reasonCheck.valid ? (
              <p className="flex items-center gap-1 text-[11px] text-status-danger-fg">
                <AlertCircle className="size-3 shrink-0" aria-hidden="true" />
                <span>{reasonCheck.error}</span>
              </p>
            ) : (
              <p className="text-[11px] text-text-muted">
                Required by financial audit policy ({reasonCheck.cleaned.length}/5+ chars).
              </p>
            )}
          </div>

          {submitError && (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!canSubmit}
            onClick={() => void onConfirmReject(reasonCheck.cleaned)}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Rejecting...</span>
              </>
            ) : (
              <span>Confirm Rejection</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
