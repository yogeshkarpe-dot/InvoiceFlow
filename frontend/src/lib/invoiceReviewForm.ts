import {
  absDiffMoneyStrings,
  addMoneyStrings,
  compareMoneyStrings,
  formatScaledDecimal,
  isWithinMoneyTolerance,
  multiplyQtyByUnitPrice,
  subtractMoneyStrings,
  tryParseScaledDecimal,
} from "@/lib/decimal";
import type {
  InvoiceDetailResponse,
  InvoiceLineItemInput,
  InvoiceUpdateRequest,
  ValidationIssueResponse,
} from "@/types/api";

export interface EditableLineItemDraft {
  clientKey: string;
  id: string | null;
  description: string;
  quantity: string;
  unit_price: string;
  tax_amount: string;
  line_total: string;
}

export interface InvoiceReviewFormDraft {
  vendor_name: string;
  vendor_tax_id: string;
  vendor_email: string;
  vendor_address: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  currency: string;
  po_number: string;
  payment_terms: string;
  subtotal_amount: string;
  tax_amount: string;
  discount_amount: string;
  total_amount: string;
  review_notes: string;
  line_items: EditableLineItemDraft[];
}

export interface LineItemFieldErrors {
  description?: string;
  quantity?: string;
  unit_price?: string;
  tax_amount?: string;
  line_total?: string;
}

export interface ReviewFormValidationResult {
  valid: boolean;
  fieldErrors: Partial<Record<keyof Omit<InvoiceReviewFormDraft, "line_items">, string>>;
  lineErrors: Record<string, LineItemFieldErrors>;
}

export interface LineItemMathFeedback {
  clientKey: string;
  expectedLineTotal: string | null;
  actualLineTotal: string | null;
  hasMismatch: boolean;
}

export interface InformationalMathFeedback {
  lineFeedbackByKey: Record<string, LineItemMathFeedback>;
  lineItemsSum: string | null;
  lineTaxSum: string | null;
  expectedTotal: string | null;
  extractedTotal: string | null;
  totalDeltaSigned: string | null;
  hasTotalMismatch: boolean;
}

let generatedKeyCounter = 0;

export function createStableLineKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `line-${crypto.randomUUID()}`;
  }
  generatedKeyCounter += 1;
  return `line-${Date.now()}-${generatedKeyCounter}`;
}

export function buildDraftFromDetail(detail: InvoiceDetailResponse): InvoiceReviewFormDraft {
  return {
    vendor_name: detail.vendor_name_extracted ?? detail.vendor?.name ?? "",
    vendor_tax_id: detail.vendor_tax_id_extracted ?? detail.vendor?.tax_id ?? "",
    vendor_email: detail.vendor_email_extracted ?? detail.vendor?.email ?? "",
    vendor_address: detail.vendor_address_extracted ?? detail.vendor?.address ?? "",
    invoice_number: detail.invoice_number ?? "",
    invoice_date: detail.invoice_date ? detail.invoice_date.slice(0, 10) : "",
    due_date: detail.due_date ? detail.due_date.slice(0, 10) : "",
    currency: detail.currency ?? "",
    po_number: detail.po_number ?? "",
    payment_terms: detail.payment_terms ?? "",
    subtotal_amount: detail.subtotal_amount ?? "",
    tax_amount: detail.tax_amount ?? "",
    discount_amount: detail.discount_amount ?? "",
    total_amount: detail.total_amount ?? "",
    review_notes: detail.review_notes ?? "",
    line_items: [...detail.line_items]
      .sort((a, b) => a.line_order - b.line_order)
      .map((item) => ({
        clientKey: item.id || createStableLineKey(),
        id: item.id || null,
        description: item.description ?? "",
        quantity: item.quantity ?? "",
        unit_price: item.unit_price ?? "",
        tax_amount: item.tax_amount ?? "",
        line_total: item.line_total ?? "",
      })),
  };
}

