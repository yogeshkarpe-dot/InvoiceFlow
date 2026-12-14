import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { tryParseScaledDecimal } from "@/lib/decimal";
import { readDemoSandboxState, type DemoSandboxState } from "@/lib/demoSandboxDashboard";
import { workspaceCache } from "@/lib/workspaceCache";
import type {
  AuditEventResponse,
  AuditListQuery,
  DuplicateMatchResponse,
  DuplicateStatus,
  ExtractionResponse,
  GlobalAuditEventListResponse,
  InvoiceApproveRequest,
  InvoiceDetailResponse,
  InvoiceLineItemResponse,
  InvoiceListQuery,
  InvoiceListResponse,
  InvoiceRejectRequest,
  InvoiceSortBy,
  InvoiceStatus,
  InvoiceSummaryItem,
  InvoiceUpdateRequest,
  SandboxValidateResponse,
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

export function recordDemoSandboxDeletion(
  invoiceId: string,
  deletedInvoice?: Pick<InvoiceSummaryItem, "invoice_number" | "vendor_name"> | null,
): void {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  const current: DemoSandboxState = readDemoSandboxState() ?? {};
  const existingOverrideDetail =
    current.detailOverridesById?.[invoiceId] ?? current.extractedDetailsById?.[invoiceId];
  const resolvedInvoiceNumber =
    deletedInvoice?.invoice_number ??
    existingOverrideDetail?.invoice_number ??
    current.overridesById?.[invoiceId]?.next?.invoice_number ??
    current.overridesById?.[invoiceId]?.previous?.invoice_number ??
    null;
  const resolvedVendorName =
    deletedInvoice?.vendor_name ??
    existingOverrideDetail?.vendor_name_extracted ??
    existingOverrideDetail?.vendor?.name ??
    current.overridesById?.[invoiceId]?.next?.vendor_name ??
    current.overridesById?.[invoiceId]?.previous?.vendor_name ??
    null;

  const added = (current.addedInvoices ?? []).filter((item) => item.id !== invoiceId);
  const isVisitorAddedOnly = added.length !== (current.addedInvoices ?? []).length;

  const deletedSet = new Set(current.deletedIds ?? []);
  if (!isVisitorAddedOnly) {
    deletedSet.add(invoiceId);
  }

  const nextOverrides = { ...(current.overridesById ?? {}) };
  delete nextOverrides[invoiceId];
  const nextDetailOverrides = { ...(current.detailOverridesById ?? {}) };
  delete nextDetailOverrides[invoiceId];
  const nextExtractedDetails = { ...(current.extractedDetailsById ?? {}) };
  delete nextExtractedDetails[invoiceId];

  const remainingSandboxEvents = (current.sandboxAuditEvents ?? []).filter(
    (ev) => ev.invoice_id !== invoiceId,
  );
  const deletionEvent: AuditEventResponse = {
    id: `${invoiceId}-ev-del-${Date.now()}`,
    invoice_id: null,
    invoice_number: resolvedInvoiceNumber,
    vendor_name: resolvedVendorName,
    event_type: "invoice.deleted",
    actor_type: "demo_visitor",
    actor_label: "Public Demo Visitor (Sandbox)",
    summary: `Simulated deletion of draft invoice ${resolvedInvoiceNumber ?? invoiceId}.`,
    metadata_json: {
      deleted_invoice_id: invoiceId,
      invoice_number: resolvedInvoiceNumber,
      simulated_sandbox: true,
    },
    created_at: new Date().toISOString(),
  };
  const nextSandboxEvents = [deletionEvent, ...remainingSandboxEvents];

  const nextState: DemoSandboxState = {
    overridesById: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
    detailOverridesById:
      Object.keys(nextDetailOverrides).length > 0 ? nextDetailOverrides : undefined,
    extractedDetailsById:
      Object.keys(nextExtractedDetails).length > 0 ? nextExtractedDetails : undefined,
    addedInvoices: added.length > 0 ? added : undefined,
    deletedIds: deletedSet.size > 0 ? Array.from(deletedSet) : undefined,
    sandboxAuditEvents: nextSandboxEvents.length > 0 ? nextSandboxEvents : undefined,
  };

  window.sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify(nextState));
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
    if (query.flagged && item.validation_status !== "failed" && item.duplicate_status !== "potential_duplicate") return false;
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
  return (value ?? "")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "")
    .toLowerCase();
}

