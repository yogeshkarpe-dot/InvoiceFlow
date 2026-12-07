import * as React from "react";
import { Download, FileSpreadsheet, RefreshCw, UploadCloud } from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { ColdStartWakeNotice } from "@/components/dashboard/DashboardStates";
import { DeleteInvoiceDialog } from "@/components/invoices/DeleteInvoiceDialog";
import { ExportCsvDialog } from "@/components/invoices/ExportCsvDialog";
import { InvoiceFiltersBar } from "@/components/invoices/InvoiceFiltersBar";
import {
  InvoiceEmptyResults,
  InvoiceTableSkeleton,
} from "@/components/invoices/InvoiceManagementStates";
import { InvoiceTable } from "@/components/invoices/InvoiceTable";
import { useShellHeader } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { useToast } from "@/components/ui/toast-context";
import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { useInvoicesList } from "@/hooks/useInvoicesList";
import { ApiClientError } from "@/lib/api";
import {
  DEFAULT_INVOICE_FILTER_STATE,
  parseInvoiceListParams,
  serializeInvoiceListParams,
  type InvoiceFilterState,
} from "@/lib/invoiceListParams";
import type { InvoiceSortBy, InvoiceSummaryItem } from "@/types/api";

/**
 * S-02 / R-03: Invoice History & Management (/invoices).
 * Orchestrates URL search params, server-side search/filtering/sorting/pagination,
 * workspace isolation, draft deletion confirmation, and responsive states.
 */
