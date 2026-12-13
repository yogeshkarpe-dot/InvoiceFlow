import { formatScaledDecimal, tryParseScaledDecimal } from "@/lib/decimal";
import { validateDateRange } from "@/lib/demoSandboxDashboard";
import type {
  DuplicateStatus,
  InvoiceListQuery,
  InvoiceSortBy,
  InvoiceStatus,
  SortDirection,
  ValidationStatus,
} from "@/types/api";

export const INVOICE_STATUS_OPTIONS: Array<{ value: InvoiceStatus; label: string }> = [
  { value: "needs_review", label: "Pending Review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "failed", label: "Failed" },
  { value: "extracting", label: "Extracting" },
  { value: "uploaded", label: "Uploaded" },
];

export const VALIDATION_STATUS_OPTIONS: Array<{ value: ValidationStatus; label: string }> = [
  { value: "passed", label: "Checks passed" },
  { value: "warning", label: "Warning" },
  { value: "failed", label: "Needs correction" },
  { value: "pending", label: "Pending Check" },
];

export const DUPLICATE_STATUS_OPTIONS: Array<{ value: DuplicateStatus; label: string }> = [
  { value: "none", label: "No Duplicate" },
  { value: "potential_duplicate", label: "Possible duplicate" },
];

export const CURRENCY_FILTER_OPTIONS = ["USD", "EUR", "GBP", "CAD", "AUD", "INR"] as const;

export const SORT_BY_OPTIONS: Array<{ value: InvoiceSortBy; label: string }> = [
  { value: "created_at", label: "Created Date" },
  { value: "invoice_date", label: "Invoice Date" },
  { value: "total_amount", label: "Total Amount" },
  { value: "vendor_name", label: "Vendor Name" },
  { value: "invoice_number", label: "Invoice #" },
];

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = 20;

const ALLOWED_STATUSES = new Set<string>(INVOICE_STATUS_OPTIONS.map((o) => o.value));
const ALLOWED_VALIDATIONS = new Set<string>(VALIDATION_STATUS_OPTIONS.map((o) => o.value));
const ALLOWED_DUPLICATES = new Set<string>(DUPLICATE_STATUS_OPTIONS.map((o) => o.value));
const ALLOWED_SORT_BY = new Set<string>(SORT_BY_OPTIONS.map((o) => o.value));
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_CURRENCY_PATTERN = /^[A-Z]{3}$/;

export interface InvoiceFilterState {
  flagged?: boolean;
  q: string;
  status: InvoiceStatus | "";
  validation_status: ValidationStatus | "";
  duplicate_status: DuplicateStatus | "";
  currency: string;
  date_from: string;
  date_to: string;
  min_amount: string;
  max_amount: string;
  sort_by: InvoiceSortBy;
  sort_dir: SortDirection;
  page: number;
  page_size: number;
}

export const DEFAULT_INVOICE_FILTER_STATE: InvoiceFilterState = {
  q: "",
  status: "",
  validation_status: "",
  duplicate_status: "",
  currency: "",
  date_from: "",
  date_to: "",
  min_amount: "",
  max_amount: "",
  sort_by: "created_at",
  sort_dir: "desc",
  page: 1,
  page_size: DEFAULT_PAGE_SIZE,
};

export interface ActiveFilterChip {
  key: keyof Pick<
    InvoiceFilterState,
    | "flagged"
    | "q"
    | "status"
    | "validation_status"
    | "duplicate_status"
    | "currency"
    | "date_from"
    | "min_amount"
  >;
  label: string;
}

export function validateAmountRange(minAmount: string, maxAmount: string): string | null {
  const minRaw = minAmount.trim();
  const maxRaw = maxAmount.trim();
  const minScaled = minRaw ? tryParseScaledDecimal(minRaw, 2) : null;
  const maxScaled = maxRaw ? tryParseScaledDecimal(maxRaw, 2) : null;

  if (minRaw && minScaled === null) {
    return "Min amount must be a valid number (e.g., 100.00).";
  }
  if (maxRaw && maxScaled === null) {
    return "Max amount must be a valid number (e.g., 5000.00).";
  }
  if ((minScaled !== null && minScaled < 0n) || (maxScaled !== null && maxScaled < 0n)) {
    return "Amounts must be zero or positive.";
  }
  if (minScaled !== null && maxScaled !== null && minScaled > maxScaled) {
    return "Min amount must be less than or equal to max amount.";
  }
  return null;
}

export function parseInvoiceListParams(searchParams: URLSearchParams): InvoiceFilterState {
  const qRaw = searchParams.get("q") ?? "";
  const statusRaw = searchParams.get("status") ?? "";
  const valRaw = searchParams.get("validation_status") ?? "";
  const dupRaw = searchParams.get("duplicate_status") ?? "";
  const curRaw = (searchParams.get("currency") ?? "").trim().toUpperCase();
  const dateFromRaw = (searchParams.get("date_from") ?? "").trim();
  const dateToRaw = (searchParams.get("date_to") ?? "").trim();
  const minRaw = (searchParams.get("min_amount") ?? "").trim();
  const maxRaw = (searchParams.get("max_amount") ?? "").trim();
  const sortByRaw = searchParams.get("sort_by") ?? "";
  const sortDirRaw = searchParams.get("sort_dir") ?? "";
  const pageRaw = Number.parseInt(searchParams.get("page") ?? "", 10);
  const pageSizeRaw = Number.parseInt(searchParams.get("page_size") ?? "", 10);

  const minScaled = minRaw ? tryParseScaledDecimal(minRaw, 2) : null;
  const maxScaled = maxRaw ? tryParseScaledDecimal(maxRaw, 2) : null;

  return {
    flagged: searchParams.get("flagged") === "true",
    q: qRaw.slice(0, 120),
    status: ALLOWED_STATUSES.has(statusRaw) ? (statusRaw as InvoiceStatus) : "",
    validation_status: ALLOWED_VALIDATIONS.has(valRaw) ? (valRaw as ValidationStatus) : "",
    duplicate_status: ALLOWED_DUPLICATES.has(dupRaw) ? (dupRaw as DuplicateStatus) : "",
    currency: ISO_CURRENCY_PATTERN.test(curRaw) ? curRaw : "",
    date_from: ISO_DATE_PATTERN.test(dateFromRaw) ? dateFromRaw : "",
    date_to: ISO_DATE_PATTERN.test(dateToRaw) ? dateToRaw : "",
    min_amount: minScaled !== null && minScaled >= 0n ? formatScaledDecimal(minScaled, 2) : "",
    max_amount: maxScaled !== null && maxScaled >= 0n ? formatScaledDecimal(maxScaled, 2) : "",
    sort_by: ALLOWED_SORT_BY.has(sortByRaw) ? (sortByRaw as InvoiceSortBy) : "created_at",
    sort_dir: sortDirRaw === "asc" || sortDirRaw === "desc" ? sortDirRaw : "desc",
    page: Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1,
    page_size:
      Number.isInteger(pageSizeRaw) && pageSizeRaw >= 1 && pageSizeRaw <= 100
        ? pageSizeRaw
        : DEFAULT_PAGE_SIZE,
  };
}

export function serializeInvoiceListParams(state: InvoiceFilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.flagged) params.set("flagged", "true");
  const trimmedQ = state.q.trim();
  if (trimmedQ) params.set("q", trimmedQ);
  if (state.status) params.set("status", state.status);
  if (state.validation_status) params.set("validation_status", state.validation_status);
  if (state.duplicate_status) params.set("duplicate_status", state.duplicate_status);
  if (state.currency) params.set("currency", state.currency.trim().toUpperCase());
  if (state.date_from) params.set("date_from", state.date_from);
  if (state.date_to) params.set("date_to", state.date_to);
  if (state.min_amount.trim()) params.set("min_amount", state.min_amount.trim());
  if (state.max_amount.trim()) params.set("max_amount", state.max_amount.trim());
  if (state.sort_by !== "created_at") params.set("sort_by", state.sort_by);
  if (state.sort_dir !== "desc") params.set("sort_dir", state.sort_dir);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.page_size !== DEFAULT_PAGE_SIZE) params.set("page_size", String(state.page_size));
  return params;
}

