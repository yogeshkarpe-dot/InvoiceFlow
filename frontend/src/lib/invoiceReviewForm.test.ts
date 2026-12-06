import { afterEach, describe, expect, it } from "vitest";

import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import {
  applyDemoSandboxToInvoiceDetail,
  getDemoSandboxExtractedDetail,
  recordDemoSandboxCorrection,
  recordDemoSandboxExtraction,
} from "@/lib/demoSandboxInvoices";
import {
  buildDraftFromDetail,
  buildUpdatePayloadFromDraft,
  computeInformationalMath,
  groupBackendIssuesByField,
  serializeDraftForDirtyCheck,
  validateReviewDraft,
} from "@/lib/invoiceReviewForm";
import type {
  ExtractionResponse,
  InvoiceDetailResponse,
  SandboxValidateResponse,
} from "@/types/api";

function makeDetail(
  overrides: Partial<InvoiceDetailResponse> = {},
): InvoiceDetailResponse {
  return {
    id: "inv-rev-1",
    is_demo: false,
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "upload",
    original_filename: "apex_884.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 195880,
    file_sha256: "b".repeat(64),
    demo_asset_key: null,
    vendor: {
      id: "vend-1",
      name: "Apex Freight Logistics Inc.",
      tax_id: null,
      email: "invoices@apex.example",
      address: "510 Dockside Ave",
    },
    vendor_name_extracted: "Apex Freight Logistics Inc.",
    vendor_tax_id_extracted: null,
    vendor_email_extracted: "invoices@apex.example",
    vendor_address_extracted: "510 Dockside Ave",
    invoice_number: "INV-2026-884",
    invoice_date: "2026-11-28",
    due_date: null,
    currency: "USD",
    po_number: null,
    payment_terms: "Net 30",
    subtotal_amount: "1300.00",
    tax_amount: null,
    discount_amount: "0.00",
    total_amount: "1390.00",
    ai_confidence: "0.940",
    ai_model: "gemini-2.5-flash",
    ai_prompt_version: "v1",
    raw_extraction_json: { vendor_name: "Apex Freight Logistics Inc.", total_amount: 1390.0 },
    extraction_error: null,
    validation_status: "failed",
    validation_issues: [
      {
        code: "TOTAL_MISMATCH",
        severity: "error",
        field: "total_amount",
        message: "Grand total differs from subtotal + tax - discount.",
        expected: "1300.00",
        actual: "1390.00",
        difference: "90.00",
      },
    ],
    duplicate_status: "none",
    duplicate_of_invoice_id: null,
    duplicate_details: [],
    review_notes: null,
    rejection_reason: null,
    reviewed_by: null,
    reviewed_at: null,
    line_items: [
      {
        id: "li-1",
        line_order: 1,
        description: "Freight Haul",
        quantity: "2.0000",
        unit_price: "450.0000",
        tax_amount: null,
        line_total: "900.00",
      },
      {
        id: "li-2",
        line_order: 2,
        description: "Liftgate Handling",
        quantity: "1.0000",
        unit_price: "400.0000",
        tax_amount: null,
        line_total: "400.00",
      },
    ],
    audit_events: [],
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:05:00.123456Z",
    ...overrides,
  };
}