function isWithinDays(leftDate: string | null | undefined, rightDate: string | null | undefined, maxDays: number): boolean {
  if (!leftDate || !rightDate) return false;
  const a = Date.parse(leftDate.slice(0, 10) + "T00:00:00Z");
  const b = Date.parse(rightDate.slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  return Math.abs(a - b) <= maxDays * 86_400_000;
}

function computeDemoSandboxDuplicatesForExtraction(
  extraction: ExtractionResponse,
  existingAdded: InvoiceSummaryItem[],
  extractedDetailsById: Record<string, InvoiceDetailResponse>,
): { status: DuplicateStatus; details: DuplicateMatchResponse[] } {
  if (extraction.duplicate_status !== "none") {
    return {
      status: extraction.duplicate_status,
      details: extraction.duplicate_details,
    };
  }

  const targetVendor = normalizeDuplicateKeyPart(extraction.extracted_data.vendor_name);
  const targetNumber = normalizeDuplicateKeyPart(extraction.extracted_data.invoice_number);
  const targetTotal = tryParseScaledDecimal(extraction.extracted_data.total_amount, 2);
  const targetDate = extraction.extracted_data.invoice_date;
  const targetSha = extraction.metadata.file_sha256;

  // Gather active non-rejected candidates already present in visitor sandbox + cached base demo list
  const candidateMap = new Map<string, InvoiceSummaryItem>();
  for (const cacheKey of workspaceCache.keys()) {
    if (!cacheKey.startsWith("demo:invoices:")) continue;
    const cached = workspaceCache.get<{ response?: InvoiceListResponse }>(cacheKey);
    for (const item of cached?.response?.items ?? []) {
      if (item.id !== extraction.invoice_id && item.status !== "rejected") {
        candidateMap.set(item.id, item);
      }
    }
  }
  for (const item of existingAdded) {
    if (item.id !== extraction.invoice_id && item.status !== "rejected") {
      candidateMap.set(item.id, item);
    }
  }

  const matches: DuplicateMatchResponse[] = [];
  for (const cand of candidateMap.values()) {
    const candDetail = extractedDetailsById[cand.id];
    const candSha = candDetail?.file_sha256;
    if (targetSha && candSha && candSha === targetSha) {
      matches.push({
        matched_invoice_id: cand.id,
        matched_invoice_number: cand.invoice_number,
        matched_vendor_name: cand.vendor_name,
        signal_type: "exact_file_duplicate",
        severity: "high",
        reason: "Exact SHA-256 file hash matches an existing active invoice in Demo Sandbox.",
      });
      continue;
    }

    const candVendor = normalizeDuplicateKeyPart(cand.vendor_name);
    const candNumber = normalizeDuplicateKeyPart(cand.invoice_number);
    if (targetVendor && targetNumber && candVendor === targetVendor && candNumber === targetNumber) {
      matches.push({
        matched_invoice_id: cand.id,
        matched_invoice_number: cand.invoice_number,
        matched_vendor_name: cand.vendor_name,
        signal_type: "vendor_invoice_number_duplicate",
        severity: "high",
        reason: "Normalized vendor and invoice identifier match an existing active invoice.",
      });
      continue;
    }

    const candTotal = tryParseScaledDecimal(cand.total_amount, 2);
    if (
      targetVendor &&
      candVendor === targetVendor &&
      targetTotal !== null &&
      candTotal !== null &&
      targetTotal === candTotal &&
      isWithinDays(targetDate, cand.invoice_date, 3)
    ) {
      matches.push({
        matched_invoice_id: cand.id,
        matched_invoice_number: cand.invoice_number,
        matched_vendor_name: cand.vendor_name,
        signal_type: "near_duplicate",
        severity: "medium",
        reason: `Same vendor, identical total (${extraction.extracted_data.total_amount}), and invoice date within ±3 days.`,
      });
    }
  }

  matches.sort((a, b) => (a.severity === "high" ? 0 : 1) - (b.severity === "high" ? 0 : 1));
  return {
    status: matches.length > 0 ? "potential_duplicate" : "none",
    details: matches,
  };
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

  const dupComputed = computeDemoSandboxDuplicatesForExtraction(
    extraction,
    existingAdded,
    current.extractedDetailsById ?? {},
  );
  const duplicateStatus = dupComputed.status;
  const duplicateDetails = dupComputed.details;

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

  const nowIso = new Date().toISOString();
  const detailLineItems: InvoiceLineItemResponse[] = extraction.extracted_data.line_items.map(
    (li, idx) => ({
      id: `${extraction.invoice_id}-line-${idx + 1}`,
      line_order: li.line_order,
      description: li.description ?? `Line item ${li.line_order}`,
      quantity: li.quantity,
      unit_price: li.unit_price,
      tax_amount: li.tax_amount,
      line_total: li.line_total,
    }),
  );

  const syntheticDetail: InvoiceDetailResponse = {
    id: extraction.invoice_id,
    is_demo: true,
    status: extraction.status,
    status_label: STATUS_LABELS[extraction.status] ?? "Pending Review",
    source_type: extraction.source_type,
    original_filename: extraction.metadata.original_filename,
    mime_type: extraction.metadata.mime_type,
    file_size_bytes: extraction.metadata.file_size_bytes,
    file_sha256: extraction.metadata.file_sha256,
    demo_asset_key: extraction.demo_asset_key,
    vendor: extraction.extracted_data.vendor_name
      ? {
          id: `${extraction.invoice_id}-vendor`,
          name: extraction.extracted_data.vendor_name,
          tax_id: extraction.extracted_data.vendor_tax_id,
          email: extraction.extracted_data.vendor_email,
          address: extraction.extracted_data.vendor_address,
        }
      : null,
    vendor_name_extracted: extraction.extracted_data.vendor_name,
    vendor_tax_id_extracted: extraction.extracted_data.vendor_tax_id,
    vendor_email_extracted: extraction.extracted_data.vendor_email,
    vendor_address_extracted: extraction.extracted_data.vendor_address,
    invoice_number: extraction.extracted_data.invoice_number,
    invoice_date: extraction.extracted_data.invoice_date,
    due_date: extraction.extracted_data.due_date,
    currency: extraction.extracted_data.currency,
    po_number: extraction.extracted_data.po_number,
    payment_terms: extraction.extracted_data.payment_terms,
    subtotal_amount: extraction.extracted_data.subtotal_amount,
    tax_amount: extraction.extracted_data.tax_amount,
    discount_amount: extraction.extracted_data.discount_amount,
    total_amount: extraction.extracted_data.total_amount,
    ai_confidence: extraction.extracted_data.ai_confidence,
    ai_model: extraction.metadata.model,
    ai_prompt_version: extraction.metadata.prompt_version,
    raw_extraction_json: extraction.extracted_data as unknown as Record<string, unknown>,
    extraction_error: null,
    validation_status: extraction.validation_status,
    validation_issues: extraction.validation_issues,
    duplicate_status: duplicateStatus,
    duplicate_of_invoice_id: duplicateDetails[0]?.matched_invoice_id ?? null,
    duplicate_details: duplicateDetails,
    review_notes: null,
    rejection_reason: null,
    reviewed_by: null,
    reviewed_at: null,
    line_items: detailLineItems,
    audit_events: [
      {
        id: `${extraction.invoice_id}-ev-extracted`,
        invoice_id: extraction.invoice_id,
        invoice_number: extraction.extracted_data.invoice_number,
        vendor_name: extraction.extracted_data.vendor_name,
        event_type: "invoice.extracted",
        actor_type: "system",
        actor_label: extraction.metadata.model,
        summary: `Sample invoice added: ${extraction.metadata.original_filename}.`,
        metadata_json: {
          demo_asset_key: extraction.demo_asset_key,
          validation_status: extraction.validation_status,
        },
        created_at: nowIso,
      },
    ],
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (typeof window !== "undefined" && window.sessionStorage) {
    const nextExtracted = {
      ...(current.extractedDetailsById ?? {}),
      [extraction.invoice_id]: syntheticDetail,
    };
    const nextState: DemoSandboxState = {
      overridesById: current.overridesById,
      detailOverridesById: current.detailOverridesById,
      extractedDetailsById: nextExtracted,
      addedInvoices: [summaryItem, ...existingAdded],
      deletedIds: deletedSet.size > 0 ? Array.from(deletedSet) : undefined,
      sandboxAuditEvents: current.sandboxAuditEvents,
    };
    window.sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify(nextState));
  }

  workspaceCache.invalidatePrefix("demo:");
  return summaryItem;
}

export function getDemoSandboxExtractedDetail(
  invoiceId: string,
): InvoiceDetailResponse | null {
  const sandbox = readDemoSandboxState();
  if (!sandbox) return null;
  if ((sandbox.deletedIds ?? []).includes(invoiceId)) return null;
  return (
    sandbox.detailOverridesById?.[invoiceId] ??
    sandbox.extractedDetailsById?.[invoiceId] ??
    null
  );
}

export function applyDemoSandboxToInvoiceDetail(
  invoiceId: string,
  baseDetail: InvoiceDetailResponse | null,
): InvoiceDetailResponse | null {
  const sandbox = readDemoSandboxState();
  if (!sandbox) return baseDetail;
  if ((sandbox.deletedIds ?? []).includes(invoiceId)) {
    return null;
  }
  const overridden = sandbox.detailOverridesById?.[invoiceId];
  if (overridden) {
    return overridden;
  }
  const extracted = sandbox.extractedDetailsById?.[invoiceId];
  if (extracted) {
    return extracted;
  }
  return baseDetail;
}

function buildSimulatedUpdatedDetail(
  baseDetail: InvoiceDetailResponse,
  payload: InvoiceUpdateRequest,
  validateResp: SandboxValidateResponse,
): { updated: InvoiceDetailResponse; changedCount: number } {
  const changedFields: Record<string, Record<string, unknown>> = {};
  const comparePairs: Array<
    [keyof InvoiceUpdateRequest, unknown, unknown]
  > = [
    ["vendor_name", baseDetail.vendor_name_extracted, payload.vendor_name],
    ["vendor_tax_id", baseDetail.vendor_tax_id_extracted, payload.vendor_tax_id],
    ["vendor_email", baseDetail.vendor_email_extracted, payload.vendor_email],
    ["vendor_address", baseDetail.vendor_address_extracted, payload.vendor_address],
    ["invoice_number", baseDetail.invoice_number, payload.invoice_number],
    ["invoice_date", baseDetail.invoice_date, payload.invoice_date],
    ["due_date", baseDetail.due_date, payload.due_date],
    ["currency", baseDetail.currency, payload.currency],
    ["po_number", baseDetail.po_number, payload.po_number],
    ["payment_terms", baseDetail.payment_terms, payload.payment_terms],
    ["subtotal_amount", baseDetail.subtotal_amount, payload.subtotal_amount],
    ["tax_amount", baseDetail.tax_amount, payload.tax_amount],
    ["discount_amount", baseDetail.discount_amount, payload.discount_amount],
    ["total_amount", baseDetail.total_amount, payload.total_amount],
    ["review_notes", baseDetail.review_notes, payload.review_notes],
  ];

  for (const [key, before, after] of comparePairs) {
    if (key in payload && before !== after) {
      changedFields[key] = { before: before ?? null, after: after ?? null };
    }
  }

  const nextLineItems: InvoiceLineItemResponse[] = payload.line_items
    ? payload.line_items.map((item, idx) => ({
        id:
          baseDetail.line_items[idx]?.id ??
          `${baseDetail.id}-line-${Date.now()}-${idx + 1}`,
        line_order: item.line_order,
        description: item.description,
        quantity: item.quantity ?? null,
        unit_price: item.unit_price ?? null,
        tax_amount: item.tax_amount ?? null,
        line_total: item.line_total ?? null,
      }))
    : baseDetail.line_items;

  if (payload.line_items) {
    changedFields.line_items = {
      before_count: baseDetail.line_items.length,
      after_count: nextLineItems.length,
    };
  }

  const nextStatus: InvoiceStatus =
    baseDetail.status === "failed" ? "needs_review" : baseDetail.status;
  const nowIso = new Date().toISOString();

  const targetInvNumber =
    "invoice_number" in payload ? (payload.invoice_number ?? null) : baseDetail.invoice_number;
  const targetVendorName =
    "vendor_name" in payload
      ? (payload.vendor_name ?? null)
      : (baseDetail.vendor_name_extracted ?? baseDetail.vendor?.name ?? null);

  const newEvents: AuditEventResponse[] = [];
  newEvents.push({
    id: `${baseDetail.id}-ev-val-${Date.now()}`,
    invoice_id: baseDetail.id,
    invoice_number: targetInvNumber,
    vendor_name: targetVendorName,
    event_type: "invoice.validated",
    actor_type: "system",
    actor_label: "Deterministic Validator (Sandbox)",
    summary: `Re-validated invoice after edit (${validateResp.validation_status}).`,
    metadata_json: {
      validation_status: validateResp.validation_status,
      issue_count: validateResp.validation_issues.length,
    },
    created_at: nowIso,
  });
  if (Object.keys(changedFields).length > 0) {
    newEvents.push({
      id: `${baseDetail.id}-ev-upd-${Date.now()}`,
      invoice_id: baseDetail.id,
      invoice_number: targetInvNumber,
      vendor_name: targetVendorName,
      event_type: "invoice.updated",
      actor_type: "demo_visitor",
      actor_label: "Public Demo Visitor",
      summary: `Updated ${Object.keys(changedFields).length} invoice detail(s) in demo mode.`,
      metadata_json: { changed_fields: changedFields },
      created_at: nowIso,
    });
  }

  const nextVendorName =
    "vendor_name" in payload ? (payload.vendor_name ?? null) : baseDetail.vendor_name_extracted;

  const updated: InvoiceDetailResponse = {
    ...baseDetail,
    status: nextStatus,
    status_label: STATUS_LABELS[nextStatus] ?? baseDetail.status_label,
    vendor_name_extracted: nextVendorName,
    vendor_tax_id_extracted:
      "vendor_tax_id" in payload ? (payload.vendor_tax_id ?? null) : baseDetail.vendor_tax_id_extracted,
    vendor_email_extracted:
      "vendor_email" in payload ? (payload.vendor_email ?? null) : baseDetail.vendor_email_extracted,
    vendor_address_extracted:
      "vendor_address" in payload ? (payload.vendor_address ?? null) : baseDetail.vendor_address_extracted,
    vendor: nextVendorName
      ? {
          id: baseDetail.vendor?.id ?? `${baseDetail.id}-vendor`,
          name: nextVendorName,
          tax_id:
            "vendor_tax_id" in payload
              ? (payload.vendor_tax_id ?? null)
              : baseDetail.vendor_tax_id_extracted,
          email:
            "vendor_email" in payload
              ? (payload.vendor_email ?? null)
              : baseDetail.vendor_email_extracted,
          address:
            "vendor_address" in payload
              ? (payload.vendor_address ?? null)
              : baseDetail.vendor_address_extracted,
        }
      : null,
    invoice_number:
      "invoice_number" in payload ? (payload.invoice_number ?? null) : baseDetail.invoice_number,
    invoice_date:
      "invoice_date" in payload ? (payload.invoice_date ?? null) : baseDetail.invoice_date,
    due_date: "due_date" in payload ? (payload.due_date ?? null) : baseDetail.due_date,
    currency: "currency" in payload ? (payload.currency ?? null) : baseDetail.currency,
    po_number: "po_number" in payload ? (payload.po_number ?? null) : baseDetail.po_number,
    payment_terms:
      "payment_terms" in payload ? (payload.payment_terms ?? null) : baseDetail.payment_terms,
    subtotal_amount:
      "subtotal_amount" in payload ? (payload.subtotal_amount ?? null) : baseDetail.subtotal_amount,
    tax_amount: "tax_amount" in payload ? (payload.tax_amount ?? null) : baseDetail.tax_amount,
    discount_amount:
      "discount_amount" in payload ? (payload.discount_amount ?? null) : baseDetail.discount_amount,
    total_amount:
      "total_amount" in payload ? (payload.total_amount ?? null) : baseDetail.total_amount,
    review_notes:
      "review_notes" in payload ? (payload.review_notes ?? null) : baseDetail.review_notes,
    validation_status: validateResp.validation_status,
    validation_issues: validateResp.validation_issues,
    line_items: nextLineItems,
    audit_events: [...newEvents, ...baseDetail.audit_events],
    updated_at: nowIso,
  };

  return { updated, changedCount: Object.keys(changedFields).length };
}

function persistUpdatedDemoDetail(
  baseDetail: InvoiceDetailResponse,
  updated: InvoiceDetailResponse,
): InvoiceDetailResponse {
  const current: DemoSandboxState = readDemoSandboxState() ?? {};

  const isVisitorAdded = Boolean(current.extractedDetailsById?.[baseDetail.id]);
  const nextExtracted = { ...(current.extractedDetailsById ?? {}) };
  const nextDetailOverrides = { ...(current.detailOverridesById ?? {}) };
  const nextOverrides = { ...(current.overridesById ?? {}) };
  let nextAdded = [...(current.addedInvoices ?? [])];

  const updatedSummaryFields = {
    status: updated.status,
    vendor_name: updated.vendor_name_extracted ?? updated.vendor?.name ?? null,
    invoice_number: updated.invoice_number,
    invoice_date: updated.invoice_date,
    due_date: updated.due_date,
    currency: updated.currency,
    total_amount: updated.total_amount,
    validation_status: updated.validation_status,
    duplicate_status: updated.duplicate_status,
  };

  if (isVisitorAdded) {
    nextExtracted[baseDetail.id] = updated;
    nextAdded = nextAdded.map((item) =>
      item.id === baseDetail.id
        ? {
            ...item,
            ...updatedSummaryFields,
            status_label: updated.status_label,
          }
        : item,
    );
  } else {
    nextDetailOverrides[baseDetail.id] = updated;
    const prevMutation = nextOverrides[baseDetail.id];
    const previousSnap = prevMutation?.previous ?? {
      id: baseDetail.id,
      status: baseDetail.status,
      vendor_name: baseDetail.vendor_name_extracted ?? baseDetail.vendor?.name ?? null,
      invoice_number: baseDetail.invoice_number,
      invoice_date: baseDetail.invoice_date,
      currency: baseDetail.currency,
      total_amount: baseDetail.total_amount,
      validation_status: baseDetail.validation_status,
      duplicate_status: baseDetail.duplicate_status,
      created_at: baseDetail.created_at,
    };
    nextOverrides[baseDetail.id] = {
      previous: previousSnap,
      next: updatedSummaryFields,
    };
  }

  if (typeof window !== "undefined" && window.sessionStorage) {
    const nextState: DemoSandboxState = {
      overridesById: Object.keys(nextOverrides).length > 0 ? nextOverrides : undefined,
      detailOverridesById:
        Object.keys(nextDetailOverrides).length > 0 ? nextDetailOverrides : undefined,
      extractedDetailsById:
        Object.keys(nextExtracted).length > 0 ? nextExtracted : undefined,
      addedInvoices: nextAdded.length > 0 ? nextAdded : undefined,
      deletedIds: current.deletedIds,
      sandboxAuditEvents: current.sandboxAuditEvents,
    };
    window.sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, JSON.stringify(nextState));
  }

  workspaceCache.invalidatePrefix("demo:");
  return updated;
}

