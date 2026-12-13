import { formatCurrency } from "@/lib/decimal";
import { resolveValidationFieldTarget } from "@/lib/invoiceWorkflow";
import type { AuditEventResponse, ValidationIssueResponse } from "@/types/api";

export function validationMessage(issue: ValidationIssueResponse, currency?: string | null): string {
  const field = resolveValidationFieldTarget(issue.field).label;
  const amount = (value: string) => currency ? `${formatCurrency(value, currency)} ${currency}` : value;
  const mismatches: Record<string, string> = {
    TOTAL_MISMATCH: "Invoice total does not match",
    SUBTOTAL_MISMATCH: "Subtotal does not match the line items",
    LINE_TOTAL_MISMATCH: "Line amount does not match quantity and unit price",
    LINE_ITEM_TOTAL_MISMATCH: "Line amount does not match quantity and unit price",
    LINE_MATH_MISMATCH: "Line amount does not match quantity and unit price",
    TAX_MISMATCH: "Invoice tax does not match the sum of line-item taxes",
  };
  if (mismatches[issue.code]) {
    const parts = [mismatches[issue.code] + "."];
    if (issue.expected !== null) parts.push(`Calculated: ${amount(issue.expected)}.`);
    if (issue.actual !== null) parts.push(`Entered: ${amount(issue.actual)}.`);
    if (issue.difference !== null) parts.push(`Difference: ${amount(issue.difference)}.`);
    parts.push("Review the amounts before approving.");
    return parts.join(" ");
  }
  const messages: Record<string, string> = {
    MISSING_REQUIRED_FIELD: `Add ${field.toLowerCase()} before approving.`,
    INVALID_DATE_RANGE: `Enter a supported ${field.toLowerCase()}.`,
    DUE_BEFORE_INVOICE_DATE: "The due date is before the invoice date. Check the dates.",
    NEGATIVE_AMOUNT: `${field} cannot be negative for this invoice.`,
    NO_LINE_ITEMS: "No line items were found. Check the invoice details against the document.",
    MISSING_LINE_TOTAL: `Add the missing amount for ${field.toLowerCase()}.`,
    MISSING_SUBTOTAL: "Subtotal was not provided. The line-item sum is used to check the total.",
    DISCOUNT_EXCEEDS_SUBTOTAL: "The discount exceeds the subtotal. Check the amounts.",
  };
  return messages[issue.code] ?? "Check the highlighted invoice detail against the document.";
}

export function customerErrorMessage(code: string, status: number): string {
  const messages: Record<string, string> = {
    INVALID_CREDENTIALS: "Email or password is incorrect.",
    INVALID_CURRENT_PASSWORD: "Your current password is incorrect.",
    EMAIL_ALREADY_REGISTERED: "Unable to create this account. Try signing in or use another email.",
    INVALID_OR_EXPIRED_RESET_TOKEN: "This reset link is invalid or has expired.",
    PASSWORD_RECOVERY_UNAVAILABLE: "Password recovery is unavailable on this demo. You can return to sign in or explore sample invoices.",
    CSRF_VALIDATION_FAILED: "We could not verify this request. Reload the page and try again.",
    LIVE_EXTRACTION_DISABLED: "Live invoice processing is intentionally disabled in this hosted demo. Try a sample invoice.",
    AI_NOT_CONFIGURED: "Invoice processing is temporarily unavailable. Try again later.",
    AI_CONFIGURATION_ERROR: "Invoice processing is temporarily unavailable. Try again later.",
    EXTRACTION_INVALID_RESPONSE: "We could not read reliable invoice details from this file. Check that it is legible and try again.",
    EXTRACTION_FAILED: "Invoice processing failed. Check the file and try again.",
    DOCUMENT_PERSISTENCE_DISABLED: "Original file unavailable. Attach a copy for comparison; it stays in this browser and is not uploaded.",
    UNSUPPORTED_MEDIA_TYPE: "Choose a PDF, JPG or PNG invoice.",
    PAYLOAD_TOO_LARGE: "Choose a file up to 5 MB.",
    PDF_PAGE_LIMIT_EXCEEDED: "Choose a PDF with up to 5 pages.",
    PDF_ENCRYPTED: "Choose a PDF that is not password protected.",
    DUPLICATE_OVERRIDE_REQUIRED: "This may be a duplicate. Compare the invoices and record why you want to approve it.",
    INVOICE_NOT_FOUND: "This invoice is unavailable. Return to your invoices to continue.",
    EXPORT_LIMIT_EXCEEDED: "Export is limited to 5000 invoices. Narrow your filters and try again.",
    PASSWORD_SAME_AS_CURRENT: "Choose a different password from your current password.",
    NETWORK_ERROR: "Connection lost. Check your connection and try again.",
    REQUEST_TIMEOUT: "This is taking longer than expected. Please try again.",
    EXTRACTION_TIMEOUT: "Invoice processing timed out. Check your invoice list before trying again.",
    REQUEST_ABORTED: "This request was cancelled.",
    VALIDATION_ERROR: "Check the highlighted fields and try again.",
    VALIDATION_GATE_FAILED: "Correct the invoice amount errors before approving.",
    STALE_UPDATE: "This invoice was updated elsewhere. Load the latest version while keeping your edits, or discard your edits and reload.",
  };
  if (messages[code]) return messages[code];
  if (status === 401) return "Sign in again to continue.";
  if (status === 403) return "You do not have access to this action.";
  if (status === 404) return "This item is unavailable. Return to your invoices to continue.";
  if (status === 409) return "This invoice cannot be changed right now. Review its latest status before trying again.";
  if (status === 429) return "Too many requests right now. Wait a moment before trying again.";
  if (status === 408) return "This is taking longer than expected. Check whether the invoice was saved before trying again.";
  if (status === 503 || status === 502) return "This service is temporarily unavailable. Try again shortly.";
  return "We could not complete this action. Please try again shortly.";
}

export function activitySummary(event: AuditEventResponse): string {
  const labels: Record<string, string> = {
    "invoice.extracted": "Invoice details added for review.",
    "invoice.uploaded": "Invoice added.",
    "invoice.updated": "Invoice details updated.",
    "invoice.validated": "Invoice amounts checked.",
    "invoice.duplicate_detected": "Possible duplicate found. Compare the invoices before deciding.",
    "invoice.approved": "Invoice approved.",
    "invoice.rejected": "Invoice rejected.",
    "invoice.deleted": "Invoice removed from the list.",
    "auth.registered": "Account created.",
    "auth.login": "Signed in.",
    "auth.profile_updated": "Account details updated.",
    "auth.password_changed": "Password changed.",
    "auth.password_reset": "Password reset.",
    "auth.logout": "Signed out.",
    "auth.logout_all": "Signed out on all devices.",
  };
  return labels[event.event_type] ?? "Account activity recorded.";
}
