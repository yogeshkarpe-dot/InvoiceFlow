import { describe, expect, it } from "vitest";

import {
  describeDuplicateSignal,
  evaluateApprovalEligibility,
  resolveValidationFieldTarget,
  summarizeValidationIssues,
  validateReasonMinimum,
} from "@/lib/invoiceWorkflow";
import type { ValidationIssueResponse } from "@/types/api";

function makeIssue(
  partial: Partial<ValidationIssueResponse>,
): ValidationIssueResponse {
  return {
    code: "TOTAL_MISMATCH",
    severity: "error",
    field: "total_amount",
    message: "Mismatch",
    expected: "100.00",
    actual: "120.00",
    difference: "20.00",
    ...partial,
  };
}

describe("Step 7.8 — invoiceWorkflow helpers", () => {
  it("partitions authoritative backend blocking errors and warnings without inventing passed counts", () => {
    const failedSummary = summarizeValidationIssues({
      validation_status: "failed",
      validation_issues: [
        makeIssue({ code: "TOTAL_MISMATCH", severity: "error" }),
        makeIssue({ code: "DUE_BEFORE_INVOICE_DATE", severity: "warning", field: "due_date" }),
      ],
    });
    expect(failedSummary.blockingCount).toBe(1);
    expect(failedSummary.warningCount).toBe(1);
    expect(failedSummary.hasBlockingErrors).toBe(true);
    expect(failedSummary.hasWarnings).toBe(true);
    expect(failedSummary.isPassedClean).toBe(false);

    const passedSummary = summarizeValidationIssues({
      validation_status: "passed",
      validation_issues: [],
    });
    expect(passedSummary.isPassedClean).toBe(true);
    expect(passedSummary.blockingCount).toBe(0);
    expect(passedSummary.warningCount).toBe(0);
  });

  it("enforces exact backend approval and rejection eligibility rules across statuses", () => {
    expect(
      evaluateApprovalEligibility({
        invoice: {
          status: "approved",
          validation_status: "passed",
          validation_issues: [],
          duplicate_status: "none",
        },
        isDirty: false,
        mode: "user",
        hasUser: true,
      }),
    ).toMatchObject({
      canApprove: false,
      canReject: false,
      blockCode: "FINALIZED",
    });

    expect(
      evaluateApprovalEligibility({
        invoice: {
          status: "extracting",
          validation_status: "pending",
          validation_issues: [],
          duplicate_status: "none",
        },
        isDirty: false,
        mode: "user",
        hasUser: true,
      }),
    ).toMatchObject({
      canApprove: false,
      canReject: false,
      blockCode: "EXTRACTION_IN_PROGRESS",
    });

    expect(
      evaluateApprovalEligibility({
        invoice: {
          status: "failed",
          validation_status: "failed",
          validation_issues: [makeIssue({})],
          duplicate_status: "none",
        },
        isDirty: false,
        mode: "user",
        hasUser: true,
      }),
    ).toMatchObject({
      canApprove: false,
      canReject: true,
      blockCode: "EXTRACTION_FAILED_SAVE_FIRST",
    });

    expect(
      evaluateApprovalEligibility({
        invoice: {
          status: "needs_review",
          validation_status: "passed",
          validation_issues: [],
          duplicate_status: "none",
        },
        isDirty: true,
        mode: "user",
        hasUser: true,
      }),
    ).toMatchObject({
      canApprove: false,
      canReject: true,
      blockCode: "UNSAVED_CHANGES",
    });

    expect(
      evaluateApprovalEligibility({
        invoice: {
          status: "needs_review",
          validation_status: "warning",
          validation_issues: [
            makeIssue({ code: "DUE_BEFORE_INVOICE_DATE", severity: "warning", field: "due_date" }),
          ],
          duplicate_status: "potential_duplicate",
        },
        isDirty: false,
        mode: "user",
        hasUser: true,
      }),
    ).toMatchObject({
      canApprove: true,
      canReject: true,
      requiresDuplicateOverride: true,
      blockCode: null,
    });
  });

  it("classifies duplicate signals, field navigation targets, and min-length reasons cleanly", () => {
    expect(describeDuplicateSignal("exact_file_duplicate").isExactSignal).toBe(true);
    expect(describeDuplicateSignal("vendor_invoice_number_duplicate").isExactSignal).toBe(true);
    expect(describeDuplicateSignal("near_duplicate").isExactSignal).toBe(false);

    expect(resolveValidationFieldTarget("total_amount")).toEqual({
      label: "Grand Total",
      domId: "review-total-amount",
      dataAttrField: null,
    });
    expect(resolveValidationFieldTarget("line_items[1].line_total")).toEqual({
      label: "Line #2 · Line Total",
      domId: null,
      dataAttrField: "line_items[1].line_total",
    });

    expect(validateReasonMinimum("  abc ").valid).toBe(false);
    expect(validateReasonMinimum("  Valid duplicate note ").valid).toBe(true);
  });
});