/**
 * Records a simulated correction in Public Demo visitor sessionStorage, syncing detail, list,
 * and dashboard views cleanly without mutating backend PostgreSQL rows.
 */
export function recordDemoSandboxCorrection(
  baseDetail: InvoiceDetailResponse,
  payload: InvoiceUpdateRequest,
  validateResp: SandboxValidateResponse,
): InvoiceDetailResponse {
  const { updated } = buildSimulatedUpdatedDetail(baseDetail, payload, validateResp);
  return persistUpdatedDemoDetail(baseDetail, updated);
}

/**
 * Executes a simulated approval or permanent rejection strictly inside the visitor's Demo Sandbox
 * sessionStorage using identical domain validation and duplicate override rules.
 */
export function recordDemoSandboxDecision(
  baseDetail: InvoiceDetailResponse,
  decision:
    | { action: "approve"; payload: InvoiceApproveRequest }
    | { action: "reject"; payload: InvoiceRejectRequest },
): InvoiceDetailResponse {
  const nowIso = new Date().toISOString();

  if (decision.action === "approve") {
    if (baseDetail.status === "approved") {
      return baseDetail;
    }
    if (baseDetail.status !== "needs_review") {
      throw new Error(`Cannot approve invoice in status '${baseDetail.status}'.`);
    }
    const hasBlockingErrors =
      baseDetail.validation_status === "failed" ||
      baseDetail.validation_issues.some((issue) => issue.severity === "error");
    if (hasBlockingErrors) {
      throw new Error("Cannot approve invoice while deterministic validation has errors.");
    }
    const cleanedOverrideReason = (decision.payload.duplicate_override_reason ?? "").trim();
    if (
      baseDetail.duplicate_status === "potential_duplicate" &&
      (!decision.payload.confirm_duplicate_override || cleanedOverrideReason.length < 5)
    ) {
      throw new Error(
        "Potential duplicate invoice requires explicit confirmation and an override reason of at least 5 characters.",
      );
    }

    const noteParts = [decision.payload.notes?.trim(), cleanedOverrideReason].filter(
      (part): part is string => Boolean(part && part.length > 0),
    );
    const mergedNotes =
      noteParts.length > 0 ? noteParts.join(" | ") : baseDetail.review_notes;
    const metadata: Record<string, unknown> = {
      previous_status: baseDetail.status,
      new_status: "approved",
      validation_status: baseDetail.validation_status,
      duplicate_status: baseDetail.duplicate_status,
      simulated_sandbox: true,
    };
    if (cleanedOverrideReason) {
      metadata.duplicate_override_reason = cleanedOverrideReason;
    }
    if (decision.payload.notes?.trim()) {
      metadata.notes = decision.payload.notes.trim();
    }

    const approvedEvent: AuditEventResponse = {
      id: `${baseDetail.id}-ev-app-${Date.now()}`,
      invoice_id: baseDetail.id,
      invoice_number: baseDetail.invoice_number,
      vendor_name: baseDetail.vendor_name_extracted ?? baseDetail.vendor?.name ?? null,
      event_type: "invoice.approved",
      actor_type: "demo_visitor",
      actor_label: "Public Demo Visitor (Sandbox)",
      summary:
        `Simulated approval of ${baseDetail.invoice_number ?? baseDetail.id}` +
        (cleanedOverrideReason ? " with duplicate override." : "."),
      metadata_json: metadata,
      created_at: nowIso,
    };

    const updated: InvoiceDetailResponse = {
      ...baseDetail,
      status: "approved",
      status_label: STATUS_LABELS.approved,
      review_notes: mergedNotes,
      reviewed_by: "Public Demo Visitor (Simulated)",
      reviewed_at: nowIso,
      updated_at: nowIso,
      audit_events: [approvedEvent, ...baseDetail.audit_events],
    };
    return persistUpdatedDemoDetail(baseDetail, updated);
  }

  // Rejection flow
  if (baseDetail.status !== "needs_review" && baseDetail.status !== "failed") {
    throw new Error(`Cannot reject invoice in status '${baseDetail.status}'.`);
  }
  const cleanedRejectReason = decision.payload.rejection_reason.trim();
  if (cleanedRejectReason.length < 5) {
    throw new Error("rejection_reason must contain at least 5 characters.");
  }

  const rejectedEvent: AuditEventResponse = {
    id: `${baseDetail.id}-ev-rej-${Date.now()}`,
    invoice_id: baseDetail.id,
    invoice_number: baseDetail.invoice_number,
    vendor_name: baseDetail.vendor_name_extracted ?? baseDetail.vendor?.name ?? null,
    event_type: "invoice.rejected",
    actor_type: "demo_visitor",
    actor_label: "Public Demo Visitor (Sandbox)",
    summary: `Simulated rejection of ${baseDetail.invoice_number ?? baseDetail.id}.`,
    metadata_json: {
      previous_status: baseDetail.status,
      new_status: "rejected",
      rejection_reason: cleanedRejectReason,
      simulated_sandbox: true,
    },
    created_at: nowIso,
  };

  const updated: InvoiceDetailResponse = {
    ...baseDetail,
    status: "rejected",
    status_label: STATUS_LABELS.rejected,
    rejection_reason: cleanedRejectReason,
    reviewed_by: "Public Demo Visitor (Simulated)",
    reviewed_at: nowIso,
    updated_at: nowIso,
    audit_events: [rejectedEvent, ...baseDetail.audit_events],
  };
  return persistUpdatedDemoDetail(baseDetail, updated);
}