export function serializeDraftForDirtyCheck(draft: InvoiceReviewFormDraft): string {
  return JSON.stringify({
    vendor_name: draft.vendor_name,
    vendor_tax_id: draft.vendor_tax_id,
    vendor_email: draft.vendor_email,
    vendor_address: draft.vendor_address,
    invoice_number: draft.invoice_number,
    invoice_date: draft.invoice_date,
    due_date: draft.due_date,
    currency: draft.currency,
    po_number: draft.po_number,
    payment_terms: draft.payment_terms,
    subtotal_amount: draft.subtotal_amount,
    tax_amount: draft.tax_amount,
    discount_amount: draft.discount_amount,
    total_amount: draft.total_amount,
    review_notes: draft.review_notes,
    line_items: draft.line_items.map((row) => ({
      description: row.description,
      quantity: row.quantity,
      unit_price: row.unit_price,
      tax_amount: row.tax_amount,
      line_total: row.line_total,
    })),
  });
}

function isValidIsoCalendarDate(raw: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!match) return false;
  const year = Number.parseInt(match[1] ?? "", 10);
  const month = Number.parseInt(match[2] ?? "", 10);
  const day = Number.parseInt(match[3] ?? "", 10);
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

const DECIMAL_2DP_RE = /^-?(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;
const DECIMAL_4DP_RE = /^-?(?:\d+(?:\.\d{1,4})?|\.\d{1,4})$/;

function validateDecimalInput(
  raw: string,
  maxDecimals: 2 | 4,
  label: string,
): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const pattern = maxDecimals === 2 ? DECIMAL_2DP_RE : DECIMAL_4DP_RE;
  if (!pattern.test(trimmed)) {
    return `Enter a valid ${label.toLowerCase()} with up to ${maxDecimals} decimal places.`;
  }
  const scaled = tryParseScaledDecimal(trimmed, maxDecimals);
  if (scaled === null) {
    return `Enter a valid numeric ${label.toLowerCase()}.`;
  }
  if (scaled < 0n) {
    return `${label} cannot be negative.`;
  }
  return undefined;
}

export function validateReviewDraft(draft: InvoiceReviewFormDraft): ReviewFormValidationResult {
  const fieldErrors: ReviewFormValidationResult["fieldErrors"] = {};
  const lineErrors: Record<string, LineItemFieldErrors> = {};

  const currency = draft.currency.trim();
  if (currency && !/^[A-Za-z]{3}$/.test(currency)) {
    fieldErrors.currency = "Use a 3-letter ISO 4217 currency code (e.g., USD, EUR).";
  }

  const invDate = draft.invoice_date.trim();
  if (invDate && !isValidIsoCalendarDate(invDate)) {
    fieldErrors.invoice_date = "Enter a valid calendar date (YYYY-MM-DD between 1970 and 2100).";
  }

  const dueDate = draft.due_date.trim();
  if (dueDate && !isValidIsoCalendarDate(dueDate)) {
    fieldErrors.due_date = "Enter a valid calendar date (YYYY-MM-DD between 1970 and 2100).";
  }

  const email = draft.vendor_email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fieldErrors.vendor_email = "Enter a valid vendor email address or leave empty.";
  }

  const subErr = validateDecimalInput(draft.subtotal_amount, 2, "Subtotal");
  if (subErr) fieldErrors.subtotal_amount = subErr;
  const taxErr = validateDecimalInput(draft.tax_amount, 2, "Tax amount");
  if (taxErr) fieldErrors.tax_amount = taxErr;
  const discErr = validateDecimalInput(draft.discount_amount, 2, "Discount amount");
  if (discErr) fieldErrors.discount_amount = discErr;
  const totalErr = validateDecimalInput(draft.total_amount, 2, "Grand total");
  if (totalErr) fieldErrors.total_amount = totalErr;

  draft.line_items.forEach((row) => {
    const rowErr: LineItemFieldErrors = {};
    if (!row.description.trim()) {
      rowErr.description = "Description cannot be empty.";
    }
    const qErr = validateDecimalInput(row.quantity, 4, "Quantity");
    if (qErr) rowErr.quantity = qErr;
    const uErr = validateDecimalInput(row.unit_price, 4, "Unit price");
    if (uErr) rowErr.unit_price = uErr;
    const ltErr = validateDecimalInput(row.tax_amount, 2, "Line tax");
    if (ltErr) rowErr.tax_amount = ltErr;
    const totErr = validateDecimalInput(row.line_total, 2, "Line total");
    if (totErr) rowErr.line_total = totErr;

    if (Object.keys(rowErr).length > 0) {
      lineErrors[row.clientKey] = rowErr;
    }
  });

  const valid =
    Object.keys(fieldErrors).length === 0 && Object.keys(lineErrors).length === 0;
  return { valid, fieldErrors, lineErrors };
}