export function InvoicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { mode } = useAuth();
  const { resetDemoSandbox } = useDemoSandbox();
  const { setHeaderMeta, openUploadDialog } = useShellHeader();
  const { toast } = useToast();

  React.useEffect(() => {
    setHeaderMeta({
      title: "Invoice History & Ledger Queue",
      breadcrumbs: [{ label: "Dashboard", to: "/" }, { label: "Invoices" }],
    });
  }, [setHeaderMeta]);

  const filters = React.useMemo(
    () => parseInvoiceListParams(searchParams),
    [searchParams],
  );

  const {
    items,
    pagination,
    isLoading,
    isRefreshing,
    isSlowWake,
    error,
    hasActiveFilters,
    filterValidationError,
    refetch,
    deleteInvoiceItem,
  } = useInvoicesList(filters);

  const updateFilters = React.useCallback(
    (patch: Partial<InvoiceFilterState>, options?: { resetPage?: boolean }) => {
      setSearchParams(
        (prev) => {
          const current = parseInvoiceListParams(prev);
          const next: InvoiceFilterState = {
            ...current,
            ...patch,
            page: options?.resetPage ? 1 : (patch.page ?? current.page),
          };
          return serializeInvoiceListParams(next);
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const clearFilters = React.useCallback(() => {
    setSearchParams(
      (prev) => {
        const current = parseInvoiceListParams(prev);
        const reset: InvoiceFilterState = {
          ...DEFAULT_INVOICE_FILTER_STATE,
          sort_by: current.sort_by,
          sort_dir: current.sort_dir,
          page_size: current.page_size,
        };
        return serializeInvoiceListParams(reset);
      },
      { replace: true },
    );
  }, [setSearchParams]);

  const handleSortChange = React.useCallback(
    (column: InvoiceSortBy) => {
      const nextDir =
        filters.sort_by === column
          ? filters.sort_dir === "desc"
            ? "asc"
            : "desc"
          : column === "vendor_name" || column === "invoice_number"
            ? "asc"
            : "desc";
      updateFilters({ sort_by: column, sort_dir: nextDir }, { resetPage: true });
    },
    [filters.sort_by, filters.sort_dir, updateFilters],
  );

  const isClampingOutOfRangePage =
    !isLoading &&
    !error &&
    filters.page > 1 &&
    pagination.total_pages >= 1 &&
    filters.page > pagination.total_pages;

  // Auto-correct out-of-range page numbers when data shrinks (e.g., deleting last item on page > 1).
  React.useEffect(() => {
    if (isClampingOutOfRangePage) {
      updateFilters({ page: pagination.total_pages });
    }
  }, [isClampingOutOfRangePage, pagination.total_pages, updateFilters]);

  // Delete draft invoice confirmation dialog state
  const [deleteTarget, setDeleteTarget] = React.useState<InvoiceSummaryItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [exportOpen, setExportOpen] = React.useState(false);

  const handleRequestDelete = React.useCallback((invoice: InvoiceSummaryItem) => {
    setDeleteError(null);
    setDeleteTarget(invoice);
  }, []);

  const handleConfirmDelete = React.useCallback(
    async (invoice: InvoiceSummaryItem) => {
      if (isDeleting) return;
      setIsDeleting(true);
      setDeleteError(null);
      try {
        await deleteInvoiceItem(invoice);
        setDeleteTarget(null);
        toast({
          tone: mode === "demo" ? "info" : "success",
          title: mode === "demo" ? "Demo sandbox updated" : "Invoice deleted",
          description:
            mode === "demo"
              ? `Hidden ${invoice.invoice_number ?? "synthetic invoice"} from sandbox view. Click Reset Demo to restore.`
              : `Deleted ${invoice.invoice_number ?? "draft invoice"} and recorded deletion audit event.`,
        });
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to delete invoice right now. Please try again.";
        setDeleteError(msg);
      } finally {
        setIsDeleting(false);
      }
    },
    [deleteInvoiceItem, isDeleting, mode, toast],
  );

  return (
    <div className="space-y-5">
      {/* Page Title, Scope Summary & Primary Actions (S-02 / R-03) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] leading-[28px] font-semibold tracking-[-0.02em] text-text-primary sm:text-[24px] sm:leading-[32px]">
              Invoice History &amp; Queue
            </h1>
            <Badge variant={mode === "demo" ? "warning" : "info"}>
              {mode === "demo" ? "Synthetic Data" : "Private Workspace"}
            </Badge>
          </div>
          <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">
            {mode === "demo"
              ? "Search, filter, sort, and inspect seeded synthetic invoices in an isolated demo sandbox."
              : "Search, filter, sort, and manage invoices belonging strictly to your authenticated workspace."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!isLoading && !error && (
            <Badge variant="outline" shape="square" className="font-mono-tabular px-2.5 py-1 text-text-secondary">
              <FileSpreadsheet className="size-3.5 text-text-muted" aria-hidden="true" />
              <span>
                {pagination.total_items} invoice{pagination.total_items === 1 ? "" : "s"}
              </span>
            </Badge>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={refetch}
            disabled={isLoading || isRefreshing || filterValidationError !== null}
            aria-label="Refresh invoice list"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setExportOpen(true)}
            disabled={isLoading || Boolean(error) || filterValidationError !== null}
            aria-label="Export filtered invoices to CSV"
          >
            <Download className="size-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
          {openUploadDialog && (
            <Button type="button" size="sm" variant="default" onClick={openUploadDialog}>
              <UploadCloud className="size-3.5" aria-hidden="true" />
              <span>{mode === "demo" ? "Try Sample" : "Upload Invoice"}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Search, Filter, Range Validation & Sort Controls */}
      <InvoiceFiltersBar
        filters={filters}
        validationError={filterValidationError}
        onUpdateFilters={updateFilters}
        onClearFilters={clearFilters}
      />

      {/* Cold-Start Non-Blocking Wake Notice (>2.5s) */}
      {isSlowWake && <ColdStartWakeNotice />}

      {/* API Error State (never swallows errors behind stale cached rows) */}
      {error && (
        <ErrorState
          title="Unable to load invoice list"
          message={
            error instanceof ApiClientError
              ? error.message
              : "Could not load invoices right now. Please try again."
          }
          errorCode={error instanceof ApiClientError ? error.code : undefined}
          onRetry={refetch}
        />
      )}

      {/* Initial Loading Skeletons -> Empty State -> Precision Ledger / Mobile Cards */}
      {!error && (isLoading || isClampingOutOfRangePage) ? (
        <InvoiceTableSkeleton />
      ) : !error && items.length === 0 ? (
        <InvoiceEmptyResults
          mode={mode}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={clearFilters}
          onOpenUpload={mode === "demo" && !hasActiveFilters ? resetDemoSandbox : openUploadDialog}
        />
      ) : !error ? (
        <InvoiceTable
          items={items}
          pagination={pagination}
          sortBy={filters.sort_by}
          sortDir={filters.sort_dir}
          mode={mode}
          isRefreshing={isRefreshing}
          onSortChange={handleSortChange}
          onPageChange={(nextPage) => updateFilters({ page: nextPage })}
          onPageSizeChange={(nextSize) => updateFilters({ page_size: nextSize }, { resetPage: true })}
          onRequestDelete={handleRequestDelete}
        />
      ) : null}

      {/* Draft Deletion Confirmation Dialog */}
      <DeleteInvoiceDialog
        invoice={deleteTarget}
        mode={mode}
        isSubmitting={isDeleting}
        errorMessage={deleteError}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
      />

      {/* M-04: CSV Export Options Dialog */}
      <ExportCsvDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        mode={mode}
        filters={filters}
        matchingCount={pagination.total_items}
        isCountLoading={isLoading}
        onExportSuccess={({ filename, exportMode, invoiceCount }) => {
          toast({
            tone: mode === "demo" ? "info" : "success",
            title: "CSV export ready",
            description: `Downloaded ${filename} (${invoiceCount} invoice${invoiceCount === 1 ? "" : "s"}, ${exportMode === "line_items" ? "line items" : "summary"} mode).`,
          });
        }}
      />
    </div>
  );
}
