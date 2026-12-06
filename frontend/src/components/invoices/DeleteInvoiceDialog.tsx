import { AlertTriangle } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { formatCurrency } from "@/lib/decimal";
import type { InvoiceSummaryItem, WorkspaceMode } from "@/types/api";

export interface DeleteInvoiceDialogProps {
  invoice: InvoiceSummaryItem | null;
  mode: WorkspaceMode;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirm: (invoice: InvoiceSummaryItem) => Promise<void>;
}

/**
 * Confirmation modal before deleting a non-finalized draft/pending/failed invoice.
 * Respects immutable financial audit rules (approved/rejected rejected 409 on backend).
 */
export function DeleteInvoiceDialog({
  invoice,
  mode,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: DeleteInvoiceDialogProps) {
  const open = invoice !== null;
  const formattedTotal =
    invoice && invoice.total_amount !== null
      ? formatCurrency(invoice.total_amount, invoice.currency ?? "USD")
      : "Not detected";

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSubmitting) {
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-text-primary">
            <AlertTriangle className="size-5 text-status-danger-fg" aria-hidden="true" />
            <span>Delete draft invoice?</span>
          </DialogTitle>
          <DialogDescription>
            {mode === "demo"
              ? "This hides the synthetic invoice from your visitor-scoped browser sandbox. Use Reset Demo at any time to restore it."
              : "This permanently removes the non-finalized invoice record and its line items from your private workspace while writing an append-only deletion audit event."}
          </DialogDescription>
        </DialogHeader>

        {invoice && (
          <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle px-3.5 py-2.5 text-[13px]">
            <p className="font-mono-tabular font-semibold text-text-primary">
              {invoice.invoice_number ?? "Unnumbered Invoice"}
            </p>
            <p className="mt-0.5 text-text-secondary">
              {invoice.vendor_name ?? "Unknown Vendor"} ·{" "}
              <span className="font-mono-tabular font-medium text-text-primary">
                {formattedTotal}
              </span>
            </p>
          </div>
        )}

        {errorMessage && (
          <Alert variant="destructive">
            <AlertTitle>Unable to delete invoice</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!invoice || isSubmitting}
            onClick={() => {
              if (invoice) {
                void onConfirm(invoice);
              }
            }}
          >
            {isSubmitting ? (
              <>
                <Spinner size="sm" aria-hidden="true" />
                <span>Deleting...</span>
              </>
            ) : (
              <span>Delete Invoice</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
