import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import {
  addMoneyStrings,
  formatScaledDecimal,
  subtractMoneyStrings,
  tryParseScaledDecimal,
} from "@/lib/decimal";
import type {
  AttentionInvoiceItem,
  AuditEventResponse,
  DashboardSummaryResponse,
  DuplicateStatus,
  InvoiceDetailResponse,
  InvoiceStatus,
  InvoiceSummaryItem,
  MonthlySpendItem,
  StatusBreakdownItem,
  TopVendorItem,
  ValidationStatus,
} from "@/types/api";

export interface DemoSandboxInvoiceSnapshot {
  id: string;
  status: InvoiceStatus;
  vendor_name?: string | null;
  invoice_number?: string | null;
  invoice_date?: string | null;
  currency?: string | null;
  total_amount?: string | null;
  validation_status: ValidationStatus;
  duplicate_status: DuplicateStatus;
  created_at?: string;
}

export interface DemoSandboxInvoiceMutation {
  previous?: DemoSandboxInvoiceSnapshot;
  next: Partial<DemoSandboxInvoiceSnapshot>;
}

export interface DemoSandboxState {
  overridesById?: Record<string, DemoSandboxInvoiceMutation>;
  detailOverridesById?: Record<string, InvoiceDetailResponse>;
  extractedDetailsById?: Record<string, InvoiceDetailResponse>;
  addedInvoices?: InvoiceSummaryItem[];
  deletedIds?: string[];
  sandboxAuditEvents?: AuditEventResponse[];
}

export interface DemoSandboxChangeSummary {
  hasChanges: boolean;
  editedCount: number;
  addedCount: number;
  deletedCount: number;
  auditEventCount: number;
  totalActions: number;
}

export interface DateRangeFilter {
  dateFrom: string;
  dateTo: string;
}

export function validateDateRange(dateFrom: string, dateTo: string): string | null {
  const from = dateFrom.trim();
  const to = dateTo.trim();
  if (from && to && from > to) {
    return "Start date must be on or before end date.";
  }
  return null;
}

export function toIsoDateString(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function buildPresetDateRange(
  preset: "all" | "last30" | "last90" | "ytd",
  referenceDate: Date = new Date(),
): DateRangeFilter {
  if (preset === "all") {
    return { dateFrom: "", dateTo: "" };
  }
  const end = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  if (preset === "ytd") {
    const start = new Date(end.getFullYear(), 0, 1);
    return { dateFrom: toIsoDateString(start), dateTo: toIsoDateString(end) };
  }
  const daysBack = preset === "last30" ? 29 : 89;
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - daysBack);
  return { dateFrom: toIsoDateString(start), dateTo: toIsoDateString(end) };
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatMonthShort(yyyyMm: string): string {
  const [yearPart, monthPart] = yyyyMm.split("-");
  const monthIndex = Number.parseInt(monthPart ?? "", 10) - 1;
  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 || !yearPart) {
    return yyyyMm;
  }
  return `${SHORT_MONTHS[monthIndex]} ${yearPart.slice(-2)}`;
}

export function formatIsoDateDisplay(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return "Not detected";
  }
  const [y, m, d] = isoDate.slice(0, 10).split("-");
  const monthIdx = Number.parseInt(m ?? "", 10) - 1;
  const dayNum = Number.parseInt(d ?? "", 10);
  if (!y || !Number.isInteger(monthIdx) || monthIdx < 0 || monthIdx > 11 || !dayNum) {
    return isoDate;
  }
  return `${SHORT_MONTHS[monthIdx]} ${dayNum}, ${y}`;
}

