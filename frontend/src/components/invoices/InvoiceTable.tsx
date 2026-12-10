import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";

import { InvoiceRowActions } from "@/components/invoices/InvoiceRowActions";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { PAGE_SIZE_OPTIONS } from "@/lib/invoiceListParams";
import { cn } from "@/lib/utils";
import type {
  InvoiceSortBy,
  InvoiceSummaryItem,
  PaginationMeta,
  SortDirection,
  WorkspaceMode,
} from "@/types/api";

export interface InvoiceTableProps {
  items: InvoiceSummaryItem[];
  pagination: PaginationMeta;
  sortBy: InvoiceSortBy;
  sortDir: SortDirection;
  mode: WorkspaceMode;
  isRefreshing: boolean;
  onSortChange: (column: InvoiceSortBy) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onRequestDelete: (invoice: InvoiceSummaryItem) => void;
}

function formatConfidencePercent(value: string | null): string | null {
  if (!value) return null;
  const num = Number.parseFloat(value);
  if (!Number.isFinite(num)) return null;
  return `${Math.round(num * 100)}%`;
}

interface SortableHeadButtonProps {
  column: InvoiceSortBy;
  label: string;
  activeSortBy: InvoiceSortBy;
  activeSortDir: SortDirection;
  align?: "left" | "right";
  onClick: (col: InvoiceSortBy) => void;
}

function SortableHeadButton({
  column,
  label,
  activeSortBy,
  activeSortDir,
  align = "left",
  onClick,
}: SortableHeadButtonProps) {
  const isActive = activeSortBy === column;
  const SortIcon = !isActive
    ? ArrowUpDown
    : activeSortDir === "asc"
      ? ArrowUp
      : ArrowDown;

  return (
    <button
      type="button"
      onClick={() => onClick(column)}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-[var(--radius-xs)] px-1 py-0.5 text-left text-[12px] font-medium uppercase tracking-[0.04em] transition-colors",
        "hover:text-text-primary focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
        align === "right" && "ml-auto justify-end",
        isActive ? "text-brand-primary" : "text-text-secondary",
      )}
    >
      <span>{label}</span>
      <SortIcon className="size-3.5 shrink-0" aria-hidden="true" />
    </button>
  );
}

/**
 * Precision Ledger Data Table (>= 1024px, Figma S-02) + Stacked Mobile/Tablet Cards (< 1024px, Figma R-03).
 */