export function toInvoiceListQuery(state: InvoiceFilterState): InvoiceListQuery {
  return {
    flagged: state.flagged || undefined,
    q: state.q.trim() || undefined,
    status: state.status || undefined,
    validation_status: state.validation_status || undefined,
    duplicate_status: state.duplicate_status || undefined,
    currency: state.currency ? state.currency.trim().toUpperCase() : undefined,
    date_from: state.date_from || undefined,
    date_to: state.date_to || undefined,
    min_amount: state.min_amount.trim() || undefined,
    max_amount: state.max_amount.trim() || undefined,
    sort_by: state.sort_by,
    sort_dir: state.sort_dir,
    page: state.page,
    page_size: state.page_size,
  };
}

export function hasActiveInvoiceFilters(state: InvoiceFilterState): boolean {
  return Boolean(
    state.flagged || state.q.trim() ||
      state.status ||
      state.validation_status ||
      state.duplicate_status ||
      state.currency ||
      state.date_from ||
      state.date_to ||
      state.min_amount.trim() ||
      state.max_amount.trim(),
  );
}

export function getInvoiceFilterValidationError(state: InvoiceFilterState): string | null {
  return (
    validateDateRange(state.date_from, state.date_to) ??
    validateAmountRange(state.min_amount, state.max_amount)
  );
}

export function getActiveFilterChips(state: InvoiceFilterState): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];
  if (state.flagged) chips.push({ key: "flagged", label: "Needs attention" });
  if (state.q.trim()) {
    chips.push({ key: "q", label: `Search: "${state.q.trim()}"` });
  }
  if (state.status) {
    const label =
      INVOICE_STATUS_OPTIONS.find((opt) => opt.value === state.status)?.label ?? state.status;
    chips.push({ key: "status", label: `Status: ${label}` });
  }
  if (state.validation_status) {
    const label =
      VALIDATION_STATUS_OPTIONS.find((opt) => opt.value === state.validation_status)?.label ??
      state.validation_status;
    chips.push({ key: "validation_status", label: `Validation: ${label}` });
  }
  if (state.duplicate_status) {
    const label =
      DUPLICATE_STATUS_OPTIONS.find((opt) => opt.value === state.duplicate_status)?.label ??
      state.duplicate_status;
    chips.push({ key: "duplicate_status", label: `Duplicate: ${label}` });
  }
  if (state.currency) {
    chips.push({ key: "currency", label: `Currency: ${state.currency}` });
  }
  if (state.date_from || state.date_to) {
    const rangeLabel =
      state.date_from && state.date_to
        ? `${state.date_from} → ${state.date_to}`
        : state.date_from
          ? `From ${state.date_from}`
          : `Through ${state.date_to}`;
    chips.push({ key: "date_from", label: `Dates: ${rangeLabel}` });
  }
  if (state.min_amount.trim() || state.max_amount.trim()) {
    const min = state.min_amount.trim();
    const max = state.max_amount.trim();
    const amtLabel =
      min && max ? `${min} – ${max}` : min ? `>= ${min}` : `<= ${max}`;
    chips.push({ key: "min_amount", label: `Amount: ${amtLabel}` });
  }
  return chips;
}