export function toNumericChartValue(decimalString: string | null | undefined): number {
  const scaled = tryParseScaledDecimal(decimalString, 2);
  if (scaled === null) {
    return 0;
  }
  // Used strictly for Recharts SVG scale geometry; labels always format exact Decimal strings.
  return Number(formatScaledDecimal(scaled, 2));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSafeStorageKey(key: string): boolean {
  return key.length > 0 && key !== "__proto__" && key !== "constructor" && key !== "prototype";
}

function isValidOverrideMutation(value: unknown): value is DemoSandboxInvoiceMutation {
  if (!isPlainObject(value) || !isPlainObject(value.next)) {
    return false;
  }
  if (value.previous !== undefined && !isPlainObject(value.previous)) {
    return false;
  }
  return true;
}

function isValidInvoiceSummaryItem(value: unknown): value is InvoiceSummaryItem {
  return (
    isPlainObject(value) &&
    typeof value.id === "string" &&
    value.id.trim().length > 0 &&
    typeof value.status === "string" &&
    typeof value.created_at === "string"
  );
}

function isValidInvoiceDetailRecord(value: unknown): value is InvoiceDetailResponse {
  return (
    isPlainObject(value) &&
    typeof value.id === "string" &&
    value.id.trim().length > 0 &&
    typeof value.status === "string" &&
    Array.isArray(value.line_items)
  );
}

function isValidAuditEventItem(value: unknown): value is AuditEventResponse {
  return (
    isPlainObject(value) &&
    typeof value.id === "string" &&
    value.id.trim().length > 0 &&
    typeof value.event_type === "string" &&
    typeof value.created_at === "string"
  );
}

function sanitizeRecordMap<T>(
  rawMap: unknown,
  predicate: (entry: unknown) => entry is T,
): Record<string, T> | undefined {
  if (!isPlainObject(rawMap)) {
    return undefined;
  }
  const result: Record<string, T> = {};
  let count = 0;
  for (const [key, entry] of Object.entries(rawMap)) {
    if (!isSafeStorageKey(key) || !predicate(entry)) {
      continue;
    }
    result[key] = entry;
    count += 1;
  }
  return count > 0 ? result : undefined;
}

export function readDemoSandboxState(): DemoSandboxState | null {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainObject(parsed)) {
      return null;
    }

    const overridesById = sanitizeRecordMap(parsed.overridesById, isValidOverrideMutation);
    const detailOverridesById = sanitizeRecordMap(
      parsed.detailOverridesById,
      isValidInvoiceDetailRecord,
    );
    const extractedDetailsById = sanitizeRecordMap(
      parsed.extractedDetailsById,
      isValidInvoiceDetailRecord,
    );
    const addedInvoices = Array.isArray(parsed.addedInvoices)
      ? parsed.addedInvoices.filter(isValidInvoiceSummaryItem)
      : undefined;
    const deletedIds = Array.isArray(parsed.deletedIds)
      ? parsed.deletedIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      : undefined;
    const sandboxAuditEvents = Array.isArray(parsed.sandboxAuditEvents)
      ? parsed.sandboxAuditEvents.filter(isValidAuditEventItem)
      : undefined;

    if (
      !overridesById &&
      !detailOverridesById &&
      !extractedDetailsById &&
      !addedInvoices?.length &&
      !deletedIds?.length &&
      !sandboxAuditEvents?.length
    ) {
      return null;
    }
    return {
      overridesById,
      detailOverridesById,
      extractedDetailsById,
      addedInvoices: addedInvoices?.length ? addedInvoices : undefined,
      deletedIds: deletedIds?.length ? deletedIds : undefined,
      sandboxAuditEvents: sandboxAuditEvents?.length ? sandboxAuditEvents : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Computes a live count of valid visitor sandbox mutations in sessionStorage so
 * destructive resets can prompt confirmation only when visitor edits exist.
 */
export function getDemoSandboxChangeSummary(): DemoSandboxChangeSummary {
  const state = readDemoSandboxState();
  if (!state) {
    return {
      hasChanges: false,
      editedCount: 0,
      addedCount: 0,
      deletedCount: 0,
      auditEventCount: 0,
      totalActions: 0,
    };
  }

  const addedIds = new Set<string>([
    ...(state.addedInvoices ?? []).map((item) => item.id),
    ...Object.keys(state.extractedDetailsById ?? {}),
  ]);
  const deletedIds = new Set<string>(state.deletedIds ?? []);
  const editedIds = new Set<string>(
    [
      ...Object.keys(state.overridesById ?? {}),
      ...Object.keys(state.detailOverridesById ?? {}),
    ].filter((id) => !addedIds.has(id)),
  );
  const auditEventCount = state.sandboxAuditEvents?.length ?? 0;
  const totalActions =
    editedIds.size + addedIds.size + deletedIds.size + (auditEventCount > 0 && editedIds.size === 0 && addedIds.size === 0 && deletedIds.size === 0 ? auditEventCount : 0);

  return {
    hasChanges: totalActions > 0,
    editedCount: editedIds.size,
    addedCount: addedIds.size,
    deletedCount: deletedIds.size,
    auditEventCount,
    totalActions,
  };
}

function isWithinDateRange(
  invoiceDate: string | null | undefined,
  dateFrom?: string,
  dateTo?: string,
): boolean {
  if (!dateFrom && !dateTo) {
    return true;
  }
  if (!invoiceDate) {
    return false;
  }
  const day = invoiceDate.slice(0, 10);
  if (dateFrom && day < dateFrom) return false;
  if (dateTo && day > dateTo) return false;
  return true;
}

function isFlaggedRecord(
  validationStatus: ValidationStatus,
  duplicateStatus: DuplicateStatus,
): boolean {
  return validationStatus === "failed" || duplicateStatus === "potential_duplicate";
}

function isAttentionRecord(
  status: InvoiceStatus,
  duplicateStatus: DuplicateStatus,
): boolean {
  return status === "needs_review" || status === "failed" || duplicateStatus === "potential_duplicate";
}

function adjustStatusMap(
  map: Map<string, number>,
  status: string,
  delta: number,
): void {
  const next = Math.max(0, (map.get(status) ?? 0) + delta);
  if (next === 0) {
    map.delete(status);
  } else {
    map.set(status, next);
  }
}

function adjustMonthlySpend(
  list: MonthlySpendItem[],
  monthKey: string,
  amountDelta: string,
  countDelta: number,
  isPositive: boolean,
): MonthlySpendItem[] {
  const map = new Map<string, MonthlySpendItem>(list.map((item) => [item.month, { ...item }]));
  const existing = map.get(monthKey) ?? {
    month: monthKey,
    approved_amount: "0.00",
    invoice_count: 0,
  };
  const nextAmount = isPositive
    ? addMoneyStrings(existing.approved_amount, amountDelta)
    : subtractMoneyStrings(existing.approved_amount, amountDelta);
  const nextCount = Math.max(0, existing.invoice_count + countDelta);

  if (nextCount === 0) {
    map.delete(monthKey);
  } else {
    map.set(monthKey, {
      month: monthKey,
      approved_amount: nextAmount,
      invoice_count: nextCount,
    });
  }
  return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
}

function adjustTopVendors(
  list: TopVendorItem[],
  vendorName: string,
  amountDelta: string,
  countDelta: number,
  isPositive: boolean,
): TopVendorItem[] {
  const map = new Map<string, TopVendorItem>(list.map((item) => [item.vendor_name, { ...item }]));
  const existing = map.get(vendorName) ?? {
    vendor_name: vendorName,
    approved_amount: "0.00",
    invoice_count: 0,
  };
  const nextAmount = isPositive
    ? addMoneyStrings(existing.approved_amount, amountDelta)
    : subtractMoneyStrings(existing.approved_amount, amountDelta);
  const nextCount = Math.max(0, existing.invoice_count + countDelta);

  if (nextCount === 0) {
    map.delete(vendorName);
  } else {
    map.set(vendorName, {
      vendor_name: vendorName,
      approved_amount: nextAmount,
      invoice_count: nextCount,
    });
  }
  return Array.from(map.values())
    .sort((a, b) => {
      const right = tryParseScaledDecimal(b.approved_amount, 2) ?? 0n;
      const left = tryParseScaledDecimal(a.approved_amount, 2) ?? 0n;
      if (right !== left) return right > left ? 1 : -1;
      return a.vendor_name.localeCompare(b.vendor_name);
    })
    .slice(0, 5);
}

/**
 * Merges visitor-local DemoSandbox sessionStorage mutations onto backend synthetic dashboard data.
 * Never mutates input arguments and never runs in authenticated "user" mode.
 */
export function applyDemoSandboxToDashboard(
  summary: DashboardSummaryResponse,
  recentItems: InvoiceSummaryItem[],
  filters: { dateFrom?: string; dateTo?: string },
): { summary: DashboardSummaryResponse; recentInvoices: InvoiceSummaryItem[] } {
  if (summary.mode !== "demo") {
    return { summary, recentInvoices: recentItems };
  }
  const sandbox = readDemoSandboxState();
  if (!sandbox) {
    return { summary, recentInvoices: recentItems };
  }

  const deletedSet = new Set(sandbox.deletedIds ?? []);
  const overrides = sandbox.overridesById ?? {};
  const added = sandbox.addedInvoices ?? [];
  const activeCurrency = summary.active_currency;

  const currencies = new Set(summary.available_currencies);
  const kpis = { ...summary.kpis };
  const statusMap = new Map<string, number>(
    summary.status_breakdown.map((s) => [s.status, s.count]),
  );
  let monthlySpend = summary.monthly_spend.map((m) => ({ ...m }));
  let topVendors = summary.top_vendors.map((v) => ({ ...v }));

  const applyRecordContribution = (
    snap: DemoSandboxInvoiceSnapshot,
    sign: 1 | -1,
  ) => {
    if (snap.currency) {
      currencies.add(snap.currency.toUpperCase());
    }
    if (!isWithinDateRange(snap.invoice_date, filters.dateFrom, filters.dateTo)) {
      return;
    }

    const isPositive = sign === 1;
    kpis.total_invoices = Math.max(0, kpis.total_invoices + sign);
    adjustStatusMap(statusMap, snap.status, sign);

    if (isFlaggedRecord(snap.validation_status, snap.duplicate_status)) {
      kpis.flagged_issues_count = Math.max(0, kpis.flagged_issues_count + sign);
    }

    const matchesCurrency = (snap.currency ?? "").toUpperCase() === activeCurrency;
    const amt = snap.total_amount;

    if (snap.status === "needs_review") {
      kpis.needs_review_count = Math.max(0, kpis.needs_review_count + sign);
      if (matchesCurrency && amt) {
        kpis.needs_review_amount = isPositive
          ? addMoneyStrings(kpis.needs_review_amount, amt)
          : subtractMoneyStrings(kpis.needs_review_amount, amt);
      }
    } else if (snap.status === "approved") {
      kpis.approved_count = Math.max(0, kpis.approved_count + sign);
      if (matchesCurrency && amt) {
        kpis.approved_spend_amount = isPositive
          ? addMoneyStrings(kpis.approved_spend_amount, amt)
          : subtractMoneyStrings(kpis.approved_spend_amount, amt);
        if (snap.invoice_date && snap.invoice_date.length >= 7) {
          monthlySpend = adjustMonthlySpend(
            monthlySpend,
            snap.invoice_date.slice(0, 7),
            amt,
            sign,
            isPositive,
          );
        }
        topVendors = adjustTopVendors(
          topVendors,
          snap.vendor_name?.trim() || "Unknown Vendor",
          amt,
          sign,
          isPositive,
        );
      }
    } else if (snap.status === "rejected") {
      kpis.rejected_count = Math.max(0, kpis.rejected_count + sign);
    } else if (snap.status === "failed") {
      kpis.failed_count = Math.max(0, kpis.failed_count + sign);
    }
  };

  // Apply updates to seeded rows when snapshot deltas are recorded
  const mergedAttentionMap = new Map<string, AttentionInvoiceItem>();
  for (const item of summary.attention_invoices) {
    if (deletedSet.has(item.id)) continue;
    mergedAttentionMap.set(item.id, { ...item });
  }

  for (const [id, mutation] of Object.entries(overrides)) {
    const existingRecent = recentItems.find((item) => item.id === id);
    const existingAttention = summary.attention_invoices.find((item) => item.id === id);
    const baseSnap: DemoSandboxInvoiceSnapshot | undefined =
      mutation.previous ??
      (existingRecent
        ? {
            id: existingRecent.id,
            status: existingRecent.status,
            vendor_name: existingRecent.vendor_name,
            invoice_number: existingRecent.invoice_number,
            invoice_date: existingRecent.invoice_date,
            currency: existingRecent.currency,
            total_amount: existingRecent.total_amount,
            validation_status: existingRecent.validation_status,
            duplicate_status: existingRecent.duplicate_status,
          }
        : existingAttention
          ? {
              id: existingAttention.id,
              status: existingAttention.status,
              vendor_name: existingAttention.vendor_name,
              invoice_number: existingAttention.invoice_number,
              invoice_date: existingAttention.invoice_date,
              currency: existingAttention.currency,
              total_amount: existingAttention.total_amount,
              validation_status: existingAttention.validation_status,
              duplicate_status: existingAttention.duplicate_status,
            }
          : undefined);

    if (!baseSnap || deletedSet.has(id)) continue;

    const updatedSnap: DemoSandboxInvoiceSnapshot = {
      ...baseSnap,
      ...mutation.next,
      id,
    };

    applyRecordContribution(baseSnap, -1);
    applyRecordContribution(updatedSnap, 1);

    if (
      isAttentionRecord(updatedSnap.status, updatedSnap.duplicate_status) &&
      isWithinDateRange(updatedSnap.invoice_date, filters.dateFrom, filters.dateTo)
    ) {
      mergedAttentionMap.set(id, {
        id,
        invoice_number: updatedSnap.invoice_number ?? null,
        vendor_name: updatedSnap.vendor_name ?? null,
        total_amount: updatedSnap.total_amount ?? null,
        currency: updatedSnap.currency ?? null,
        status: updatedSnap.status,
        validation_status: updatedSnap.validation_status,
        duplicate_status: updatedSnap.duplicate_status,
        invoice_date: updatedSnap.invoice_date ?? null,
      });
    } else {
      mergedAttentionMap.delete(id);
    }
  }

  for (const addedInv of added) {
    if (deletedSet.has(addedInv.id)) continue;
    const snap: DemoSandboxInvoiceSnapshot = {
      id: addedInv.id,
      status: addedInv.status,
      vendor_name: addedInv.vendor_name,
      invoice_number: addedInv.invoice_number,
      invoice_date: addedInv.invoice_date,
      currency: addedInv.currency,
      total_amount: addedInv.total_amount,
      validation_status: addedInv.validation_status,
      duplicate_status: addedInv.duplicate_status,
    };
    applyRecordContribution(snap, 1);
    if (
      isAttentionRecord(addedInv.status, addedInv.duplicate_status) &&
      isWithinDateRange(addedInv.invoice_date, filters.dateFrom, filters.dateTo)
    ) {
      mergedAttentionMap.set(addedInv.id, {
        id: addedInv.id,
        invoice_number: addedInv.invoice_number,
        vendor_name: addedInv.vendor_name,
        total_amount: addedInv.total_amount,
        currency: addedInv.currency,
        status: addedInv.status,
        validation_status: addedInv.validation_status,
        duplicate_status: addedInv.duplicate_status,
        invoice_date: addedInv.invoice_date,
      });
    }
  }

  const mergedRecent = [
    ...added.filter(
      (item) =>
        !deletedSet.has(item.id) &&
        isWithinDateRange(item.invoice_date, filters.dateFrom, filters.dateTo),
    ),
    ...recentItems
      .filter((item) => !deletedSet.has(item.id))
      .map((item) => {
        const mut = overrides[item.id];
        if (!mut) return item;
        return {
          ...item,
          ...mut.next,
        };
      }),
  ]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 5);

  const statusBreakdown: StatusBreakdownItem[] = Array.from(statusMap.entries())
    .map(([st, count]) => ({ status: st, count }))
    .sort((a, b) => a.status.localeCompare(b.status));

  return {
    summary: {
      ...summary,
      available_currencies: Array.from(currencies),
      kpis,
      monthly_spend: monthlySpend,
      status_breakdown: statusBreakdown,
      top_vendors: topVendors,
      attention_invoices: Array.from(mergedAttentionMap.values()).slice(0, 6),
    },
    recentInvoices: mergedRecent,
  };
}
