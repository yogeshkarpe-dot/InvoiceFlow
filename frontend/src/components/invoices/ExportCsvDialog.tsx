import * as React from "react";
import { Download, ShieldCheck } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Spinner } from "@/components/ui/spinner";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import {
  buildDefaultCsvFilename,
  renderDemoInvoicesCsv,
  resolveDemoExportDetails,
  triggerCsvBlobDownload,
} from "@/lib/demoCsvExport";
import { applyDemoSandboxToInvoiceList } from "@/lib/demoSandboxInvoices";
import { getActiveFilterChips, toInvoiceListQuery, type InvoiceFilterState } from "@/lib/invoiceListParams";
import { cn } from "@/lib/utils";
import { exportInvoicesCsv, listInvoices } from "@/services/invoicesApi";
import type { CsvExportMode, WorkspaceMode } from "@/types/api";

export interface ExportCsvDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: WorkspaceMode;
  filters: InvoiceFilterState;
  matchingCount: number;
  isCountLoading: boolean;
  onExportSuccess: (summary: {
    filename: string;
    exportMode: CsvExportMode;
    invoiceCount: number;
  }) => void;
}

const EXPORT_MODES: ReadonlyArray<{
  value: CsvExportMode;
  title: string;
  description: string;
}> = [
  {
    value: "summary",
    title: "Invoice Summary (1 row per invoice)",
    description:
      "19 columns covering vendor, dates, PO, subtotal, tax, discount, total, validation, duplicate & review metadata.",
  },
  {
    value: "line_items",
    title: "Line Items Expanded (1 row per line item)",
    description:
      "13 columns expanding every invoice line item (quantity, unit price, line tax & total) for GL coding.",
  },
];

/**
 * M-04: CSV Export Options Modal.
 * Exports all matching filtered workspace invoices cleanly:
 * - Authenticated User mode: streams `GET /api/v1/invoices/export.csv`
 * - Public Demo mode: generates client-side CWE-1236 sanitized CSV from Demo + DemoSandbox state
 */
