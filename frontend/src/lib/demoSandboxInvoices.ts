import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { tryParseScaledDecimal } from "@/lib/decimal";
import { readDemoSandboxState, type DemoSandboxState } from "@/lib/demoSandboxDashboard";
import { workspaceCache } from "@/lib/workspaceCache";
import type {
  DuplicateStatus,
  ExtractionResponse,
  InvoiceListQuery,
  InvoiceListResponse,
  InvoiceSortBy,
  InvoiceStatus,
  InvoiceSummaryItem,
  SortDirection,
} from "@/types/api";

const STATUS_LABELS: Record<InvoiceStatus, string> = {
  uploaded: "Uploaded",
  extracting: "Extracting",
  needs_review: "Pending Review",
  approved: "Approved",
  rejected: "Rejected",
  failed: "Failed",
};

const FINALIZED_STATUSES = new Set<InvoiceStatus>(["approved", "rejected"]);

export function isInvoiceDeletable(status: InvoiceStatus): boolean {
  return !FINALIZED_STATUSES.has(status);
}

export function hasActiveDemoSandboxMutations(): boolean {
  return readDemoSandboxState() !== null;
}

export function recordDemoSandboxDeletion(invoiceId: string): void {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  const current: DemoSandboxState = readDemoSandboxState() ?? {};
  const added = (current.addedInvoices ?? []).filter((item) => item.id !== invoiceId);
  const isVisitorAddedOnly = added.length !== (current.addedInvoices ?? []).length;

  const deletedSet = new Set(current.deletedIds ?? []);
  if (!isVisitorAddedOnly) {
    deletedSet.add(invoiceId);
  }

  const nextOverrides = { ...(current.overridesById ?? {}) };
  delete nextOverrides[invoiceId];

  const nextState: DemoSandboxState = {
    overridesById: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
    addedInvoices: added.length > 0 ? added : undefined,
    deletedIds: deletedSet.size > 0 ? Array.from(deletedSet) : undefined,
  };

  if (!nextState.overridesById && !nextState.addedInvoices && !nextState.deletedIds) {
    window.sessionStorage.removeItem(DEMO_SANDBOX_STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify(nextState));
  }
  workspaceCache.invalidatePrefix("demo:");
}

function compareNullableStrings(
  left: string | null | undefined,
  right: string | null | undefined,
  sortDir: SortDirection,
): number | null {
  const aMissing = !left || !left.trim();
  const bMissing = !right || !right.trim();
  if (aMissing && bMissing) return null;
  if (aMissing) return 1; // NULLS LAST
  if (bMissing) return -1;
  const cmp = left!.localeCompare(right!, undefined, { sensitivity: "base" });
  if (cmp === 0) return null;
  return sortDir === "asc" ? cmp : -cmp;
}

function compareNullableDecimals(
  left: string | null | undefined,
  right: string | null | undefined,
  sortDir: SortDirection,
): number | null {
  const aScaled = tryParseScaledDecimal(left, 2);
  const bScaled = tryParseScaledDecimal(right, 2);
  if (aScaled === null && bScaled === null) return null;
  if (aScaled === null) return 1; // NULLS LAST
  if (bScaled === null) return -1;
  if (aScaled === bScaled) return null;
  const cmp = aScaled > bScaled ? 1 : -1;
  return sortDir === "asc" ? cmp : -cmp;
}

function sortInvoiceItems(
  items: InvoiceSummaryItem[],
  sortBy: InvoiceSortBy,
  sortDir: SortDirection,
): InvoiceSummaryItem[] {
  return [...items].sort((a, b) => {
    let primary: number | null;
    if (sortBy === "invoice_date") {
      primary = compareNullableStrings(a.invoice_date, b.invoice_date, sortDir);
    } else if (sortBy === "total_amount") {
      primary = compareNullableDecimals(a.total_amount, b.total_amount, sortDir);
    } else if (sortBy === "vendor_name") {
      primary = compareNullableStrings(a.vendor_name, b.vendor_name, sortDir);
    } else if (sortBy === "invoice_number") {
      primary = compareNullableStrings(a.invoice_number, b.invoice_number, sortDir);
    } else {
      primary = compareNullableStrings(a.created_at, b.created_at, sortDir);
    }
    if (primary !== null) return primary;

    const createdTie = b.created_at.localeCompare(a.created_at);
    if (createdTie !== 0) return createdTie;
    return b.id.localeCompare(a.id);
  });
}

/**
 * Merges visitor sessionStorage DemoSandbox mutations onto base synthetic invoices and applies
 * deterministic client-side search/filter/sort/pagination matching backend contract.
 */