export const InvoiceTable = React.memo(function InvoiceTable({
  items,
  pagination,
  sortBy,
  sortDir,
  mode,
  isRefreshing,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onRequestDelete,
}: InvoiceTableProps) {
  function ariaSortFor(column: InvoiceSortBy): "ascending" | "descending" | "none" {
    if (sortBy !== column) return "none";
    return sortDir === "asc" ? "ascending" : "descending";
  }

  return (
    <Card className="overflow-hidden">
      {/* Subtle non-blocking refresh status strip */}
      {isRefreshing && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-end gap-1.5 border-b border-border-default bg-bg-subtle px-4 py-1.5 text-[11px] font-medium text-text-secondary"
        >
          <RefreshCw className="size-3 animate-spin text-brand-primary" aria-hidden="true" />
          <span>Updating invoice ledger...</span>
        </div>
      )}

      {/* Desktop Precision Ledger Data Table (>= 1024px) */}
      <div className="hidden lg:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-bg-muted">
              <TableHead aria-sort={ariaSortFor("invoice_number")}>
                <SortableHeadButton
                  column="invoice_number"
                  label="Invoice #"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onClick={onSortChange}
                />
              </TableHead>
              <TableHead aria-sort={ariaSortFor("vendor_name")}>
                <SortableHeadButton
                  column="vendor_name"
                  label="Vendor"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onClick={onSortChange}
                />
              </TableHead>
              <TableHead aria-sort={ariaSortFor("invoice_date")}>
                <SortableHeadButton
                  column="invoice_date"
                  label="Issue Date"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  onClick={onSortChange}
                />
              </TableHead>
              <TableHead aria-sort={ariaSortFor("total_amount")} className="text-right">
                <SortableHeadButton
                  column="total_amount"
                  label="Total"
                  activeSortBy={sortBy}
                  activeSortDir={sortDir}
                  align="right"
                  onClick={onSortChange}
                />
              </TableHead>
              <TableHead className="whitespace-nowrap">Status</TableHead>
              <TableHead className="whitespace-nowrap">Validation &amp; Risk</TableHead>
              <TableHead className="whitespace-nowrap text-right">Action</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {items.map((inv) => {
              const isWarningRow =
                inv.status === "failed" ||
                inv.validation_status === "failed" ||
                inv.duplicate_status === "potential_duplicate";
              const formattedTotal =
                inv.total_amount !== null
                  ? formatCurrency(inv.total_amount, inv.currency ?? "USD")
                  : null;
              const confidencePct = formatConfidencePercent(inv.ai_confidence);

              return (
                <TableRow key={inv.id} tone={isWarningRow ? "warning" : "default"}>
                  <TableCell className="font-mono-tabular whitespace-nowrap font-medium">
                    <Link
                      to={`/invoices/${inv.id}`}
                      className={cn(
                        "rounded-[var(--radius-xs)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
                        inv.invoice_number
                          ? "text-brand-primary hover:underline"
                          : "text-status-warning-fg italic hover:underline",
                      )}
                    >
                      {inv.invoice_number ?? "Not detected"}
                    </Link>
                  </TableCell>

                  <TableCell className="max-w-[230px]">
                    {inv.vendor_name ? (
                      <span
                        title={inv.vendor_name}
                        className="block truncate font-medium text-text-primary"
                      >
                        {inv.vendor_name}
                      </span>
                    ) : (
                      <span className="italic text-status-warning-fg">Unknown vendor</span>
                    )}
                  </TableCell>

                  <TableCell className="whitespace-nowrap">
                    <div className="text-[13px] text-text-secondary">
                      {inv.invoice_date ? (
                        formatIsoDateDisplay(inv.invoice_date)
                      ) : (
                        <span className="italic text-text-muted">Not detected</span>
                      )}
                    </div>
                    {inv.due_date && (
                      <div className="text-[11px] text-text-muted">
                        Due {formatIsoDateDisplay(inv.due_date)}
                      </div>
                    )}
                  </TableCell>

                  <TableCell className="font-mono-tabular whitespace-nowrap text-right">
                    {formattedTotal !== null ? (
                      <>
                        <span className="font-medium text-text-primary">{formattedTotal}</span>
                        <span className="ml-1.5 text-[11px] font-normal text-text-muted">
                          {inv.currency ?? "—"}
                        </span>
                      </>
                    ) : (
                      <span className="font-sans text-[12px] italic text-status-warning-fg">
                        Not detected
                      </span>
                    )}
                  </TableCell>

                  <TableCell className="whitespace-nowrap">
                    <StatusBadge domain="invoice" value={inv.status} />
                  </TableCell>

                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge domain="validation" value={inv.validation_status} />
                      {inv.duplicate_status === "potential_duplicate" && (
                        <StatusBadge domain="duplicate" value={inv.duplicate_status} />
                      )}
                      {confidencePct && (
                        <Badge
                          variant="outline"
                          shape="square"
                          className="font-mono-tabular text-[11px] text-text-secondary"
                        >
                          AI {confidencePct}
                        </Badge>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-right">
                    <InvoiceRowActions invoice={inv} onRequestDelete={onRequestDelete} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Tablet & Mobile Stacked Invoice Cards (< 1024px, Figma R-03) */}
      <div className="divide-y divide-border-default lg:hidden">
        {items.map((inv) => {
          const isWarningRow =
            inv.status === "failed" ||
            inv.validation_status === "failed" ||
            inv.duplicate_status === "potential_duplicate";
          const formattedTotal =
            inv.total_amount !== null
              ? formatCurrency(inv.total_amount, inv.currency ?? "USD")
              : "Not detected";
          const confidencePct = formatConfidencePercent(inv.ai_confidence);

          return (
            <div
              key={inv.id}
              className={cn(
                "space-y-2.5 p-3.5",
                isWarningRow ? "bg-bg-advisory-warm/70" : "bg-bg-surface",
              )}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <Link
                    to={`/invoices/${inv.id}`}
                    className="block truncate text-[14px] font-medium text-text-primary hover:text-brand-primary"
                  >
                    {inv.vendor_name ?? "Unknown vendor"}
                  </Link>
                  <p className="mt-0.5 text-[12px] text-text-secondary">
                    <span className="font-mono-tabular">
                      {inv.invoice_number ?? "Not detected"}
                    </span>
                    {" · "}
                    {inv.invoice_date ? formatIsoDateDisplay(inv.invoice_date) : "Date missing"}
                    {inv.due_date ? ` · Due ${formatIsoDateDisplay(inv.due_date)}` : ""}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={cn(
                      "font-mono-tabular text-[13px] font-semibold",
                      inv.total_amount !== null ? "text-text-primary" : "text-status-warning-fg",
                    )}
                  >
                    {formattedTotal}
                  </p>
                  {inv.currency && (
                    <p className="text-[11px] text-text-muted">{inv.currency}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge domain="invoice" value={inv.status} />
                  <StatusBadge domain="validation" value={inv.validation_status} />
                  {inv.duplicate_status === "potential_duplicate" && (
                    <StatusBadge domain="duplicate" value={inv.duplicate_status} />
                  )}
                  {confidencePct && (
                    <Badge
                      variant="outline"
                      shape="square"
                      className="font-mono-tabular text-[11px] text-text-secondary"
                    >
                      AI {confidencePct}
                    </Badge>
                  )}
                </div>

                <InvoiceRowActions invoice={inv} onRequestDelete={onRequestDelete} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination & Workspace Attribution Footer (Figma 5:85) */}
      <div className="flex flex-col gap-2 border-t border-border-default bg-bg-surface sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3 px-4 pt-2 text-[11px] text-text-secondary sm:pt-0">
          <span>
            Workspace:{" "}
            <strong className="font-medium text-text-primary">
              {mode === "demo" ? "Synthetic Demo" : "Private Ledger"}
            </strong>
          </span>
          <div className="inline-flex items-center gap-1.5">
            <label htmlFor="footer-page-size" className="text-text-muted">
              Rows:
            </label>
            <Select
              value={String(pagination.page_size)}
              onValueChange={(value) => onPageSizeChange(Number.parseInt(value, 10) || 20)}
            >
              <SelectTrigger
                id="footer-page-size"
                aria-label="Rows per page"
                className="h-7 w-[68px] text-[12px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAGE_SIZE_OPTIONS.map((sz) => (
                  <SelectItem key={sz} value={String(sz)}>
                    {sz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Pagination
          page={pagination.page}
          pageSize={pagination.page_size}
          totalItems={pagination.total_items}
          totalPages={pagination.total_pages}
          onPageChange={onPageChange}
          className="border-t-0"
        />
      </div>
    </Card>
  );
});