describe("invoiceReviewForm precision, validation, and DemoSandbox correction persistence", () => {
  afterEach(() => {
    sessionStorage.clear();
  });

  it("initializes nulls distinct from explicit 0.00 and tracks dirty snapshot changes", () => {
    const detail = makeDetail();
    const draft = buildDraftFromDetail(detail);

    expect(draft.tax_amount).toBe("");
    expect(draft.due_date).toBe("");
    expect(draft.discount_amount).toBe("0.00");
    expect(draft.line_items).toHaveLength(2);
    expect(draft.line_items[0]?.clientKey).toBe("li-1");

    const baseSig = serializeDraftForDirtyCheck(draft);
    const modified = { ...draft, total_amount: "1300.00" };
    expect(serializeDraftForDirtyCheck(modified)).not.toBe(baseSig);
    expect(
      serializeDraftForDirtyCheck({ ...modified, total_amount: "1390.00" }),
    ).toBe(baseSig);
  });

  it("validates malformed financial/date/currency formats while allowing saving unresolved math mismatches", () => {
    const detail = makeDetail();
    const draft = buildDraftFromDetail(detail);

    // Accounting TOTAL_MISMATCH alone must NOT block saving draft corrections
    expect(validateReviewDraft(draft).valid).toBe(true);

    const invalid = validateReviewDraft({
      ...draft,
      currency: "US",
      invoice_date: "2026-02-30",
      vendor_email: "not-an-email",
      subtotal_amount: "-10.00",
      total_amount: "12.345",
      line_items: [
        {
          clientKey: "row-x",
          id: null,
          description: " ",
          quantity: "1.12345",
          unit_price: "bad",
          tax_amount: "",
          line_total: "-5.00",
        },
      ],
    });

    expect(invalid.valid).toBe(false);
    expect(invalid.fieldErrors.currency).toMatch(/ISO 4217/i);
    expect(invalid.fieldErrors.invoice_date).toMatch(/calendar date/i);
    expect(invalid.fieldErrors.vendor_email).toMatch(/email/i);
    expect(invalid.fieldErrors.subtotal_amount).toMatch(/negative/i);
    expect(invalid.fieldErrors.total_amount).toMatch(/2 decimal places/i);
    expect(invalid.lineErrors["row-x"]?.description).toMatch(/empty/i);
    expect(invalid.lineErrors["row-x"]?.quantity).toMatch(/4 decimal places/i);
    expect(invalid.lineErrors["row-x"]?.unit_price).toMatch(/4 decimal places/i);
    expect(invalid.lineErrors["row-x"]?.line_total).toMatch(/negative/i);
  });

  it("builds exact PATCH payloads with nulls, sequential line_order, and un-truncated expected_updated_at", () => {
    const detail = makeDetail();
    const draft = buildDraftFromDetail(detail);
    draft.currency = "usd";
    draft.total_amount = "1300";
    draft.line_items = [draft.line_items[1]!];

    const payload = buildUpdatePayloadFromDraft(draft, detail.updated_at);
    expect(payload.currency).toBe("USD");
    expect(payload.tax_amount).toBeNull();
    expect(payload.discount_amount).toBe("0.00");
    expect(payload.total_amount).toBe("1300.00");
    expect(payload.expected_updated_at).toBe("2026-12-01T10:05:00.123456Z");
    expect(payload.line_items).toEqual([
      {
        line_order: 1,
        description: "Liftgate Handling",
        quantity: "1.0000",
        unit_price: "400.0000",
        tax_amount: null,
        line_total: "400.00",
      },
    ]);
  });

  it("computes pure fixed-point decimal feedback without floating-point coercion and indexes backend issues", () => {
    const draft = buildDraftFromDetail(
      makeDetail({
        subtotal_amount: "0.30",
        tax_amount: "0.00",
        discount_amount: "0.00",
        total_amount: "0.30",
        line_items: [
          {
            id: "l-a",
            line_order: 1,
            description: "Item A",
            quantity: "0.1000",
            unit_price: "1.0000",
            tax_amount: null,
            line_total: "0.10",
          },
          {
            id: "l-b",
            line_order: 2,
            description: "Item B",
            quantity: "0.2000",
            unit_price: "1.0000",
            tax_amount: null,
            line_total: "0.20",
          },
        ],
      }),
    );

    const feedback = computeInformationalMath(draft);
    expect(feedback.lineItemsSum).toBe("0.30");
    expect(feedback.expectedTotal).toBe("0.30");
    expect(feedback.hasTotalMismatch).toBe(false);
    expect(feedback.totalDeltaSigned).toBe("0.00");

    const indexed = groupBackendIssuesByField(makeDetail().validation_issues);
    expect(indexed.total_amount).toHaveLength(1);
    expect(indexed.total_amount?.[0]?.code).toBe("TOTAL_MISMATCH");
  });

  it("isolates extracted Public Demo details and sandbox corrections cleanly in sessionStorage", () => {
    const extraction: ExtractionResponse = {
      invoice_id: "demo-ext-77",
      is_demo: true,
      status: "needs_review",
      source_type: "demo_sample",
      demo_asset_key: "apex-missing-tax",
      validation_status: "failed",
      validation_issues: [
        {
          code: "TOTAL_MISMATCH",
          severity: "error",
          field: "total_amount",
          message: "Grand total mismatch",
          expected: "1300.00",
          actual: "1390.00",
          difference: "90.00",
        },
      ],
      duplicate_status: "none",
      duplicate_details: [],
      metadata: {
        provider: "demo",
        model: "demo-fixture-v1",
        prompt_version: "fixture-v1",
        original_filename: "apex_freight.pdf",
        mime_type: "application/pdf",
        file_size_bytes: 1200,
        file_sha256: "c".repeat(64),
        page_count: 1,
        persisted_original_file: false,
      },
      extracted_data: {
        vendor_name: "Apex Freight Logistics Inc.",
        vendor_tax_id: null,
        vendor_email: null,
        vendor_address: "510 Dockside Ave",
        invoice_number: "INV-2026-884",
        invoice_date: "2026-11-28",
        due_date: null,
        currency: "USD",
        po_number: null,
        payment_terms: null,
        subtotal_amount: "1300.00",
        tax_amount: null,
        discount_amount: null,
        total_amount: "1390.00",
        ai_confidence: "0.940",
        line_items: [],
      },
    };

    recordDemoSandboxExtraction(extraction);
    const loadedDetail = getDemoSandboxExtractedDetail("demo-ext-77");
    expect(loadedDetail?.demo_asset_key).toBe("apex-missing-tax");
    expect(loadedDetail?.total_amount).toBe("1390.00");

    const validateResp: SandboxValidateResponse = {
      validation_status: "passed",
      validation_issues: [],
      computed: { line_items_sum: "1300.00", expected_total: "1300.00" },
    };
    const updated = recordDemoSandboxCorrection(
      loadedDetail!,
      { total_amount: "1300.00", review_notes: "Fixed in Demo" },
      validateResp,
    );

    expect(updated.validation_status).toBe("passed");
    expect(updated.audit_events[0]?.event_type).toBe("invoice.validated");
    expect(updated.audit_events[1]?.event_type).toBe("invoice.updated");
    expect(applyDemoSandboxToInvoiceDetail("demo-ext-77", null)?.total_amount).toBe(
      "1300.00",
    );

    const parsedRaw = JSON.parse(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY) ?? "{}");
    expect(parsedRaw.addedInvoices[0].total_amount).toBe("1300.00");
    expect(parsedRaw.addedInvoices[0].validation_status).toBe("passed");
  });
});
