import type {
  InvoiceDetailResponse,
  ValidationIssueResponse,
  WorkspaceMode,
} from "@/types/api";

export interface ValidationSummaryBreakdown {
  blockingErrors: ValidationIssueResponse[];
  warnings: ValidationIssueResponse[];
  blockingCount: number;
  warningCount: number;
  hasBlockingErrors: boolean;
  hasWarnings: boolean;
  isPassedClean: boolean;
}

export type ApprovalBlockCode =
  | "AUTH_REQUIRED"
  | "FINALIZED"
  | "EXTRACTION_IN_PROGRESS"
  | "EXTRACTION_FAILED_SAVE_FIRST"
  | "UNSAVED_CHANGES"
  | "BLOCKING_VALIDATION_ERRORS";

export interface ApprovalEligibilityResult {
  canApprove: boolean;
  canReject: boolean;
  requiresDuplicateOverride: boolean;
  blockCode: ApprovalBlockCode | null;
  blockReason: string | null;
}

export interface DuplicateSignalDisplayMeta {
  badgeLabel: string;
  severityLabel: string;
  isExactSignal: boolean;
  explanation: string;
}

const DUPLICATE_SIGNAL_META: Record<string, DuplicateSignalDisplayMeta> = {
  exact_file_duplicate: {
    badgeLabel: "Exact File Duplicate (SHA-256)",
    severityLabel: "High Severity",
    isExactSignal: true,
    explanation:
      "Document bytes match an active invoice in this workspace (identical SHA-256 checksum).",
  },
  vendor_invoice_number_duplicate: {
    badgeLabel: "Exact Business ID Duplicate",
    severityLabel: "High Severity",
    isExactSignal: true,
    explanation:
      "Normalized vendor name and normalized invoice number match an existing active invoice.",
  },
  near_duplicate: {
    badgeLabel: "Near Duplicate Heuristic (±3 Days)",
    severityLabel: "Medium Severity",
    isExactSignal: false,
    explanation:
      "Same normalized vendor, identical grand total, and invoice date within ±3 days. Heuristic match only — verify before deciding.",
  },
};

const VALIDATION_FIELD_METADATA: Record<
  string,
  { domId: string; label: string }
> = {
  vendor_name: { domId: "review-vendor-name", label: "Vendor Name" },
  invoice_number: { domId: "review-invoice-number", label: "Invoice Number" },
  invoice_date: { domId: "review-invoice-date", label: "Invoice Date" },
  due_date: { domId: "review-due-date", label: "Due Date" },
  currency: { domId: "review-currency", label: "Currency" },
  subtotal_amount: { domId: "review-subtotal-amount", label: "Subtotal" },
  tax_amount: { domId: "review-tax-amount", label: "Tax Amount" },
  discount_amount: { domId: "review-discount-amount", label: "Discount Amount" },
  total_amount: { domId: "review-total-amount", label: "Grand Total" },
  line_items: { domId: "line-items-section", label: "Line Items" },
};

const LINE_SUBFIELD_LABELS: Record<string, string> = {
  description: "Description",
  quantity: "Qty",
  unit_price: "Unit Price",
  tax_amount: "Line Tax",
  line_total: "Line Total",
};

/**
 * Partition authoritative backend validation issues strictly by server severity without
 * fabricating unreturned "passed check" counts.
 */
export function summarizeValidationIssues(
  invoice: Pick<InvoiceDetailResponse, "validation_status" | "validation_issues">,
): ValidationSummaryBreakdown {
  const blockingErrors = invoice.validation_issues.filter(
    (issue) => issue.severity === "error",
  );
  const warnings = invoice.validation_issues.filter(
    (issue) => issue.severity !== "error",
  );

  return {
    blockingErrors,
    warnings,
    blockingCount: blockingErrors.length,
    warningCount: warnings.length,
    hasBlockingErrors: blockingErrors.length > 0 || invoice.validation_status === "failed",
    hasWarnings: warnings.length > 0 || invoice.validation_status === "warning",
    isPassedClean:
      invoice.validation_status === "passed" &&
      blockingErrors.length === 0 &&
      warnings.length === 0,
  };
}

/**
 * Derive invoice approval and rejection eligibility matching backend transaction preconditions.
 */
