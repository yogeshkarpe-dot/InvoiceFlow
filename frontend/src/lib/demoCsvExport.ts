import { formatScaledDecimal, tryParseScaledDecimal } from "@/lib/decimal";
import { applyDemoSandboxToInvoiceDetail } from "@/lib/demoSandboxInvoices";
import { workspaceCache } from "@/lib/workspaceCache";
import { getInvoiceDetail } from "@/services/invoicesApi";
import type {
  CsvExportMode,
  InvoiceDetailResponse,
  InvoiceSummaryItem,
} from "@/types/api";

const DANGEROUS_CSV_PREFIXES = ["=", "+", "-", "@", "\t", "\r", "\n"] as const;

const SUMMARY_CSV_HEADERS = [
  "invoice_id",
  "status",
  "vendor_name",
  "vendor_tax_id",
  "invoice_number",
  "invoice_date",
  "due_date",
  "currency",
  "po_number",
  "subtotal_amount",
  "tax_amount",
  "discount_amount",
  "total_amount",
  "validation_status",
  "duplicate_status",
  "ai_confidence",
  "reviewed_by",
  "reviewed_at",
  "rejection_reason",
] as const;

const LINE_ITEMS_CSV_HEADERS = [
  "invoice_id",
  "status",
  "vendor_name",
  "invoice_number",
  "invoice_date",
  "currency",
  "invoice_total",
  "line_order",
  "description",
  "quantity",
  "unit_price",
  "line_tax_amount",
  "line_total",
] as const;

/**
 * Neutralize CWE-1236 spreadsheet formula injection while stripping null bytes.
 * Never alters valid numeric Decimal columns rendered separately.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const text = String(value).replace(/\0/g, "");
  const trimmedLeading = text.replace(/^[ \t\r\n\v\f]+/, "");
  const startsDangerous = DANGEROUS_CSV_PREFIXES.some(
    (prefix) => text.startsWith(prefix) || trimmedLeading.startsWith(prefix),
  );
  return startsDangerous ? `'${text}` : text;
}

/**
 * Format numeric Decimal strings strictly via fixed-point BigInt scaling (zero JS float rounding).
 */
export function formatCsvFixedDecimal(
  value: string | null | undefined,
  scale: number,
): string {
  if (value === null || value === undefined || value.trim().length === 0) {
    return "";
  }
  const scaled = tryParseScaledDecimal(value, scale);
  if (scaled === null) {
    return "";
  }
  return formatScaledDecimal(scaled, scale);
}

/**
 * RFC 4180 field encoder matching Python csv.writer(lineterminator="\n").
 */
