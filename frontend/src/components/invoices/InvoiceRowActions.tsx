import { ArrowRight, ExternalLink, MoreVertical, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";

import { Button, IconButton } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isInvoiceDeletable } from "@/lib/demoSandboxInvoices";
import type { InvoiceSummaryItem } from "@/types/api";

export interface InvoiceRowActionsProps {
  invoice: InvoiceSummaryItem;
  onRequestDelete: (invoice: InvoiceSummaryItem) => void;
}

/**
 * Connected row actions for S-02 & R-03:
 * - Primary CTA routes cleanly to /invoices/:id (Review -> vs Inspect).
 * - Overflow menu triggers explicit confirmation for deletable drafts and blocks finalized deletes.
 */
export function InvoiceRowActions({ invoice, onRequestDelete }: InvoiceRowActionsProps) {
  const isFinalized =
    invoice.status === "approved" || invoice.status === "rejected";
  const canDelete = isInvoiceDeletable(invoice.status);
  const label = invoice.invoice_number ?? invoice.vendor_name ?? invoice.id.slice(0, 8);

  return (
    <div className="inline-flex items-center justify-end gap-1">
      <Button asChild size="sm" variant={isFinalized ? "ghost" : "outline"} className="h-8 gap-1 px-2.5 text-[12px]">
        <Link to={`/invoices/${invoice.id}`}>
          <span>{isFinalized ? "Inspect" : "Review"}</span>
          {!isFinalized && <ArrowRight className="size-3.5" aria-hidden="true" />}
        </Link>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={`More actions for invoice ${label}`}
            className="text-text-secondary hover:text-text-primary"
          >
            <MoreVertical className="size-4" aria-hidden="true" />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem asChild>
            <Link to={`/invoices/${invoice.id}`}>
              <ExternalLink className="size-3.5" aria-hidden="true" />
              <span>{isFinalized ? "Inspect Invoice Details" : "Open Review Workbench"}</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            destructive
            disabled={!canDelete}
            onSelect={() => {
              if (canDelete) {
                onRequestDelete(invoice);
              }
            }}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            <span>{canDelete ? "Delete Draft Invoice" : "Locked (Finalized Record)"}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