function toNullableTrimmed(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toNormalizedDecimalOrNull(value: string, scale: 2 | 4): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = tryParseScaledDecimal(trimmed, scale);
  return parsed !== null ? formatScaledDecimal(parsed, scale) : trimmed;
}

export function buildUpdatePayloadFromDraft(
  draft: InvoiceReviewFormDraft,
  expectedUpdatedAt?: string | null,
): InvoiceUpdateRequest {
  const currency = toNullableTrimmed(draft.currency);
  const lineItems: InvoiceLineItemInput[] = draft.line_items.map((row, idx) => ({
    line_order: idx + 1,
    description: row.description.trim(),
    quantity: toNormalizedDecimalOrNull(row.quantity, 4),
    unit_price: toNormalizedDecimalOrNull(row.unit_price, 4),
    tax_amount: toNormalizedDecimalOrNull(row.tax_amount, 2),
    line_total: toNormalizedDecimalOrNull(row.line_total, 2),
  }));

  return {
    vendor_name: toNullableTrimmed(draft.vendor_name),
    vendor_tax_id: toNullableTrimmed(draft.vendor_tax_id),
    vendor_email: toNullableTrimmed(draft.vendor_email),
    vendor_address: toNullableTrimmed(draft.vendor_address),
    invoice_number: toNullableTrimmed(draft.invoice_number),
    invoice_date: toNullableTrimmed(draft.invoice_date),
    due_date: toNullableTrimmed(draft.due_date),
    currency: currency ? currency.toUpperCase() : null,
    po_number: toNullableTrimmed(draft.po_number),
    payment_terms: toNullableTrimmed(draft.payment_terms),
    subtotal_amount: toNormalizedDecimalOrNull(draft.subtotal_amount, 2),
    tax_amount: toNormalizedDecimalOrNull(draft.tax_amount, 2),
    discount_amount: toNormalizedDecimalOrNull(draft.discount_amount, 2),
    total_amount: toNormalizedDecimalOrNull(draft.total_amount, 2),
    review_notes: toNullableTrimmed(draft.review_notes),
    line_items: lineItems,
    ...(expectedUpdatedAt ? { expected_updated_at: expectedUpdatedAt } : {}),
  };
}

/**
 * Pure informational fixed-point math preview reflecting backend tolerances (±$0.02 per line,
 * ±$0.05 aggregate). Never mutates user fields unless reviewer clicks an explicit helper action.
 */
