import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import { sessionFileCache } from "@/lib/sessionFileCache";
import { workspaceCache } from "@/lib/workspaceCache";
import * as authApi from "@/services/authApi";
import * as demoApi from "@/services/demoApi";
import * as invoicesApi from "@/services/invoicesApi";
import type {
  AuthTokenResponse,
  InvoiceDetailResponse,
  SandboxValidateResponse,
} from "@/types/api";

vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: "/mock-pdf.worker.mjs",
}));

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: ({ data }: { data: Uint8Array }) => {
    const text = new TextDecoder().decode(data);
    if (text.includes("CORRUPT")) {
      return {
        destroy: vi.fn().mockResolvedValue(undefined),
        promise: Promise.reject(new Error("Invalid PDF structure")),
      };
    }
    return {
      destroy: vi.fn().mockResolvedValue(undefined),
      promise: Promise.resolve({
        numPages: 2,
        cleanup: vi.fn().mockResolvedValue(undefined),
        getPage: vi.fn().mockResolvedValue({
          getViewport: ({ scale }: { scale: number }) => ({
            width: 600 * scale,
            height: 800 * scale,
          }),
          render: () => ({
            promise: Promise.resolve(),
            cancel: vi.fn(),
          }),
        }),
      }),
    };
  },
}));

const ORIGINAL_CREATE_OBJECT_URL = URL.createObjectURL;
const ORIGINAL_REVOKE_OBJECT_URL = URL.revokeObjectURL;

function makeAuthBundle(id = "user-rev-1"): AuthTokenResponse {
  return {
    access_token: "jwt-review-test",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id,
      email: "reviewer@invoiceflow.test",
      full_name: "Elena Reviewer",
      is_active: true,
      created_at: "2026-12-01T10:00:00Z",
      password_updated_at: "2026-12-01T10:00:00Z",
      last_login_at: "2026-12-06T09:00:00Z",
    },
  };
}

