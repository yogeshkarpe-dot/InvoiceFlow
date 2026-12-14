import { validateDateRange } from "@/lib/demoSandboxDashboard";
import type { AuditEventResponse, AuditListQuery } from "@/types/api";

export const DEFAULT_AUDIT_PAGE_SIZE = 30;
export const AUDIT_PAGE_SIZE_OPTIONS = [10, 20, 30, 50] as const;

export const AUDIT_EVENT_TYPE_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: "invoice.uploaded", label: "Uploaded" },
  { value: "invoice.extracted", label: "Details added" },
  { value: "invoice.updated", label: "Edited / Corrected" },
  { value: "invoice.validated", label: "Validation Check" },
  { value: "invoice.duplicate_detected", label: "Duplicate Flagged" },
  { value: "invoice.approved", label: "Approved" },
  { value: "invoice.rejected", label: "Rejected" },
  { value: "invoice.deleted", label: "Deleted" },
  { value: "auth.registered", label: "Account Registered" },
  { value: "auth.login", label: "Signed In" },
  { value: "auth.password_changed", label: "Password Changed" },
  { value: "auth.password_reset", label: "Password Reset" },
];

export const AUDIT_ACTOR_TYPE_OPTIONS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: "user", label: "User" },
  { value: "system", label: "System" },
  { value: "demo_seed", label: "Demo setup" },
  { value: "operator", label: "Operator" },
];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_EVENT_TYPES = new Set(AUDIT_EVENT_TYPE_OPTIONS.map((o) => o.value));
const ALLOWED_ACTOR_TYPES = new Set(AUDIT_ACTOR_TYPE_OPTIONS.map((o) => o.value));

const REDACTED_KEYS = new Set([
  "password",
  "password_hash",
  "access_token",
  "refresh_token",
  "token",
  "secret",
  "api_key",
  "gemini_api_key",
  "auth_secret",
  "authorization",
  "cookie",
  "raw_prompt",
  "system_prompt",
]);

const FIELD_LABELS: Record<string, string> = {
  vendor_name: "Vendor Name",
  vendor_tax_id: "Vendor Tax ID",
  vendor_email: "Vendor Email",
  vendor_address: "Vendor Address",
  invoice_number: "Invoice #",
  invoice_date: "Invoice Date",
  due_date: "Due Date",
  currency: "Currency",
  po_number: "PO Number",
  payment_terms: "Payment Terms",
  subtotal_amount: "Subtotal",
  tax_amount: "Tax",
  discount_amount: "Discount",
  total_amount: "Total Amount",
  review_notes: "Review Notes",
  line_items: "Line Items",
  status: "Status",
};

export interface AuditFilterState {
  q: string;
  event_type: string;
  actor_type: string;
  invoice_id: string;
  date_from: string;
  date_to: string;
  page: number;
  page_size: number;
}

export const DEFAULT_AUDIT_FILTER_STATE: AuditFilterState = {
  q: "",
  event_type: "",
  actor_type: "",
  invoice_id: "",
  date_from: "",
  date_to: "",
  page: 1,
  page_size: DEFAULT_AUDIT_PAGE_SIZE,
};

export interface AuditChangedFieldRow {
  fieldKey: string;
  fieldLabel: string;
  beforeText: string;
  afterText: string;
}

export interface AuditEventBadgeMeta {
  label: string;
  variant: "info" | "success" | "warning" | "destructive" | "secondary" | "outline";
}

export function getAuditEventBadgeMeta(eventType: string): AuditEventBadgeMeta {
  switch (eventType) {
    case "invoice.approved":
      return { label: "Approved", variant: "success" };
    case "invoice.rejected":
      return { label: "Rejected", variant: "destructive" };
    case "invoice.duplicate_detected":
      return { label: "Duplicate Flagged", variant: "warning" };
    case "invoice.validated":
      return { label: "Validated", variant: "info" };
    case "invoice.updated":
      return { label: "Edited", variant: "outline" };
    case "invoice.deleted":
      return { label: "Deleted", variant: "destructive" };
    case "invoice.uploaded":
      return { label: "Uploaded", variant: "secondary" };
    case "invoice.extracted":
      return { label: "Details added", variant: "info" };
    default:
      return {
        label: eventType.startsWith("auth.") ? "Security" : "Activity",
        variant: "secondary",
      };
  }
}

export function getAuditActorLabel(actorType: string): string {
  switch (actorType) {
    case "user":
      return "User";
    case "demo_visitor":
      return "Demo visitor";
    case "system":
      return "System";
    case "demo_seed":
      return "Demo setup";
    case "operator":
      return "Operator";
    default:
      return "Account activity";
  }
}

export function formatAuditTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

export function redactSensitiveMetadata(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveMetadata(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) continue;
      out[k] = redactSensitiveMetadata(v);
    }
    return out;
  }
  return value;
}

function formatDiffScalar(val: unknown): string {
  if (val === null || val === undefined || val === "") {
    return "Not provided";
  }
  if (typeof val === "object") {
    try {
      return JSON.stringify(val);
    } catch {
      return "[Object]";
    }
  }
  return String(val);
}

