import { LedgerInputField } from "@/components/review/LedgerInputField";
import type {
  InformationalMathFeedback,
  InvoiceReviewFormDraft,
  ReviewFormValidationResult,
} from "@/lib/invoiceReviewForm";
import { formatCurrency } from "@/lib/decimal";
import type { InvoiceDetailResponse, ValidationIssueResponse } from "@/types/api";

export interface ExtractedInfoFormProps {
  invoice: InvoiceDetailResponse;
  draft: InvoiceReviewFormDraft;
  validationErrors: ReviewFormValidationResult;
  issuesByField: Record<string, ValidationIssueResponse[]>;
  mathFeedback: InformationalMathFeedback;
  isEditable: boolean;
  onFieldChange: <K extends keyof Omit<InvoiceReviewFormDraft, "line_items">>(
    field: K,
    value: string,
  ) => void;
}

export function ExtractedInfoForm({
  invoice,
  draft,
  validationErrors,
  issuesByField,
  mathFeedback,
  isEditable,
  onFieldChange,
}: ExtractedInfoFormProps) {
  const effectiveCurrency = draft.currency.trim().toUpperCase() || invoice.currency || null;
  const readOnly = !isEditable;

  const displaySubtotal = draft.subtotal_amount.trim()
    ? formatCurrency(draft.subtotal_amount, effectiveCurrency)
    : "Not provided";
  const displayTax = draft.tax_amount.trim()
    ? formatCurrency(draft.tax_amount, effectiveCurrency)
    : "Not provided";
  const displayDiscount = draft.discount_amount.trim()
    ? formatCurrency(draft.discount_amount, effectiveCurrency)
    : "Not provided";

  return (
    <div className="space-y-4">
      {/* Section 1: Vendor & Invoice Identification */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold tracking-tight text-text-primary">
            Invoice details
          </h3>
          <span className="text-[11px] text-text-secondary">
            Missing values are shown as not provided.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <LedgerInputField
            id="review-vendor-name"
            label="Vendor Name"
            required
            value={draft.vendor_name}
            wasOriginallyNull={
              !(invoice.vendor_name_extracted ?? invoice.vendor?.name)
            }
            readOnly={readOnly}
            maxLength={255}
            clientError={validationErrors.fieldErrors.vendor_name}
            backendIssues={issuesByField.vendor_name}
            onChange={(val) => onFieldChange("vendor_name", val)}
          />

          <LedgerInputField
            id="review-invoice-number"
            label="Invoice Number"
            required
            mono
            value={draft.invoice_number}
            wasOriginallyNull={!invoice.invoice_number}
            readOnly={readOnly}
            maxLength={128}
            clientError={validationErrors.fieldErrors.invoice_number}
            backendIssues={issuesByField.invoice_number}
            onChange={(val) => onFieldChange("invoice_number", val)}
          />

          <LedgerInputField
            id="review-vendor-tax-id"
            label="Vendor Tax ID"
            mono
            value={draft.vendor_tax_id}
            wasOriginallyNull={
              !(invoice.vendor_tax_id_extracted ?? invoice.vendor?.tax_id)
            }
            readOnly={readOnly}
            maxLength={100}
            nullCaption="Omitted from extraction (preserved null)"
            clientError={validationErrors.fieldErrors.vendor_tax_id}
            onChange={(val) => onFieldChange("vendor_tax_id", val)}
          />

          <LedgerInputField
            id="review-vendor-email"
            label="Vendor Email"
            type="email"
            value={draft.vendor_email}
            wasOriginallyNull={
              !(invoice.vendor_email_extracted ?? invoice.vendor?.email)
            }
            readOnly={readOnly}
            maxLength={255}
            nullCaption="Omitted from extraction (preserved null)"
            clientError={validationErrors.fieldErrors.vendor_email}
            onChange={(val) => onFieldChange("vendor_email", val)}
          />
        </div>

        <LedgerInputField
          id="review-vendor-address"
          label="Vendor Address"
          multiline
          value={draft.vendor_address}
          wasOriginallyNull={
            !(invoice.vendor_address_extracted ?? invoice.vendor?.address)
          }
          readOnly={readOnly}
          maxLength={2000}
          nullCaption="Omitted from extraction (preserved null)"
          clientError={validationErrors.fieldErrors.vendor_address}
          onChange={(val) => onFieldChange("vendor_address", val)}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <LedgerInputField
            id="review-invoice-date"
            label="Invoice Date"
            required
            type="date"
            mono
            value={draft.invoice_date}
            wasOriginallyNull={!invoice.invoice_date}
            readOnly={readOnly}
            clientError={validationErrors.fieldErrors.invoice_date}
            backendIssues={issuesByField.invoice_date}
            onChange={(val) => onFieldChange("invoice_date", val)}
          />

          <LedgerInputField
            id="review-due-date"
            label="Due Date"
            type="date"
            mono
            value={draft.due_date}
            wasOriginallyNull={!invoice.due_date}
            readOnly={readOnly}
            nullCaption="Omitted — confirm or leave blank"
            clientError={validationErrors.fieldErrors.due_date}
            backendIssues={issuesByField.due_date}
            onChange={(val) => onFieldChange("due_date", val)}
          />

          <LedgerInputField
            id="review-currency"
            label="Currency"
            required
            mono
            value={draft.currency}
            wasOriginallyNull={!invoice.currency}
            readOnly={readOnly}
            maxLength={3}
            placeholder="Choose a currency"
            clientError={validationErrors.fieldErrors.currency}
            backendIssues={issuesByField.currency}
            onChange={(val) => onFieldChange("currency", val.toUpperCase())}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <LedgerInputField
            id="review-po-number"
            label="Purchase Order (PO #)"
            mono
            value={draft.po_number}
            wasOriginallyNull={!invoice.po_number}
            readOnly={readOnly}
            maxLength={128}
            nullCaption="Omitted on source document"
            clientError={validationErrors.fieldErrors.po_number}
            onChange={(val) => onFieldChange("po_number", val)}
          />

          <LedgerInputField
            id="review-payment-terms"
            label="Payment Terms"
            value={draft.payment_terms}
            wasOriginallyNull={!invoice.payment_terms}
            readOnly={readOnly}
            maxLength={128}
            nullCaption="Omitted on source document"
            clientError={validationErrors.fieldErrors.payment_terms}
            onChange={(val) => onFieldChange("payment_terms", val)}
          />
        </div>
      </div>

      {/* Section 2: Financial Totals */}
      <div className="space-y-3 border-t border-border-default pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold tracking-tight text-text-primary">
            Financial Summary ({effectiveCurrency ?? "Currency Unset"})
          </h3>
          <span className="text-[11px] text-text-secondary">
            Amounts are in the invoice currency. No currency conversion is applied.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <LedgerInputField
            id="review-subtotal-amount"
            label="Subtotal"
            mono
            value={draft.subtotal_amount}
            wasOriginallyNull={invoice.subtotal_amount === null}
            readOnly={readOnly}
            clientError={validationErrors.fieldErrors.subtotal_amount}
            backendIssues={issuesByField.subtotal_amount}
            onChange={(val) => onFieldChange("subtotal_amount", val)}
          />

          <LedgerInputField
            id="review-tax-amount"
            label="Tax Amount"
            mono
            value={draft.tax_amount}
            wasOriginallyNull={invoice.tax_amount === null}
            readOnly={readOnly}
            clientError={validationErrors.fieldErrors.tax_amount}
            backendIssues={issuesByField.tax_amount}
            onChange={(val) => onFieldChange("tax_amount", val)}
          />

          <LedgerInputField
            id="review-discount-amount"
            label="Discount Amount"
            mono
            value={draft.discount_amount}
            wasOriginallyNull={invoice.discount_amount === null}
            readOnly={readOnly}
            clientError={validationErrors.fieldErrors.discount_amount}
            backendIssues={issuesByField.discount_amount}
            onChange={(val) => onFieldChange("discount_amount", val)}
          />

          <LedgerInputField
            id="review-total-amount"
            label={`Grand Total${effectiveCurrency ? ` (${effectiveCurrency})` : ""}`}
            required
            mono
            value={draft.total_amount}
            wasOriginallyNull={invoice.total_amount === null}
            readOnly={readOnly}
            clientError={validationErrors.fieldErrors.total_amount}
            backendIssues={issuesByField.total_amount}
            onChange={(val) => onFieldChange("total_amount", val)}
          />
        </div>

        {/* Informational Fixed-Point Reconciliation Readout (Figma S-04 bottom summary) */}
        <details className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle px-3.5 py-2.5 text-xs space-y-2">
          <summary className="cursor-pointer font-medium focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]">Calculation details</summary>
          <p className="text-text-secondary">
            Entered Summary — Subtotal:{" "}
            <span className="font-mono-tabular font-medium text-text-primary">
              {displaySubtotal}
            </span>{" "}
            | Tax:{" "}
            <span className="font-mono-tabular font-medium text-text-primary">
              {displayTax}
            </span>{" "}
            | Discount:{" "}
            <span className="font-mono-tabular font-medium text-text-primary">
              {displayDiscount}
            </span>
          </p>
          {mathFeedback.expectedTotal !== null ? (
            <p
              className={
                mathFeedback.hasTotalMismatch
                  ? "font-mono-tabular font-medium text-status-danger-fg"
                  : "font-mono-tabular font-medium text-status-success-fg"
              }
              data-testid="informational-total-comparison"
            >
              Informational Check (Subtotal + Tax − Discount):{" "}
              {formatCurrency(mathFeedback.expectedTotal, effectiveCurrency)} vs Grand Total:{" "}
              {mathFeedback.extractedTotal
                ? formatCurrency(mathFeedback.extractedTotal, effectiveCurrency)
                : "Not provided"}
              {mathFeedback.hasTotalMismatch && mathFeedback.totalDeltaSigned
                ? ` (Delta: ${mathFeedback.totalDeltaSigned})`
                : mathFeedback.extractedTotal
                  ? " (Within ±0.05 tolerance)"
                  : ""}
            </p>
          ) : (
            <p className="text-[11px] text-text-secondary">
              Add a subtotal or line amounts to compare totals. Save changes to check the invoice.
            </p>
          )}
        </details>

        <LedgerInputField
          id="review-notes"
          label="Reviewer Notes (Saved with Corrections)"
          multiline
          value={draft.review_notes}
          wasOriginallyNull={false}
          readOnly={readOnly}
          maxLength={2000}
          placeholder="Optional accounting or correction notes for audit log..."
          clientError={validationErrors.fieldErrors.review_notes}
          onChange={(val) => onFieldChange("review_notes", val)}
        />
      </div>
    </div>
  );
}