export function ExportCsvDialog({
  open,
  onOpenChange,
  mode,
  filters,
  matchingCount,
  isCountLoading,
  onExportSuccess,
}: ExportCsvDialogProps) {
  const { resetVersion } = useDemoSandbox();
  const [exportMode, setExportMode] = React.useState<CsvExportMode>("summary");
  const [isExporting, setIsExporting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const [prevOpen, setPrevOpen] = React.useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (!open) {
      setErrorMessage(null);
      setIsExporting(false);
    }
  }

  React.useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
    }
    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [open]);

  const filterChips = React.useMemo(() => getActiveFilterChips(filters), [filters]);
  const isEmptyMatch = !isCountLoading && matchingCount <= 0;

  const handleDownload = async () => {
    if (isExporting || isEmptyMatch) return;
    setErrorMessage(null);
    setIsExporting(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const baseQuery = toInvoiceListQuery(filters);
      const exportQuery = {
        flagged: baseQuery.flagged,
        q: baseQuery.q,
        status: baseQuery.status,
        validation_status: baseQuery.validation_status,
        duplicate_status: baseQuery.duplicate_status,
        currency: baseQuery.currency,
        date_from: baseQuery.date_from,
        date_to: baseQuery.date_to,
        min_amount: baseQuery.min_amount,
        max_amount: baseQuery.max_amount,
        sort_by: baseQuery.sort_by,
        sort_dir: baseQuery.sort_dir,
      };

      if (mode === "demo") {
        // Fetch full synthetic demo list matching filters cleanly without calling private export endpoint.
        const baseList = await listInvoices(
          "demo",
          {
            page: 1,
            page_size: 100,
            sort_by: "created_at",
            sort_dir: "desc",
          },
          { signal: controller.signal },
        );
        const filteredDemo = applyDemoSandboxToInvoiceList(baseList, {
          ...exportQuery,
          page: 1,
          page_size: 100,
        });
        if (filteredDemo.items.length === 0) {
          setErrorMessage("No matching invoices found under the current filters.");
          return;
        }
        const details = await resolveDemoExportDetails(
          filteredDemo.items,
          resetVersion,
          controller.signal,
        );
        const csvText = renderDemoInvoicesCsv(details, exportMode);
        const csvBlob = new Blob([csvText], { type: "text/csv;charset=utf-8" });
        const downloadedName = await triggerCsvBlobDownload(
          csvBlob,
          buildDefaultCsvFilename(),
        );
        onExportSuccess({
          filename: downloadedName,
          exportMode,
          invoiceCount: details.length,
        });
        onOpenChange(false);
        return;
      }

      const result = await exportInvoicesCsv(
        {
          ...exportQuery,
          export_mode: exportMode,
        },
        { signal: controller.signal },
      );

      if (!result.blob || result.blob.size === 0) {
        throw new Error("Server returned an empty CSV export file.");
      }

      const downloadedName = await triggerCsvBlobDownload(
        result.blob,
        result.filename ?? buildDefaultCsvFilename(),
      );
      onExportSuccess({
        filename: downloadedName,
        exportMode,
        invoiceCount: matchingCount,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      if (
        (err instanceof DOMException && err.name === "AbortError") ||
        (err instanceof ApiClientError && err.code === "REQUEST_ABORTED")
      ) {
        return;
      }
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to generate CSV export. Please try again.");
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsExporting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isExporting) {
          if (!nextOpen) {
            setErrorMessage(null);
          }
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-[18px] font-semibold tracking-[-0.015em] text-text-primary">
            Export invoices
          </DialogTitle>
          <DialogDescription>
            Applies current filters ({matchingCount} matching invoice
            {matchingCount === 1 ? "" : "s"}). CWE-1236 Excel formula-injection
            protection active.
          </DialogDescription>
        </DialogHeader>

        {/* Active filter scope summary */}
        <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle px-3 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-text-muted">
              Included invoices
            </span>
            <Badge
              variant={mode === "demo" ? "info" : "outline"}
              shape="square"
              className="text-[11px]"
            >
              {mode === "demo" ? "Demo invoices" : "Your invoices"}
            </Badge>
          </div>
          {filterChips.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {filterChips.map((chip) => (
                <Badge
                  key={chip.key}
                  variant="outline"
                  shape="square"
                  className="bg-bg-surface text-[11px] text-text-secondary"
                >
                  {chip.label}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[12px] text-text-secondary">
              All invoices in the current list order.
            </p>
          )}
        </div>

        {/* Mode selection cards matching Figma M-04 */}
        <p className="text-[12px] leading-[18px] text-text-secondary">
          Extraction scores in the summary file are unverified estimates; sample scores are preset.
          They are not measured accuracy. Review invoice amounts before using the export.
        </p>
        <div role="radiogroup" aria-label="CSV export layout" className="space-y-2.5">
          {EXPORT_MODES.map((option) => {
            const selected = exportMode === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border px-3.5 py-2.5 transition-colors",
                  isExporting && "cursor-not-allowed opacity-70",
                  selected
                    ? "border-brand-soft-border bg-brand-soft-bg text-brand-primary"
                    : "border-border-default bg-bg-surface text-text-primary hover:bg-bg-subtle",
                )}
              >
                <input
                  type="radio"
                  name="csv-export-mode"
                  value={option.value}
                  checked={selected}
                  disabled={isExporting}
                  onChange={() => setExportMode(option.value)}
                  className="mt-0.5 size-4 accent-brand-primary"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium leading-[18px]">
                    {option.title}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-[11px] leading-[15px]",
                      selected ? "text-brand-primary/80" : "text-text-muted",
                    )}
                  >
                    {option.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>

        <div className="flex items-center gap-2 rounded-[var(--radius-sm)] border border-status-success-border/60 bg-status-success-bg/50 px-3 py-2 text-[12px] text-status-success-fg">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Neutralizes leading formula prefixes (<code>=</code>, <code>+</code>,{" "}
            <code>-</code>, <code>@</code>) while preserving exact decimal strings.
          </span>
        </div>

        {isEmptyMatch && (
          <Alert>
            <AlertTitle>No matching invoices</AlertTitle>
            <AlertDescription>
              No invoices match your active filters. Clear or broaden filters on the Invoices
              page before exporting.
            </AlertDescription>
          </Alert>
        )}

        {errorMessage && (
          <Alert variant="destructive">
            <AlertTitle>Export failed</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="default"
            disabled={isExporting || isCountLoading || isEmptyMatch}
            onClick={() => {
              void handleDownload();
            }}
          >
            {isExporting ? (
              <>
                <Spinner className="size-4" />
                <span>Generating CSV...</span>
              </>
            ) : (
              <>
                <Download className="size-4" aria-hidden="true" />
                <span>Download CSV</span>
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isExporting}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