/**
 * Merges visitor sessionStorage DemoSandbox audit activity cleanly onto base synthetic demo events,
 * applying deterministic filtering, chronological tie-breaking (created_at DESC, id DESC), and pagination.
 */
export function applyDemoSandboxToAuditEvents(
  baseResponse: GlobalAuditEventListResponse,
  query: AuditListQuery,
): GlobalAuditEventListResponse {
  const sandbox = readDemoSandboxState();
  const deletedSet = new Set(sandbox?.deletedIds ?? []);

  const eventsById = new Map<string, AuditEventResponse>();
  for (const ev of baseResponse.items) {
    if (ev.invoice_id && deletedSet.has(ev.invoice_id)) continue;
    eventsById.set(ev.id, ev);
  }

  const collectDetailEvents = (detailMap?: Record<string, InvoiceDetailResponse>) => {
    if (!detailMap) return;
    for (const detail of Object.values(detailMap)) {
      if (deletedSet.has(detail.id)) continue;
      const fallbackVendor = detail.vendor_name_extracted ?? detail.vendor?.name ?? null;
      for (const ev of detail.audit_events) {
        eventsById.set(ev.id, {
          ...ev,
          invoice_number: ev.invoice_number ?? detail.invoice_number,
          vendor_name: ev.vendor_name ?? fallbackVendor,
        });
      }
    }
  };

  collectDetailEvents(sandbox?.detailOverridesById);
  collectDetailEvents(sandbox?.extractedDetailsById);

  for (const standalone of sandbox?.sandboxAuditEvents ?? []) {
    eventsById.set(standalone.id, standalone);
  }

  const needle = query.q?.trim().toLowerCase() ?? "";
  const filtered = Array.from(eventsById.values()).filter((ev) => {
    if (query.event_type && ev.event_type !== query.event_type) return false;
    if (query.actor_type) {
      if (query.actor_type === "user") {
        if (ev.actor_type !== "user" && ev.actor_type !== "demo_visitor") return false;
      } else if (ev.actor_type !== query.actor_type) {
        return false;
      }
    }
    if (query.invoice_id && ev.invoice_id !== query.invoice_id) return false;
    if (query.date_from && ev.created_at.slice(0, 10) < query.date_from) return false;
    if (query.date_to && ev.created_at.slice(0, 10) > query.date_to) return false;
    if (needle) {
      const meta = ev.metadata_json ?? {};
      const haystack = [
        ev.summary,
        ev.actor_label,
        ev.event_type,
        ev.invoice_id,
        ev.invoice_number,
        ev.vendor_name,
        typeof meta.invoice_number === "string" ? meta.invoice_number : null,
        typeof meta.deleted_invoice_id === "string" ? meta.deleted_invoice_id : null,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const timeCmp = b.created_at.localeCompare(a.created_at);
    if (timeCmp !== 0) return timeCmp;
    return b.id.localeCompare(a.id);
  });

  const pageSize = Math.max(1, Math.min(100, query.page_size ?? 30));
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(query.page ?? 1, totalPages));
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    pagination: {
      page: safePage,
      page_size: pageSize,
      total_items: totalItems,
      total_pages: totalPages,
    },
  };
}