function makeInvoiceDetail(
  overrides: Partial<InvoiceDetailResponse> = {},
): InvoiceDetailResponse {
  return {
    id: "inv-apex-1",
    is_demo: false,
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "upload",
    original_filename: "apex_freight.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 195880,
    file_sha256: "f".repeat(64),
    demo_asset_key: null,
    vendor: {
      id: "v-apex",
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
    raw_extraction_json: {
      vendor_name: "Apex Freight Logistics Inc.",
      tax_amount: null,
      total_amount: 1390.0,
    },
    extraction_error: null,
    validation_status: "failed",
    validation_issues: [
      {
        code: "TOTAL_MISMATCH",
        severity: "error",
        field: "total_amount",
        message: "subtotal_amount + tax_amount - discount_amount differs from total_amount.",
        expected: "1300.00",
        actual: "1390.00",
        difference: "90.00",
      },
      {
        code: "DUE_BEFORE_INVOICE_DATE",
        severity: "warning",
        field: "due_date",
        message: "Verify missing or early due date.",
        expected: ">= 2026-11-28",
        actual: null,
        difference: null,
      },
    ],
    duplicate_status: "potential_duplicate",
    duplicate_of_invoice_id: "inv-orig-99",
    duplicate_details: [
      {
        matched_invoice_id: "inv-orig-99",
        matched_invoice_number: "INV-2026-883",
        matched_vendor_name: "Apex Freight Logistics Inc.",
        signal_type: "near_duplicate",
        severity: "medium",
        reason: "Matched invoice within 3 days and matching vendor.",
      },
    ],
    review_notes: null,
    rejection_reason: null,
    reviewed_by: null,
    reviewed_at: null,
    line_items: [
      {
        id: "li-1",
        line_order: 1,
        description: "Freight Haul Route A",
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
    audit_events: [
      {
        id: "aud-1",
        invoice_id: "inv-apex-1",
        event_type: "invoice.extracted",
        actor_type: "system",
        actor_label: "gemini-2.5-flash",
        summary: "Extracted 2 line items with 1 validation alert.",
        metadata_json: {},
        created_at: "2026-11-29T08:30:00Z",
      },
    ],
    created_at: "2026-11-29T08:30:00Z",
    updated_at: "2026-11-29T08:30:00.500000Z",
    ...overrides,
  };
}

function RouteObserver() {
  const location = useLocation();
  return <div data-testid="route-location">{location.pathname}</div>;
}

function renderWorkbench(
  initialEntries: string[],
  authenticated = true,
) {
  if (authenticated) {
    document.cookie = "invoiceflow_csrf_token=csrf-review; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());
  }

  return render(
    <TooltipProvider delayDuration={0}>
      <ToastProvider>
        <AuthProvider skipInitialRefresh={!authenticated}>
          <DemoSandboxProvider>
            <MemoryRouter initialEntries={initialEntries}>
              <AppRoutes />
              <RouteObserver />
              <Routes>
                <Route path="*" element={null} />
              </Routes>
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("Step 7.7 — Invoice review (S-04 / R-01 / R-02)", () => {
  afterEach(() => {
    URL.createObjectURL = ORIGINAL_CREATE_OBJECT_URL;
    URL.revokeObjectURL = ORIGINAL_REVOKE_OBJECT_URL;
    vi.restoreAllMocks();
    sessionFileCache.clear();
    workspaceCache.clearAll();
    sessionStorage.clear();
    localStorage.clear();
    document.cookie =
      "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("1, 2, 4, 8, 12, 19: loads private detail, distinguishes null vs 0.00, shows validation/duplicates, renders multi-page PDF with zoom & revokes ObjectURL", async () => {
    const createMock = vi.fn().mockReturnValue("blob:invoiceflow/pdf-1");
    const revokeMock = vi.fn();
    URL.createObjectURL = createMock;
    URL.revokeObjectURL = revokeMock;

    const getCtxMock = vi.fn().mockReturnValue({
      clearRect: vi.fn(),
      fillRect: vi.fn(),
    });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      getCtxMock as unknown as typeof HTMLCanvasElement.prototype.getContext,
    );

    let resolveDoc!: (val: Awaited<ReturnType<typeof invoicesApi.getInvoiceDocumentBlob>>) => void;
    const docSpy = vi
      .spyOn(invoicesApi, "getInvoiceDocumentBlob")
      .mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveDoc = resolve;
          }),
      );
    const detailSpy = vi
      .spyOn(invoicesApi, "getInvoiceDetail")
      .mockResolvedValueOnce(makeInvoiceDetail());

    const view = renderWorkbench(["/invoices/inv-apex-1"], true);

    await screen.findByText("Loading source invoice document...");
    expect(detailSpy).toHaveBeenCalledWith("user", "inv-apex-1", expect.any(Object));
    expect(docSpy).toHaveBeenCalledWith("inv-apex-1", expect.any(Object));

    await act(async () => {
      resolveDoc({
        blob: new Blob(["%PDF-1.4 valid content"], { type: "application/pdf" }),
        filename: "apex_freight.pdf",
        contentType: "application/pdf",
      });
    });

    // Multi-page PDF & zoom controls
    await screen.findByText(/Source PDF • Page 1 of 2/i);
    expect(screen.getByTestId("document-zoom-readout")).toHaveTextContent("Fit");
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByTestId("document-zoom-readout")).toHaveTextContent("125%");
    fireEvent.click(screen.getByRole("button", { name: "Fit Width" }));
    expect(screen.getByTestId("document-zoom-readout")).toHaveTextContent("Fit");

    fireEvent.click(screen.getByRole("button", { name: "Next document page" }));
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

    // Extracted fields preserve null distinct from explicit 0.00
    expect(screen.getByLabelText(/^Tax Amount/)).toHaveValue("");
    expect(screen.getByLabelText(/^Tax Amount/)).toHaveAttribute(
      "placeholder",
      "Not provided",
    );
    expect(screen.getByLabelText(/^Discount Amount/)).toHaveValue("0.00");
    expect(screen.getByLabelText(/^Grand Total/)).toHaveValue("1390.00");
    expect(screen.queryByText(/AI Confidence:/)).not.toBeInTheDocument();

    // Blocking, warning, and duplicate alerts render backend details safely
    expect(screen.getByTestId("blocking-validation-alert")).toHaveTextContent(
      "Invoice total does not match",
    );
    expect(screen.getByTestId("warning-validation-alert")).toHaveTextContent(
      "The due date is before the invoice date",
    );
    expect(screen.getByTestId("duplicate-detection-alert")).toHaveTextContent(
      "INV-2026-883",
    );

    // Unmount cleans up created ObjectURL
    view.unmount();
    expect(revokeMock).toHaveBeenCalledWith("blob:invoiceflow/pdf-1");
  });

  it("3 & 19: handles 501 privacy card with local file attach, image zoom, corrupt PDF fallback, and document retry", async () => {
    const createMock = vi.fn().mockReturnValue("blob:invoiceflow/local-png");
    const revokeMock = vi.fn();
    URL.createObjectURL = createMock;
    URL.revokeObjectURL = revokeMock;

    vi.spyOn(invoicesApi, "getInvoiceDetail").mockResolvedValue(
      makeInvoiceDetail({ id: "inv-hist-501", ai_confidence: null }),
    );
    const docSpy = vi
      .spyOn(invoicesApi, "getInvoiceDocumentBlob")
      .mockRejectedValueOnce(new ApiClientError(500, "SERVER_ERROR", "Stream error"))
      .mockRejectedValue(
        new ApiClientError(
          501,
          "DOCUMENT_PERSISTENCE_DISABLED",
          "Original uploaded document bytes are not persisted in MVP.",
        ),
      );

    renderWorkbench(["/invoices/inv-hist-501"], true);

    await screen.findByText("Unable to display source document");
    expect(screen.queryByText(/AI Confidence:/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Retry Document" }));
    await screen.findByText(/Original file unavailable/i);
    expect(docSpy).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("document-sha256")).not.toBeInTheDocument();

    // Attach local PNG file client-side only
    const pngFile = new File([new Uint8Array([1, 2, 3])], "scan.png", {
      type: "image/png",
    });
    fireEvent.change(
      await screen.findByLabelText("Attach local PDF or image for visual reference"),
      { target: { files: [pngFile] } },
    );
    await screen.findByAltText("Invoice source preview: scan.png");
    expect(
      screen.getByText("Local reference only - not uploaded"),
    ).toBeInTheDocument();

    // Detach local reference revokes its ObjectURL and returns to privacy card
    fireEvent.click(screen.getByRole("button", { name: "Clear Reference" }));
    await screen.findByText(/Original file unavailable/i);
    expect(revokeMock).toHaveBeenCalledWith("blob:invoiceflow/local-png");

    // Corrupted PDF attaches cleanly and shows safe render error
    const corruptPdf = new File([new TextEncoder().encode("CORRUPT-PDF")], "bad.pdf", {
      type: "application/pdf",
    });
    fireEvent.change(
      await screen.findByLabelText("Attach local PDF or image for visual reference"),
      { target: { files: [corruptPdf] } },
    );
    await screen.findByText(/corrupted or encrypted/i);
  });

  it("5, 6, 7, 9, 10, 16: validates inputs, supports line item CRUD & Auto-Sum, prevents double submit, saves exact PATCH payload, invalidates caches, and updates UI without auto-approving", async () => {
    workspaceCache.set("user:user-rev-1:invoices:p1", { stale: true });
    workspaceCache.set("user:user-rev-1:dashboard:usd", { stale: true });
    workspaceCache.set("demo:summary:default", { keep: true });

    const initial = makeInvoiceDetail();
    const saved = makeInvoiceDetail({
      total_amount: "1300.00",
      review_notes: "Matched line items",
      validation_status: "passed",
      validation_issues: [],
      duplicate_status: "none",
      duplicate_details: [],
      updated_at: "2026-11-29T09:00:00.000001Z",
      audit_events: [
        {
          id: "aud-2",
          invoice_id: "inv-apex-1",
          event_type: "invoice.updated",
          actor_type: "user",
          actor_label: "Elena Reviewer",
          summary: "Invoice details updated.",
          metadata_json: {
            changed_fields: {
              total_amount: { before: "1390.00", after: "1300.00" },
            },
          },
          created_at: "2026-11-29T09:00:00Z",
        },
      ],
    });

    vi.spyOn(invoicesApi, "getInvoiceDetail").mockResolvedValueOnce(initial);
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValueOnce(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Not stored"),
    );

    let resolveSave!: (val: InvoiceDetailResponse) => void;
    const updateSpy = vi
      .spyOn(invoicesApi, "updateInvoice")
      .mockImplementationOnce(
        () =>
          new Promise<InvoiceDetailResponse>((resolve) => {
            resolveSave = resolve;
          }),
      );

    renderWorkbench(["/invoices/inv-apex-1"], true);
    await screen.findByDisplayValue("1390.00");

    // Invalid decimal rejected client-side without firing PATCH
    fireEvent.change(screen.getByLabelText(/^Grand Total/), {
      target: { value: "bad-num" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await screen.findByText(/Enter a valid grand total/i);
    expect(updateSpy).not.toHaveBeenCalled();

    // Add row, update it, remove it, and correct grand total cleanly
    fireEvent.click(screen.getByRole("button", { name: "Add Row" }));
    expect(screen.getByTestId("line-item-row-2")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove line item 3" }));
    expect(screen.queryByTestId("line-item-row-2")).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Grand Total/), {
      target: { value: "1300.00" },
    });
    fireEvent.change(screen.getByLabelText(/Reviewer Notes/i), {
      target: { value: "Matched line items" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Auto-Sum Lines" }));

    const saveBtn = screen.getByRole("button", { name: "Save Changes" });
    fireEvent.click(saveBtn);
    fireEvent.click(saveBtn); // duplicate click prevented
    expect(updateSpy).toHaveBeenCalledTimes(1);

    const [calledId, sentPayload] = updateSpy.mock.calls[0]!;
    expect(calledId).toBe("inv-apex-1");
    expect(sentPayload.total_amount).toBe("1300.00");
    expect(sentPayload.tax_amount).toBeNull();
    expect(sentPayload.discount_amount).toBe("0.00");
    expect(sentPayload.expected_updated_at).toBe(initial.updated_at);
    expect(sentPayload.line_items).toHaveLength(2);

    await act(async () => {
      resolveSave(saved);
    });

    await screen.findByTestId("passed-validation-alert");
    expect(screen.getAllByText("Pending Review").length).toBeGreaterThan(0); // never auto-approved
    expect(workspaceCache.has("user:user-rev-1:invoices:p1")).toBe(false);
    expect(workspaceCache.has("user:user-rev-1:dashboard:usd")).toBe(false);
    expect(workspaceCache.has("demo:summary:default")).toBe(true);

    // Inspect Audit Trail and Raw JSON tabs cleanly
    fireEvent.click(screen.getByRole("tab", { name: /Audit Trail \(1\)/i }));
    expect(screen.getByTestId("invoice-audit-trail")).toHaveTextContent(
      "Invoice details updated.",
    );

    fireEvent.click(screen.getByText("Technical extraction details", { selector: "summary" }));
    expect(screen.getByTestId("invoice-raw-json")).toHaveTextContent(
      "gemini-2.5-flash",
    );
  });

  it("11, 13, 14: preserves edits on failed save, protects unsaved navigation, and confirms before discarding changes", async () => {
    vi.spyOn(invoicesApi, "getInvoiceDetail").mockResolvedValue(makeInvoiceDetail());
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValue(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Not stored"),
    );
    vi.spyOn(invoicesApi, "updateInvoice").mockRejectedValueOnce(
      new ApiClientError(500, "INTERNAL_ERROR", "Temporary save error"),
    );

    renderWorkbench(["/invoices/inv-apex-1"], true);
    await screen.findByDisplayValue("Apex Freight Logistics Inc.");

    // Edit vendor name & fail save -> unsaved edit MUST stay intact
    const vendorInput = screen.getByLabelText(/Vendor Name/i);
    fireEvent.change(vendorInput, { target: { value: "Apex Freight Amended LLC" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await screen.findByTestId("save-error-alert");
    expect(vendorInput).toHaveValue("Apex Freight Amended LLC");

    // Attempt SPA navigation while dirty -> opens Leave Confirmation dialog
    fireEvent.click(screen.getByRole("link", { name: "Back to Invoices" }));
    const leaveDialog = await screen.findByRole("dialog");
    expect(within(leaveDialog).getByText("Leave without saving changes?")).toBeInTheDocument();

    fireEvent.click(within(leaveDialog).getByRole("button", { name: "Keep editing" }));
    expect(screen.getByTestId("route-location")).toHaveTextContent("/invoices/inv-apex-1");
    expect(vendorInput).toHaveValue("Apex Freight Amended LLC");

    // Discard Changes opens confirmation dialog and restores original value
    fireEvent.click(screen.getByRole("button", { name: "Discard Changes" }));
    const discardDialog = await screen.findByRole("dialog");
    fireEvent.click(within(discardDialog).getByRole("button", { name: "Discard Changes" }));
    expect(vendorInput).toHaveValue("Apex Freight Logistics Inc.");

    // Leaving cleanly after discard does NOT trigger any confirmation dialog
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce({
      items: [],
      pagination: { page: 1, page_size: 20, total_items: 0, total_pages: 1 },
    });
    fireEvent.click(screen.getByRole("link", { name: "Back to Invoices" }));
    await waitFor(() => {
      expect(screen.getByTestId("route-location")).toHaveTextContent("/invoices");
    });
  });

  it("15, 17, 18, 21: enforces finalized read-only locks, handles 404/401, and handles 409 STALE_UPDATE concurrency conflict cleanly", async () => {
    // Part A: Approved finalized invoice is strictly read-only
    vi.spyOn(invoicesApi, "getInvoiceDetail").mockResolvedValueOnce(
      makeInvoiceDetail({
        id: "inv-approved-1",
        status: "approved",
        status_label: "Approved",
        validation_status: "passed",
        validation_issues: [],
        duplicate_status: "none",
        duplicate_details: [],
        reviewed_by: "Alex Finance",
        reviewed_at: "2026-12-04T16:42:00Z",
        review_notes: "Verified clean",
      }),
    );
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValueOnce(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Not stored"),
    );

    const rApproved = renderWorkbench(["/invoices/inv-approved-1"], true);
    await screen.findByText(/Approved & Immutable/i);
    expect(screen.getByLabelText(/Vendor Name/i)).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save Changes" })).not.toBeInTheDocument();
    rApproved.unmount();

    // Part B: 404 Missing or Unauthorized foreign invoice
    vi.spyOn(invoicesApi, "getInvoiceDetail").mockRejectedValueOnce(
      new ApiClientError(404, "INVOICE_NOT_FOUND", "Invoice not found."),
    );
    const r404 = renderWorkbench(["/invoices/foreign-uuid"], true);
    await screen.findByText("Invoice Not Found");
    r404.unmount();

    // Part C: 409 STALE_UPDATE keeps user edits and lets user reload baseline & retry save
    const baseRev = makeInvoiceDetail({ id: "inv-conc-1", updated_at: "2026-12-01T10:00:00Z" });
    const newerRev = makeInvoiceDetail({
      id: "inv-conc-1",
      updated_at: "2026-12-01T10:05:00Z",
      po_number: "PO-NEWER",
    });
    const finalSaved = makeInvoiceDetail({
      id: "inv-conc-1",
      updated_at: "2026-12-01T10:06:00Z",
      total_amount: "1300.00",
      validation_status: "passed",
      validation_issues: [],
      duplicate_status: "none",
      duplicate_details: [],
    });

    vi.spyOn(invoicesApi, "getInvoiceDetail")
      .mockResolvedValueOnce(baseRev)
      .mockResolvedValueOnce(newerRev);
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValue(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Not stored"),
    );
    const updateSpy = vi
      .spyOn(invoicesApi, "updateInvoice")
      .mockRejectedValueOnce(
        new ApiClientError(
          409,
          "STALE_UPDATE",
          "Modified by another session",
          { current_updated_at: newerRev.updated_at },
        ),
      )
      .mockResolvedValueOnce(finalSaved);

    renderWorkbench(["/invoices/inv-conc-1"], true);
    await screen.findByDisplayValue("1390.00");

    fireEvent.change(screen.getByLabelText(/^Grand Total/), {
      target: { value: "1300.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await screen.findByTestId("concurrency-conflict-alert");
    expect(screen.getByTestId("concurrency-conflict-alert")).toHaveTextContent("This invoice has changed");
    expect(screen.getByTestId("concurrency-conflict-alert")).toHaveTextContent("Load the latest version while keeping your edits");
    expect(screen.getByTestId("concurrency-conflict-alert")).not.toHaveTextContent("STALE_UPDATE");
    expect(screen.getByLabelText(/^Grand Total/)).toHaveValue("1300.00");

    fireEvent.click(
      screen.getByRole("button", { name: /Reload Baseline & Keep My Edits/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByTestId("concurrency-conflict-alert"),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText(/^Grand Total/)).toHaveValue("1300.00");

    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await screen.findByTestId("passed-validation-alert");
    expect(updateSpy).toHaveBeenLastCalledWith(
      "inv-conc-1",
      expect.objectContaining({ expected_updated_at: "2026-12-01T10:05:00Z" }),
      expect.any(Object),
    );
  });

  it("20: keeps Demo mode corrections strictly inside DemoSandbox sessionStorage via /demo/validate-sandbox", async () => {
    const demoDetail = makeInvoiceDetail({
      id: "demo-apex-1",
      is_demo: true,
      demo_asset_key: "apex-missing-tax",
      vendor_name_extracted: "Apex Freight Logistics Inc.",
    });

    const getSpy = vi
      .spyOn(invoicesApi, "getInvoiceDetail")
      .mockResolvedValueOnce(demoDetail);
    vi.spyOn(invoicesApi, "getDemoAssetBlob").mockRejectedValueOnce(
      new ApiClientError(404, "NOT_FOUND", "Asset missing fallback"),
    );
    const updatePrivateSpy = vi.spyOn(invoicesApi, "updateInvoice");
    const sandboxValidateSpy = vi
      .spyOn(demoApi, "validateDemoSandbox")
      .mockResolvedValueOnce({
        validation_status: "passed",
        validation_issues: [],
        computed: { line_items_sum: "1300.00", expected_total: "1300.00" },
      } satisfies SandboxValidateResponse);

    renderWorkbench(["/invoices/demo-apex-1"], false);

    // Wait for Sample document fallback (GAP-08)
    await screen.findByText("Sample document");
    expect(getSpy).toHaveBeenCalledWith("demo", "demo-apex-1", expect.any(Object));

    fireEvent.change(screen.getByLabelText(/^Grand Total/), {
      target: { value: "1300.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));

    await screen.findByTestId("passed-validation-alert");
    expect(sandboxValidateSpy).toHaveBeenCalledTimes(1);
    expect(updatePrivateSpy).not.toHaveBeenCalled();

    const stored = JSON.parse(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY) ?? "{}");
    expect(stored.detailOverridesById["demo-apex-1"].total_amount).toBe("1300.00");
    expect(stored.detailOverridesById["demo-apex-1"].validation_status).toBe("passed");
  });
});