export function encodeCsvRow(cells: readonly (string | number)[]): string {
  return cells
    .map((raw) => {
      const cell = String(raw);
      if (/[",\r\n]/.test(cell)) {
        return `"${cell.replace(/"/g, '""')}"`;
      }
      return cell;
    })
    .join(",");
}

export function buildDefaultCsvFilename(dateStamp?: string): string {
  const stamp =
    dateStamp ??
    new Date()
      .toISOString()
      .slice(0, 10)
      .replace(/-/g, "");
  return `invoiceflow-export-${stamp}.csv`;
}

export function sanitizeCsvFilename(
  rawFilename: string | null | undefined,
  fallback = buildDefaultCsvFilename(),
): string {
  if (!rawFilename) return fallback;
  const leaf = rawFilename.split(/[\\/]/).pop()?.trim() ?? "";
  const printableOnly = Array.from(leaf)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join("");
  const cleaned = printableOnly
    .replace(/["<>:|?*]/g, "")
    .replace(/\.\.+/g, ".")
    .trim();
  if (!cleaned) return fallback;
  return cleaned.toLowerCase().endsWith(".csv") ? cleaned : `${cleaned}.csv`;
}

function resolveDetailVendorName(detail: InvoiceDetailResponse): string | null {
  return detail.vendor_name_extracted ?? detail.vendor?.name ?? null;
}

function resolveDetailVendorTaxId(detail: InvoiceDetailResponse): string | null {
  return detail.vendor_tax_id_extracted ?? detail.vendor?.tax_id ?? null;
}

/**
 * Render filtered Demo + DemoSandbox invoice details into an RFC 4180 & CWE-1236 safe CSV string
 * mirroring backend `app/services/csv_export.py` columns and Decimal formatting identically.
 */
export function renderDemoInvoicesCsv(
  details: readonly InvoiceDetailResponse[],
  exportMode: CsvExportMode,
): string {
  const lines: string[] = [];

  if (exportMode === "line_items") {
    lines.push(encodeCsvRow(LINE_ITEMS_CSV_HEADERS));
    for (const inv of details) {
      const vendorName = resolveDetailVendorName(inv);
      const sortedItems = [...inv.line_items].sort((a, b) => a.line_order - b.line_order);
      if (sortedItems.length === 0) {
        lines.push(
          encodeCsvRow([
            inv.id,
            sanitizeCsvCell(inv.status),
            sanitizeCsvCell(vendorName),
            sanitizeCsvCell(inv.invoice_number),
            inv.invoice_date ?? "",
            sanitizeCsvCell(inv.currency),
            formatCsvFixedDecimal(inv.total_amount, 2),
            "",
            "",
            "",
            "",
            "",
            "",
          ]),
        );
        continue;
      }
      for (const item of sortedItems) {
        lines.push(
          encodeCsvRow([
            inv.id,
            sanitizeCsvCell(inv.status),
            sanitizeCsvCell(vendorName),
            sanitizeCsvCell(inv.invoice_number),
            inv.invoice_date ?? "",
            sanitizeCsvCell(inv.currency),
            formatCsvFixedDecimal(inv.total_amount, 2),
            item.line_order,
            sanitizeCsvCell(item.description),
            formatCsvFixedDecimal(item.quantity, 4),
            formatCsvFixedDecimal(item.unit_price, 4),
            formatCsvFixedDecimal(item.tax_amount, 2),
            formatCsvFixedDecimal(item.line_total, 2),
          ]),
        );
      }
    }
    return `${lines.join("\n")}\n`;
  }

  lines.push(encodeCsvRow(SUMMARY_CSV_HEADERS));
  for (const inv of details) {
    lines.push(
      encodeCsvRow([
        inv.id,
        sanitizeCsvCell(inv.status),
        sanitizeCsvCell(resolveDetailVendorName(inv)),
        sanitizeCsvCell(resolveDetailVendorTaxId(inv)),
        sanitizeCsvCell(inv.invoice_number),
        inv.invoice_date ?? "",
        inv.due_date ?? "",
        sanitizeCsvCell(inv.currency),
        sanitizeCsvCell(inv.po_number),
        formatCsvFixedDecimal(inv.subtotal_amount, 2),
        formatCsvFixedDecimal(inv.tax_amount, 2),
        formatCsvFixedDecimal(inv.discount_amount, 2),
        formatCsvFixedDecimal(inv.total_amount, 2),
        sanitizeCsvCell(inv.validation_status),
        sanitizeCsvCell(inv.duplicate_status),
        formatCsvFixedDecimal(inv.ai_confidence, 3),
        sanitizeCsvCell(inv.reviewed_by),
        inv.reviewed_at ?? "",
        sanitizeCsvCell(inv.rejection_reason),
      ]),
    );
  }
  return `${lines.join("\n")}\n`;
}

function buildMinimalDetailFromSummary(summary: InvoiceSummaryItem): InvoiceDetailResponse {
  return {
    id: summary.id,
    is_demo: true,
    status: summary.status,
    status_label: summary.status_label,
    source_type: summary.source_type,
    original_filename: `${summary.invoice_number ?? summary.id}.pdf`,
    mime_type: "application/pdf",
    file_size_bytes: 0,
    file_sha256: "",
    demo_asset_key: null,
    vendor: summary.vendor_name
      ? { id: `${summary.id}-vendor`, name: summary.vendor_name, tax_id: null, email: null, address: null }
      : null,
    vendor_name_extracted: summary.vendor_name,
    vendor_tax_id_extracted: null,
    vendor_email_extracted: null,
    vendor_address_extracted: null,
    invoice_number: summary.invoice_number,
    invoice_date: summary.invoice_date,
    due_date: summary.due_date,
    currency: summary.currency,
    po_number: null,
    payment_terms: null,
    subtotal_amount: null,
    tax_amount: null,
    discount_amount: null,
    total_amount: summary.total_amount,
    ai_confidence: summary.ai_confidence,
    ai_model: null,
    ai_prompt_version: null,
    raw_extraction_json: null,
    extraction_error: null,
    validation_status: summary.validation_status,
    validation_issues: [],
    duplicate_status: summary.duplicate_status,
    duplicate_of_invoice_id: null,
    duplicate_details: [],
    review_notes: null,
    rejection_reason: null,
    reviewed_by: null,
    reviewed_at: null,
    line_items: [],
    audit_events: [],
    created_at: summary.created_at,
    updated_at: summary.created_at,
  };
}

/**
 * Resolve full Demo + DemoSandbox details for the currently filtered synthetic summary items
 * without ever invoking authenticated live export endpoints.
 */
export async function resolveDemoExportDetails(
  items: readonly InvoiceSummaryItem[],
  resetVersion: number,
  signal?: AbortSignal,
): Promise<InvoiceDetailResponse[]> {
  return Promise.all(
    items.map(async (item) => {
      const sandboxApplied = applyDemoSandboxToInvoiceDetail(item.id, null);
      if (sandboxApplied) {
        return sandboxApplied;
      }
      const cacheKey = `demo:invoice-detail:v${resetVersion}:${item.id}`;
      const cached = workspaceCache.get<InvoiceDetailResponse>(cacheKey);
      if (cached) {
        return applyDemoSandboxToInvoiceDetail(item.id, cached) ?? cached;
      }
      try {
        const fetched = await getInvoiceDetail("demo", item.id, { signal });
        workspaceCache.set(cacheKey, fetched);
        return applyDemoSandboxToInvoiceDetail(item.id, fetched) ?? fetched;
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          throw err;
        }
        return buildMinimalDetailFromSummary(item);
      }
    }),
  );
}

/**
 * Trigger a memory-safe CSV download and immediately clean up DOM anchor & Object URL.
 */
export async function triggerCsvBlobDownload(
  blob: Blob,
  filename?: string | null,
): Promise<string> {
  const safeName = sanitizeCsvFilename(filename);
  if (
    typeof document === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    throw new Error("Browser file download is unavailable in this environment.");
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = safeName;
  anchor.rel = "noopener noreferrer";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    await Promise.resolve();
    if (typeof URL.revokeObjectURL === "function") {
      URL.revokeObjectURL(objectUrl);
    }
  }
  return safeName;
}
