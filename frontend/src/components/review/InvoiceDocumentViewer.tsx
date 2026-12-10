import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Maximize2,
  Paperclip,
  RefreshCw,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { PdfCanvasRenderer } from "@/components/review/PdfCanvasRenderer";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import type { UseInvoiceDocumentResult } from "@/hooks/useInvoiceDocument";
import { formatCurrency, formatNullableField } from "@/lib/decimal";
import { FILE_INPUT_ACCEPT, formatFileSize } from "@/lib/uploadValidation";
import type { InvoiceDetailResponse, WorkspaceMode } from "@/types/api";

export interface InvoiceDocumentViewerProps {
  invoice: InvoiceDetailResponse | null;
  mode: WorkspaceMode;
  docState: UseInvoiceDocumentResult;
}

export function InvoiceDocumentViewer({
  invoice,
  mode,
  docState,
}: InvoiceDocumentViewerProps) {
  const localInputRef = React.useRef<HTMLInputElement | null>(null);

  const {
    sourceKind,
    objectUrl,
    binaryFileOrBlob,
    effectiveMimeType,
    effectiveFilename,
    isLocalReference,
    isInSessionUpload,
    errorMessage,
    localAttachError,
    zoomPercent,
    zoomMode,
    currentPage,
    numPages,
    zoomIn,
    zoomOut,
    fitToWidth,
    setPage,
    setNumPages,
    attachLocalFile,
    clearLocalAttachedFile,
    retryDocumentLoad,
    reportRenderFailure,
  } = docState;

  const handleLocalFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file) {
      attachLocalFile(file);
    }
    event.currentTarget.value = "";
  };

  const hasRenderableMedia = sourceKind === "pdf" || sourceKind === "image";
  const canZoom = hasRenderableMedia || sourceKind === "demo_facsimile";

  return (
    <Card className="flex flex-col gap-3 p-4 shadow-[var(--shadow-card)]">
      {/* Toolbar header bar (Figma S-04: Source PDF • Page X of Y | Fit Width | 100% | Zoom +/-) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-bg-muted px-3 py-2">
        <div className="min-w-0 flex items-center gap-2">
          <FileText className="size-4 shrink-0 text-brand-primary" aria-hidden="true" />
          <p className="truncate text-[12px] font-medium text-text-primary" title={effectiveFilename}>
            {sourceKind === "pdf"
              ? `Source PDF • Page ${currentPage} of ${numPages} (${effectiveFilename})`
              : sourceKind === "image"
                ? `Source Image (${effectiveMimeType?.replace("image/", "").toUpperCase() ?? "IMG"}) • ${effectiveFilename}`
                : sourceKind === "demo_facsimile"
                  ? `Synthetic Facsimile • ${effectiveFilename}`
                  : effectiveFilename}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {sourceKind === "pdf" && numPages > 1 && (
            <div className="mr-1 flex items-center gap-1 border-r border-border-strong pr-2">
              <IconButton
                size="icon-sm"
                variant="ghost"
                aria-label="Previous document page"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
              </IconButton>
              <span className="font-mono-tabular px-1 text-[11px] text-text-secondary">
                {currentPage}/{numPages}
              </span>
              <IconButton
                size="icon-sm"
                variant="ghost"
                aria-label="Next document page"
                disabled={currentPage >= numPages}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </IconButton>
            </div>
          )}

          {canZoom && (
            <>
              <Button
                type="button"
                size="sm"
                variant={zoomMode === "fit" ? "secondary" : "ghost"}
                onClick={fitToWidth}
                aria-pressed={zoomMode === "fit"}
                className="h-7 px-2 text-[11px]"
              >
                <Maximize2 className="size-3" aria-hidden="true" />
                <span>Fit Width</span>
              </Button>
              <IconButton
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom out"
                disabled={zoomMode === "custom" && zoomPercent <= 50}
                onClick={zoomOut}
              >
                <ZoomOut className="size-3.5" aria-hidden="true" />
              </IconButton>
              <span
                className="font-mono-tabular min-w-[40px] text-center text-[11px] text-text-secondary"
                data-testid="document-zoom-readout"
              >
                {zoomMode === "fit" ? "Fit" : `${zoomPercent}%`}
              </span>
              <IconButton
                size="icon-sm"
                variant="ghost"
                aria-label="Zoom in"
                disabled={zoomMode === "custom" && zoomPercent >= 200}
                onClick={zoomIn}
              >
                <ZoomIn className="size-3.5" aria-hidden="true" />
              </IconButton>
            </>
          )}

          {hasRenderableMedia && objectUrl && (
            <div className="ml-1 flex items-center gap-1 border-l border-border-strong pl-2">
              <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-[11px]">
                <a
                  href={objectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open document in new tab"
                >
                  <ExternalLink className="size-3" aria-hidden="true" />
                  <span>Open</span>
                </a>
              </Button>
              <Button asChild size="sm" variant="ghost" className="h-7 px-2 text-[11px]">
                <a
                  href={objectUrl}
                  download={effectiveFilename}
                  aria-label="Download source document"
                >
                  <Download className="size-3" aria-hidden="true" />
                  <span>Download</span>
                </a>
              </Button>
            </div>
          )}

          {isLocalReference && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearLocalAttachedFile}
              className="h-7 px-2 text-[11px] text-text-secondary hover:text-status-danger-fg"
            >
              <X className="size-3" aria-hidden="true" />
              <span>Clear Reference</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Document Viewing Stage */}
      <div className="relative min-h-[380px] overflow-auto rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle/60 p-3 lg:max-h-[calc(100vh-11.5rem)]">
        {sourceKind === "loading" && (
          <div className="flex min-h-[340px] flex-col items-center justify-center gap-3 text-center">
            <Spinner size="lg" label="Loading source document" />
            <p className="text-[13px] font-medium text-text-secondary">
              Loading source invoice document...
            </p>
          </div>
        )}

        {sourceKind === "pdf" && binaryFileOrBlob && (
          <PdfCanvasRenderer
            fileOrBlob={binaryFileOrBlob}
            currentPage={currentPage}
            zoomMode={zoomMode}
            zoomPercent={zoomPercent}
            onNumPagesChange={setNumPages}
            onRenderError={reportRenderFailure}
          />
        )}

        {sourceKind === "image" && objectUrl && (
          <div className="flex min-h-[340px] w-full items-start justify-center overflow-auto">
            <img
              src={objectUrl}
              alt={`Invoice source preview: ${effectiveFilename}`}
              onError={() =>
                reportRenderFailure("Unable to decode image file. The asset may be corrupted.")
              }
              style={
                zoomMode === "fit"
                  ? { width: "100%", maxWidth: "100%", height: "auto" }
                  : { width: `${zoomPercent}%`, maxWidth: "none", height: "auto" }
              }
              className="rounded-[var(--radius-xs)] border border-border-default bg-white shadow-[var(--shadow-card)]"
            />
          </div>
        )}

        {sourceKind === "metadata_only_privacy_card" && invoice && (
          <div className="flex min-h-[340px] flex-col justify-center">
            <div className="rounded-[var(--radius-md)] border border-border-warm bg-bg-advisory-warm p-5 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck
                  className="mt-0.5 size-5 shrink-0 text-status-warning-fg"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h3 className="text-[14px] font-semibold text-text-primary">
                    Original Document Not Stored on Server (persisted_original_file = false)
                  </h3>
                  <p className="text-[13px] leading-[19px] text-text-secondary">
                    To satisfy zero-storage privacy and free-tier memory constraints, raw uploaded
                    bytes were discarded after AI extraction. Document integrity is verified by its
                    SHA-256 fingerprint:
                  </p>
                </div>
              </div>

              <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-surface p-3 space-y-1.5 text-[12px]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-text-secondary">
                  <span className="font-medium text-text-primary">{invoice.original_filename}</span>
                  <span className="font-mono-tabular">
                    {invoice.mime_type} • {formatFileSize(invoice.file_size_bytes)}
                  </span>
                </div>
                <p
                  className="font-mono-tabular break-all text-[11px] text-brand-primary"
                  data-testid="document-sha256"
                >
                  SHA-256: {invoice.file_sha256}
                </p>
              </div>

              {localAttachError && (
                <Alert variant="destructive">
                  <AlertTitle>Local reference not attached</AlertTitle>
                  <AlertDescription>{localAttachError}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={localInputRef}
                  type="file"
                  accept={FILE_INPUT_ACCEPT}
                  onChange={handleLocalFileChange}
                  aria-label="Attach local PDF or image for visual reference"
                  className="sr-only"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => localInputRef.current?.click()}
                >
                  <Paperclip className="size-3.5" aria-hidden="true" />
                  <span>Attach Local PDF / Image for Reference</span>
                </Button>
                <span className="text-[11px] text-text-secondary">
                  Stays strictly in browser memory for side-by-side comparison; never uploaded.
                </span>
              </div>
            </div>
          </div>
        )}

        {sourceKind === "demo_facsimile" && invoice && (
          <div className="flex min-h-[340px] justify-center overflow-auto">
            <div
              style={
                zoomMode === "custom"
                  ? { width: `${Math.max(70, zoomPercent)}%`, maxWidth: "none" }
                  : undefined
              }
              className="w-full rounded-[var(--radius-sm)] border border-border-strong bg-bg-surface p-6 shadow-[var(--shadow-card)] space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-default pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[15px] font-semibold uppercase tracking-tight text-text-primary">
                      {invoice.vendor_name_extracted ?? invoice.vendor?.name ?? "Unknown Vendor"}
                    </p>
                    <Badge variant="secondary" className="text-[10px]">
                      Synthetic Facsimile
                    </Badge>
                  </div>
                  <p className="text-[12px] text-text-secondary">
                    {formatNullableField(
                      invoice.vendor_address_extracted ?? invoice.vendor?.address,
                    )}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    Tax ID: {formatNullableField(invoice.vendor_tax_id_extracted ?? invoice.vendor?.tax_id)}
                  </p>
                </div>

                <div className="text-right space-y-0.5">
                  <p className="font-mono-tabular text-[13px] font-semibold text-brand-primary">
                    {formatNullableField(invoice.invoice_number)}
                  </p>
                  <p className="font-mono-tabular text-[11px] text-text-secondary">
                    Issued: {formatNullableField(invoice.invoice_date)} • Due:{" "}
                    {formatNullableField(invoice.due_date)}
                  </p>
                </div>
              </div>

              <div className="rounded-[var(--radius-xs)] border border-border-default bg-bg-subtle p-3 space-y-2">
                <div className="grid grid-cols-12 gap-2 text-[11px] font-medium uppercase tracking-wide text-text-secondary">
                  <span className="col-span-6">Line Description</span>
                  <span className="col-span-2 text-right">Qty</span>
                  <span className="col-span-2 text-right">Rate</span>
                  <span className="col-span-2 text-right">Total</span>
                </div>
                {invoice.line_items.length === 0 ? (
                  <p className="text-[12px] text-text-secondary">No extracted line items.</p>
                ) : (
                  invoice.line_items.map((item) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 gap-2 border-t border-border-default/60 pt-1.5 text-[12px] text-text-primary"
                    >
                      <span className="col-span-6 break-words">{item.description}</span>
                      <span className="font-mono-tabular col-span-2 text-right">
                        {item.quantity ?? "—"}
                      </span>
                      <span className="font-mono-tabular col-span-2 text-right">
                        {item.unit_price ? formatCurrency(item.unit_price, invoice.currency) : "—"}
                      </span>
                      <span className="font-mono-tabular col-span-2 text-right font-medium">
                        {item.line_total ? formatCurrency(item.line_total, invoice.currency) : "—"}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div
                className={
                  invoice.validation_status === "failed"
                    ? "rounded-[var(--radius-sm)] border border-status-danger-border bg-status-danger-bg p-3 text-[12px] space-y-1"
                    : "rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-3 text-[12px] space-y-1"
                }
              >
                <p className="text-text-secondary">
                  Subtotal: {formatCurrency(invoice.subtotal_amount, invoice.currency)} | Tax:{" "}
                  {formatCurrency(invoice.tax_amount, invoice.currency)} | Discount:{" "}
                  {formatCurrency(invoice.discount_amount, invoice.currency)}
                </p>
                <p
                  className={
                    invoice.validation_status === "failed"
                      ? "font-mono-tabular font-semibold text-status-danger-fg"
                      : "font-mono-tabular font-semibold text-text-primary"
                  }
                >
                  Document Total Due: {formatCurrency(invoice.total_amount, invoice.currency)}
                </p>
              </div>
            </div>
          </div>
        )}

        {sourceKind === "error" && (
          <div className="flex min-h-[340px] flex-col justify-center gap-3 p-2">
            <Alert variant="destructive">
              <AlertTitle>Unable to display source document</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>{errorMessage ?? "The document preview failed to load or decode cleanly."}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={retryDocumentLoad}>
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Retry Document</span>
                  </Button>
                  {mode === "user" && (
                    <>
                      <input
                        ref={localInputRef}
                        type="file"
                        accept={FILE_INPUT_ACCEPT}
                        onChange={handleLocalFileChange}
                        aria-label="Attach local PDF or image fallback"
                        className="sr-only"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => localInputRef.current?.click()}
                      >
                        <Paperclip className="size-3.5" aria-hidden="true" />
                        <span>Attach Local File Instead</span>
                      </Button>
                    </>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          </div>
        )}
      </div>

      {/* Document Footer Digest */}
      {invoice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-xs)] bg-bg-muted/80 px-3 py-2 text-[11px] text-text-secondary">
          <span className="font-mono-tabular">
            SHA-256 Digest: {invoice.file_sha256.slice(0, 12)}...{invoice.file_sha256.slice(-6)}
          </span>
          <span>
            {isLocalReference
              ? "Local file reference (browser memory only)"
              : isInSessionUpload
                ? "In-session upload preview (memory only, not persisted)"
                : mode === "demo"
                  ? "Public Demo synthetic fixture"
                  : "Authorized private workspace metadata"}
          </span>
        </div>
      )}
    </Card>
  );
}
