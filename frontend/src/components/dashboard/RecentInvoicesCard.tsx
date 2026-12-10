import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/decimal";
import { formatIsoDateDisplay } from "@/lib/demoSandboxDashboard";
import type { InvoiceSummaryItem } from "@/types/api";

export interface RecentInvoicesCardProps {
  items: InvoiceSummaryItem[];
  activeCurrency: string;
}

/**
 * Recent Invoices summary section (Step 7.4 §7).
 * Uses Precision Ledger table on >= 1024px and stacked InvoiceCards on < 1024px (Figma R-03/R-04).
 */
export function RecentInvoicesCard({ items, activeCurrency }: RecentInvoicesCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle as="h2">Recent Invoices</CardTitle>
        <Button asChild variant="ghost" size="sm" className="text-text-secondary hover:text-text-primary">
          <Link to="/invoices">
            <span>Open Invoice History</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent>
        {items.length === 0 ? (
          <div className="rounded-[var(--radius-sm)] border border-dashed border-border-default bg-bg-subtle/60 px-4 py-6 text-center text-[13px] text-text-secondary">
            No recent invoices match the active filters.
          </div>
        ) : (
          <>
            {/* Desktop Data Table (>= 1024px) */}
            <div className="hidden rounded-[var(--radius-sm)] border border-border-default lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-bg-muted">
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Invoice Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Review Checks</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((inv) => {
                    const isWarningRow =
                      inv.status === "failed" ||
                      inv.validation_status === "failed" ||
                      inv.duplicate_status === "potential_duplicate";
                    const formattedAmount =
                      inv.total_amount !== null
                        ? formatCurrency(inv.total_amount, inv.currency ?? activeCurrency)
                        : "Not detected";
                    const actionLabel =
                      inv.status === "approved" || inv.status === "rejected" ? "View" : "Review";

                    return (
                      <TableRow key={inv.id} tone={isWarningRow ? "warning" : "default"}>
                        <TableCell className="font-mono-tabular font-medium">
                          <Link
                            to={`/invoices/${inv.id}`}
                            className="rounded-[var(--radius-xs)] text-brand-primary hover:underline focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
                          >
                            {inv.invoice_number ?? "Unnumbered"}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate text-text-primary">
                          {inv.vendor_name ?? "Unknown Vendor"}
                        </TableCell>
                        <TableCell className="text-text-secondary">
                          {formatIsoDateDisplay(inv.invoice_date)}
                        </TableCell>
                        <TableCell className="font-mono-tabular text-right font-medium text-text-primary">
                          <span>{formattedAmount}</span>
                          {inv.currency && (
                            <span className="ml-1.5 text-[11px] font-normal text-text-muted">
                              {inv.currency}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge domain="invoice" value={inv.status} />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge domain="validation" value={inv.validation_status} />
                            {inv.duplicate_status === "potential_duplicate" && (
                              <StatusBadge domain="duplicate" value={inv.duplicate_status} />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/invoices/${inv.id}`}>{actionLabel}</Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile / Tablet Stacked Cards (< 1024px) */}
            <div className="space-y-2.5 lg:hidden">
              {items.map((inv) => {
                const formattedAmount =
                  inv.total_amount !== null
                    ? formatCurrency(inv.total_amount, inv.currency ?? activeCurrency)
                    : "Not detected";
                const actionLabel =
                  inv.status === "approved" || inv.status === "rejected" ? "View" : "Review";

                return (
                  <div
                    key={inv.id}
                    className="rounded-[var(--radius-sm)] border border-border-default bg-bg-surface p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-text-primary">
                          {inv.vendor_name ?? "Unknown Vendor"}
                        </p>
                        <p className="text-[12px] text-text-secondary">
                          {inv.invoice_number ?? "Unnumbered"} ·{" "}
                          {formatIsoDateDisplay(inv.invoice_date)}
                        </p>
                      </div>
                      <p className="font-mono-tabular shrink-0 text-[13px] font-semibold text-text-primary">
                        {formattedAmount}
                      </p>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge domain="invoice" value={inv.status} />
                        <StatusBadge domain="validation" value={inv.validation_status} />
                        {inv.duplicate_status === "potential_duplicate" && (
                          <StatusBadge domain="duplicate" value={inv.duplicate_status} />
                        )}
                      </div>
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/invoices/${inv.id}`}>{actionLabel}</Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