export function evaluateApprovalEligibility(params: {
  invoice: Pick<
    InvoiceDetailResponse,
    "status" | "validation_status" | "validation_issues" | "duplicate_status"
  >;
  isDirty: boolean;
  mode: WorkspaceMode;
  hasUser: boolean;
}): ApprovalEligibilityResult {
  const { invoice, isDirty, mode, hasUser } = params;
  const requiresDuplicateOverride = invoice.duplicate_status === "potential_duplicate";

  if (mode === "user" && !hasUser) {
    return {
      canApprove: false,
      canReject: false,
      requiresDuplicateOverride,
      blockCode: "AUTH_REQUIRED",
      blockReason: "Sign in to approve or reject invoices in your Private Workspace.",
    };
  }

  if (invoice.status === "approved" || invoice.status === "rejected") {
    return {
      canApprove: false,
      canReject: false,
      requiresDuplicateOverride,
      blockCode: "FINALIZED",
      blockReason: `Invoice is already ${invoice.status} and permanently locked.`,
    };
  }

  const canReject = invoice.status === "needs_review" || invoice.status === "failed";

  if (invoice.status === "uploaded" || invoice.status === "extracting") {
    return {
      canApprove: false,
      canReject: false,
      requiresDuplicateOverride,
      blockCode: "EXTRACTION_IN_PROGRESS",
      blockReason:
        "AI extraction is still running. Approval and rejection unlock once extraction settles.",
    };
  }

  if (invoice.status === "failed") {
    return {
      canApprove: false,
      canReject,
      requiresDuplicateOverride,
      blockCode: "EXTRACTION_FAILED_SAVE_FIRST",
      blockReason:
        "Automated extraction failed. Enter missing fields and click Save Changes to move this invoice to Pending Review before approving.",
    };
  }

  if (isDirty) {
    return {
      canApprove: false,
      canReject,
      requiresDuplicateOverride,
      blockCode: "UNSAVED_CHANGES",
      blockReason:
        "You have unsaved edits. Save Changes so deterministic backend validation runs on your updates before approving.",
    };
  }

  const summary = summarizeValidationIssues(invoice);
  if (summary.hasBlockingErrors) {
    const countLabel =
      summary.blockingCount > 0
        ? `${summary.blockingCount} blocking validation error${summary.blockingCount > 1 ? "s" : ""}`
        : "blocking validation errors";
    return {
      canApprove: false,
      canReject,
      requiresDuplicateOverride,
      blockCode: "BLOCKING_VALIDATION_ERRORS",
      blockReason: `Resolve ${countLabel} and save corrections before approving.`,
    };
  }

  return {
    canApprove: invoice.status === "needs_review",
    canReject,
    requiresDuplicateOverride,
    blockCode: null,
    blockReason: null,
  };
}

export function describeDuplicateSignal(signalType: string): DuplicateSignalDisplayMeta {
  return (
    DUPLICATE_SIGNAL_META[signalType] ?? {
      badgeLabel: signalType,
      severityLabel: "Flagged",
      isExactSignal: false,
      explanation:
        "Flagged by duplicate detector. Inspect candidate invoice details before confirming.",
    }
  );
}

export function resolveValidationFieldTarget(field: string): {
  label: string;
  domId: string | null;
  dataAttrField: string | null;
} {
  const staticTarget = VALIDATION_FIELD_METADATA[field];
  if (staticTarget) {
    return {
      label: staticTarget.label,
      domId: staticTarget.domId,
      dataAttrField: null,
    };
  }

  const lineMatch = /^line_items\[(\d+)\]\.([a-z_]+)$/.exec(field);
  if (lineMatch) {
    const idx = Number.parseInt(lineMatch[1] ?? "0", 10);
    const subField = lineMatch[2] ?? "line_total";
    const subLabel = LINE_SUBFIELD_LABELS[subField] ?? subField;
    return {
      label: `Line #${idx + 1} · ${subLabel}`,
      domId: null,
      dataAttrField: `line_items[${idx}].${subField}`,
    };
  }

  return {
    label: field,
    domId: null,
    dataAttrField: null,
  };
}

export function validateReasonMinimum(rawReason: string, minChars = 5): {
  cleaned: string;
  valid: boolean;
  error: string | null;
} {
  const cleaned = rawReason.trim();
  if (cleaned.length < minChars) {
    return {
      cleaned,
      valid: false,
      error: `Enter at least ${minChars} non-space characters (${cleaned.length}/${minChars}).`,
    };
  }
  if (cleaned.length > 2000) {
    return {
      cleaned,
      valid: false,
      error: "Reason must not exceed 2000 characters.",
    };
  }
  return {
    cleaned,
    valid: true,
    error: null,
  };
}