export function computeInformationalMath(
  draft: InvoiceReviewFormDraft,
): InformationalMathFeedback {
  const lineFeedbackByKey: Record<string, LineItemMathFeedback> = {};
  let runningLineSum = "0.00";
  let allLinesHaveValidTotal = draft.line_items.length > 0;
  let hasLineTax = false;
  let runningLineTax = "0.00";

  for (const row of draft.line_items) {
    const qtyValid = tryParseScaledDecimal(row.quantity, 4) !== null;
    const priceValid = tryParseScaledDecimal(row.unit_price, 4) !== null;
    const expectedLine =
      qtyValid && priceValid ? multiplyQtyByUnitPrice(row.quantity, row.unit_price) : null;

    const totalScaled = tryParseScaledDecimal(row.line_total, 2);
    const actualLine =
      totalScaled !== null && row.line_total.trim()
        ? formatScaledDecimal(totalScaled, 2)
        : null;

    const hasMismatch =
      expectedLine !== null &&
      actualLine !== null &&
      !isWithinMoneyTolerance(actualLine, expectedLine, "0.02");

    lineFeedbackByKey[row.clientKey] = {
      clientKey: row.clientKey,
      expectedLineTotal: expectedLine,
      actualLineTotal: actualLine,
      hasMismatch,
    };

    if (actualLine !== null) {
      runningLineSum = addMoneyStrings(runningLineSum, actualLine);
    } else {
      allLinesHaveValidTotal = false;
    }

    const rowTaxScaled = tryParseScaledDecimal(row.tax_amount, 2);
    if (rowTaxScaled !== null && row.tax_amount.trim()) {
      hasLineTax = true;
      runningLineTax = addMoneyStrings(
        runningLineTax,
        formatScaledDecimal(rowTaxScaled, 2),
      );
    }
  }

  const lineItemsSum = allLinesHaveValidTotal ? runningLineSum : null;
  const lineTaxSum = hasLineTax ? runningLineTax : null;

  const subtotalScaled = tryParseScaledDecimal(draft.subtotal_amount, 2);
  const subtotal =
    subtotalScaled !== null && draft.subtotal_amount.trim()
      ? formatScaledDecimal(subtotalScaled, 2)
      : lineItemsSum;

  const taxScaled = tryParseScaledDecimal(draft.tax_amount, 2);
  const effectiveTax =
    taxScaled !== null && draft.tax_amount.trim()
      ? formatScaledDecimal(taxScaled, 2)
      : "0.00";

  const discScaled = tryParseScaledDecimal(draft.discount_amount, 2);
  const effectiveDiscount =
    discScaled !== null && draft.discount_amount.trim()
      ? formatScaledDecimal(discScaled, 2)
      : "0.00";

  const expectedTotal =
    subtotal !== null
      ? subtractMoneyStrings(addMoneyStrings(subtotal, effectiveTax), effectiveDiscount)
      : null;

  const extractedTotalScaled = tryParseScaledDecimal(draft.total_amount, 2);
  const extractedTotal =
    extractedTotalScaled !== null && draft.total_amount.trim()
      ? formatScaledDecimal(extractedTotalScaled, 2)
      : null;

  let totalDeltaSigned: string | null = null;
  let hasTotalMismatch = false;
  if (expectedTotal !== null && extractedTotal !== null) {
    hasTotalMismatch = !isWithinMoneyTolerance(extractedTotal, expectedTotal, "0.05");
    const cmp = compareMoneyStrings(extractedTotal, expectedTotal);
    if (cmp > 0) {
      totalDeltaSigned = `+${absDiffMoneyStrings(extractedTotal, expectedTotal)}`;
    } else if (cmp < 0) {
      totalDeltaSigned = `-${absDiffMoneyStrings(extractedTotal, expectedTotal)}`;
    } else {
      totalDeltaSigned = "0.00";
    }
  }

  return {
    lineFeedbackByKey,
    lineItemsSum,
    lineTaxSum,
    expectedTotal,
    extractedTotal,
    totalDeltaSigned,
    hasTotalMismatch,
  };
}

export function groupBackendIssuesByField(
  issues: ValidationIssueResponse[],
): Record<string, ValidationIssueResponse[]> {
  const map: Record<string, ValidationIssueResponse[]> = {};
  for (const issue of issues) {
    const key = issue.field || "_general";
    if (!map[key]) {
      map[key] = [];
    }
    map[key]!.push(issue);
  }
  return map;
}