export function extractChangedFieldsRows(
  metadata: Record<string, unknown> | null | undefined,
): AuditChangedFieldRow[] {
  if (!metadata || typeof metadata !== "object") return [];
  const rawChanged = metadata.changed_fields;
  if (!rawChanged || typeof rawChanged !== "object" || Array.isArray(rawChanged)) {
    return [];
  }

  const rows: AuditChangedFieldRow[] = [];
  for (const [key, entry] of Object.entries(rawChanged as Record<string, unknown>)) {
    const fieldLabel = FIELD_LABELS[key] ?? key.replace(/_/g, " ");
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const record = entry as Record<string, unknown>;
      if ("before_count" in record || "after_count" in record) {
        rows.push({
          fieldKey: key,
          fieldLabel,
          beforeText: `${record.before_count ?? 0} row(s)`,
          afterText: `${record.after_count ?? 0} row(s)`,
        });
        continue;
      }
      rows.push({
        fieldKey: key,
        fieldLabel,
        beforeText: formatDiffScalar(record.before),
        afterText: formatDiffScalar(record.after),
      });
    } else {
      rows.push({
        fieldKey: key,
        fieldLabel,
        beforeText: "—",
        afterText: formatDiffScalar(entry),
      });
    }
  }
  return rows;
}

export function resolveAuditInvoiceLabel(ev: AuditEventResponse): string | null {
  if (ev.invoice_number && ev.invoice_number.trim().length > 0) {
    return ev.invoice_number.trim();
  }
  const meta = ev.metadata_json ?? {};
  if (typeof meta.invoice_number === "string" && meta.invoice_number.trim().length > 0) {
    return meta.invoice_number.trim();
  }
  if (ev.invoice_id) {
    return `${ev.invoice_id.slice(0, 8)}...`;
  }
  if (typeof meta.deleted_invoice_id === "string" && meta.deleted_invoice_id.length > 0) {
    return `${meta.deleted_invoice_id.slice(0, 8)}...`;
  }
  return null;
}

export function parseAuditFilterParams(searchParams: URLSearchParams): AuditFilterState {
  const qRaw = searchParams.get("q") ?? "";
  const eventTypeRaw = (searchParams.get("event_type") ?? "").trim();
  const actorTypeRaw = (searchParams.get("actor_type") ?? "").trim();
  const invoiceIdRaw = (searchParams.get("invoice_id") ?? "").trim();
  const dateFromRaw = (searchParams.get("date_from") ?? "").trim();
  const dateToRaw = (searchParams.get("date_to") ?? "").trim();
  const pageRaw = Number.parseInt(searchParams.get("page") ?? "", 10);
  const pageSizeRaw = Number.parseInt(searchParams.get("page_size") ?? "", 10);

  return {
    q: qRaw.slice(0, 120),
    event_type: ALLOWED_EVENT_TYPES.has(eventTypeRaw) ? eventTypeRaw : "",
    actor_type: ALLOWED_ACTOR_TYPES.has(actorTypeRaw) ? actorTypeRaw : "",
    invoice_id: /^[0-9a-f-]{36}$/i.test(invoiceIdRaw) ? invoiceIdRaw : "",
    date_from: ISO_DATE_PATTERN.test(dateFromRaw) ? dateFromRaw : "",
    date_to: ISO_DATE_PATTERN.test(dateToRaw) ? dateToRaw : "",
    page: Number.isInteger(pageRaw) && pageRaw >= 1 ? pageRaw : 1,
    page_size:
      Number.isInteger(pageSizeRaw) && pageSizeRaw >= 1 && pageSizeRaw <= 100
        ? pageSizeRaw
        : DEFAULT_AUDIT_PAGE_SIZE,
  };
}

export function serializeAuditFilterParams(state: AuditFilterState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.event_type) params.set("event_type", state.event_type);
  if (state.actor_type) params.set("actor_type", state.actor_type);
  if (state.invoice_id) params.set("invoice_id", state.invoice_id);
  if (state.date_from) params.set("date_from", state.date_from);
  if (state.date_to) params.set("date_to", state.date_to);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.page_size !== DEFAULT_AUDIT_PAGE_SIZE) {
    params.set("page_size", String(state.page_size));
  }
  return params;
}

export function toAuditListQuery(state: AuditFilterState): AuditListQuery {
  return {
    q: state.q.trim() || undefined,
    event_type: state.event_type || undefined,
    actor_type: state.actor_type || undefined,
    invoice_id: state.invoice_id || undefined,
    date_from: state.date_from || undefined,
    date_to: state.date_to || undefined,
    page: state.page,
    page_size: state.page_size,
  };
}

export function hasActiveAuditFilters(state: AuditFilterState): boolean {
  return Boolean(
    state.q.trim() ||
      state.event_type ||
      state.actor_type ||
      state.invoice_id ||
      state.date_from ||
      state.date_to,
  );
}

export function getAuditFilterValidationError(state: AuditFilterState): string | null {
  return validateDateRange(state.date_from, state.date_to);
}