export function applyDemoSandboxToInvoiceList(
  baseResponse: InvoiceListResponse,
  query: InvoiceListQuery,
): InvoiceListResponse {
  const sandbox = readDemoSandboxState();
  const deletedSet = new Set(sandbox?.deletedIds ?? []);
  const overrides = sandbox?.overridesById ?? {};
  const added = sandbox?.addedInvoices ?? [];

  const mergedById = new Map<string, InvoiceSummaryItem>();
  for (const item of baseResponse.items) {
    if (deletedSet.has(item.id)) continue;
    const mut = overrides[item.id]?.next;
    const mergedStatus = mut?.status ?? item.status;
    mergedById.set(item.id, {
      ...item,
      ...mut,
      status_label: STATUS_LABELS[mergedStatus] ?? item.status_label,
    });
  }
  for (const addedItem of added) {
    if (deletedSet.has(addedItem.id)) continue;
    const mut = overrides[addedItem.id]?.next;
    const mergedStatus = mut?.status ?? addedItem.status;
    mergedById.set(addedItem.id, {
      ...addedItem,
      ...mut,
      status_label: STATUS_LABELS[mergedStatus] ?? addedItem.status_label,
    });
  }

  const needle = query.q?.trim().toLowerCase() ?? "";
  const minScaled = query.min_amount ? tryParseScaledDecimal(query.min_amount, 2) : null;
  const maxScaled = query.max_amount ? tryParseScaledDecimal(query.max_amount, 2) : null;

  const filtered = Array.from(mergedById.values()).filter((item) => {
    if (query.status && item.status !== query.status) return false;
    if (query.validation_status && item.validation_status !== query.validation_status) return false;
    if (query.duplicate_status && item.duplicate_status !== query.duplicate_status) return false;
    if (query.currency && (item.currency ?? "").toUpperCase() !== query.currency.toUpperCase()) {
      return false;
    }
    if (query.date_from) {
      if (!item.invoice_date || item.invoice_date.slice(0, 10) < query.date_from) return false;
    }
    if (query.date_to) {
      if (!item.invoice_date || item.invoice_date.slice(0, 10) > query.date_to) return false;
    }
    if (minScaled !== null) {
      const amt = tryParseScaledDecimal(item.total_amount, 2);
      if (amt === null || amt < minScaled) return false;
    }
    if (maxScaled !== null) {
      const amt = tryParseScaledDecimal(item.total_amount, 2);
      if (amt === null || amt > maxScaled) return false;
    }
    if (needle) {
      const hayVendor = (item.vendor_name ?? "").toLowerCase();
      const hayNum = (item.invoice_number ?? "").toLowerCase();
      if (!hayVendor.includes(needle) && !hayNum.includes(needle)) {
        return false;
      }
    }
    return true;
  });

  const sortBy = query.sort_by ?? "created_at";
  const sortDir = query.sort_dir ?? "desc";
  const sorted = sortInvoiceItems(filtered, sortBy, sortDir);

  const pageSize = query.page_size ?? 20;
  const page = Math.max(1, query.page ?? 1);
  const totalItems = sorted.length;
  const totalPages = totalItems > 0 ? Math.max(1, Math.ceil(totalItems / pageSize)) : 1;
  const start = (page - 1) * pageSize;

  return {
    items: sorted.slice(start, start + pageSize),
    pagination: {
      page,
      page_size: pageSize,
      total_items: totalItems,
      total_pages: totalPages,
    },
  };
}

function normalizeDuplicateKeyPart(value: string | null | undefined): string {
  return (value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Records a Public Demo sample extraction purely in the visitor's browser sessionStorage
 * without modifying shared database rows or calling live workspace caches.
 */
export function recordDemoSandboxExtraction(
  extraction: ExtractionResponse,
): InvoiceSummaryItem {
  const current: DemoSandboxState = readDemoSandboxState() ?? {};
  const deletedSet = new Set(current.deletedIds ?? []);
  deletedSet.delete(extraction.invoice_id);

  const existingAdded = (current.addedInvoices ?? []).filter(
    (item) => !deletedSet.has(item.id) && item.id !== extraction.invoice_id,
  );

  const targetVendor = normalizeDuplicateKeyPart(extraction.extracted_data.vendor_name);
  const targetNumber = normalizeDuplicateKeyPart(extraction.extracted_data.invoice_number);
  const hasSessionDuplicate =
    Boolean(targetVendor && targetNumber) &&
    existingAdded.some(
      (item) =>
        normalizeDuplicateKeyPart(item.vendor_name) === targetVendor &&
        normalizeDuplicateKeyPart(item.invoice_number) === targetNumber,
    );

  const duplicateStatus: DuplicateStatus =
    extraction.duplicate_status !== "none"
      ? extraction.duplicate_status
      : hasSessionDuplicate
        ? "potential_duplicate"
        : "none";

  const summaryItem: InvoiceSummaryItem = {
    id: extraction.invoice_id,
    status: extraction.status,
    status_label: STATUS_LABELS[extraction.status] ?? "Pending Review",
    source_type: extraction.source_type,
    vendor_name: extraction.extracted_data.vendor_name,
    invoice_number: extraction.extracted_data.invoice_number,
    invoice_date: extraction.extracted_data.invoice_date,
    due_date: extraction.extracted_data.due_date,
    currency: extraction.extracted_data.currency,
    total_amount: extraction.extracted_data.total_amount,
    ai_confidence: extraction.extracted_data.ai_confidence,
    validation_status: extraction.validation_status,
    duplicate_status: duplicateStatus,
    created_at: new Date().toISOString(),
  };

  if (typeof window !== "undefined" && window.sessionStorage) {
    const nextState: DemoSandboxState = {
      overridesById: current.overridesById,
      addedInvoices: [summaryItem, ...existingAdded],
      deletedIds: deletedSet.size > 0 ? Array.from(deletedSet) : undefined,
    };
    window.sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify(nextState));
  }

  workspaceCache.invalidatePrefix("demo:");
  return summaryItem;
}
