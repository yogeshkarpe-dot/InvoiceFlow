import {
  act,
  cleanup,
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
import * as dashboardApi from "@/services/dashboardApi";
import * as invoicesApi from "@/services/invoicesApi";
import type {
  AuthTokenResponse,
  DashboardSummaryResponse,
  InvoiceDetailResponse,
  InvoiceListResponse,
} from "@/types/api";

vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
  default: "/mock-pdf.worker.mjs",
}));

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: () => ({
    destroy: vi.fn().mockResolvedValue(undefined),
    promise: Promise.resolve({
      numPages: 1,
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
  }),
}));

function makeAuthBundle(id = "user-s78-1"): AuthTokenResponse {
  return {
    access_token: "jwt-s78-test",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id,
      email: "approver@invoiceflow.test",
      full_name: "Maya Approver",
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
    id: "inv-wf-1",
    is_demo: false,
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "upload",
    original_filename: "northstar.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 120000,
    file_sha256: "e".repeat(64),
    demo_asset_key: null,
    vendor: {
      id: "v-1",
      name: "Northstar Cloud LLC",
      tax_id: "94-1122334",
      email: "ap@northstar.example",
      address: "100 Cloud Way",
    },
    vendor_name_extracted: "Northstar Cloud LLC",
    vendor_tax_id_extracted: "94-1122334",
    vendor_email_extracted: "ap@northstar.example",
    vendor_address_extracted: "100 Cloud Way",
    invoice_number: "INV-2026-500",
    invoice_date: "2026-11-28",
    due_date: "2026-12-28",
    currency: "USD",
    po_number: "PO-500",
    payment_terms: "Net 30",
    subtotal_amount: "1000.00",
    tax_amount: "100.00",
    discount_amount: "0.00",
    total_amount: "1100.00",
    ai_confidence: "0.975",
    ai_model: "gemini-2.5-flash",
    ai_prompt_version: "v1",
    raw_extraction_json: { vendor_name: "Northstar Cloud LLC" },
    extraction_error: null,
    validation_status: "passed",
    validation_issues: [],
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
        description: "Managed Database Cluster",
        quantity: "1.0000",
        unit_price: "1000.0000",
        tax_amount: "100.00",
        line_total: "1000.00",
      },
    ],
    audit_events: [
      {
        id: "ev-1",
        invoice_id: "inv-wf-1",
        event_type: "invoice.extracted",
        actor_type: "system",
        actor_label: "gemini-2.5-flash",
        summary: "Extracted invoice cleanly.",
        metadata_json: {},
        created_at: "2026-11-29T08:00:00Z",
      },
    ],
    created_at: "2026-11-29T08:00:00Z",
    updated_at: "2026-11-29T08:00:00Z",
    ...overrides,
  };
}

function makeDashboardSummary(mode: "user" | "demo"): DashboardSummaryResponse {
  return {
    mode,
    active_currency: "USD",
    available_currencies: ["USD"],
    date_from: null,
    date_to: null,
    kpis: {
      total_invoices: 1,
      needs_review_count: 1,
      needs_review_amount: "1100.00",
      approved_count: 0,
      approved_spend_amount: "0.00",
      rejected_count: 0,
      failed_count: 0,
      flagged_issues_count: 0,
      avg_ai_confidence: "0.975",
    },
    monthly_spend: [],
    status_breakdown: [{ status: "needs_review", count: 1 }],
    top_vendors: [],
    attention_invoices: [
      {
        id: "demo-seed-1",
        invoice_number: "DEMO-101",
        vendor_name: "Demo Freight Co",
        total_amount: "1100.00",
        currency: "USD",
        status: "needs_review",
        validation_status: "passed",
        duplicate_status: "none",
        invoice_date: "2026-11-28",
      },
    ],
  };
}

function makeListResponse(id = "inv-wf-1"): InvoiceListResponse {
  return {
    items: [
      {
        id,
        status: "needs_review",
        status_label: "Pending Review",
        source_type: "demo_seed",
        vendor_name: "Demo Freight Co",
        invoice_number: "DEMO-101",
        invoice_date: "2026-11-28",
        due_date: "2026-12-28",
        currency: "USD",
        total_amount: "1100.00",
        ai_confidence: "0.975",
        validation_status: "passed",
        duplicate_status: "none",
        created_at: "2026-11-29T08:00:00Z",
      },
    ],
    pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
  };
}

function RouteObserver() {
  const location = useLocation();
  return <div data-testid="route-location">{location.pathname}</div>;
}

function renderWorkbench(initialEntries: string[], authenticated = true) {
  if (authenticated) {
    document.cookie = "invoiceflow_csrf_token=csrf-wf; path=/";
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

describe("Step 7.8 — Validation Summary, Duplicate Resolution, Approval & Rejection Workflows", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    sessionFileCache.clear();
    workspaceCache.clearAll();
    sessionStorage.clear();
    localStorage.clear();
    document.cookie =
      "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("1, 2, 3, 4, 5: renders validation counts, blocks on error, navigates to field, updates on PATCH without auto-clearing locally, and allows warning-only", async () => {
    const scrollSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollSpy;

    const broken = makeInvoiceDetail({
      validation_status: "failed",
      total_amount: "1150.00",
      validation_issues: [
        {
          code: "TOTAL_MISMATCH",
          severity: "error",
          field: "total_amount",
          message: "Grand total differs from subtotal + tax - discount.",
          expected: "1100.00",
          actual: "1150.00",
          difference: "50.00",
        },
        {
          code: "DUE_BEFORE_INVOICE_DATE",
          severity: "warning",
          field: "due_date",
          message: "Due date precedes invoice date.",
          expected: ">= 2026-11-28",
          actual: "2026-11-10",
          difference: null,
        },
      ],
    });
    const warningOnly = makeInvoiceDetail({
      total_amount: "1100.00",
      due_date: "2026-11-10",
      validation_status: "warning",
      validation_issues: [
        {
          code: "DUE_BEFORE_INVOICE_DATE",
          severity: "warning",
          field: "due_date",
          message: "Due date precedes invoice date.",
          expected: ">= 2026-11-28",
          actual: "2026-11-10",
          difference: null,
        },
      ],
      updated_at: "2026-11-29T08:10:00Z",
    });

    vi.spyOn(invoicesApi, "getInvoiceDetail").mockResolvedValueOnce(broken);
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValueOnce(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Disabled"),
    );
    const patchSpy = vi
      .spyOn(invoicesApi, "updateInvoice")
      .mockResolvedValueOnce(warningOnly);

    renderWorkbench(["/invoices/inv-wf-1"]);

    expect(
      await screen.findByText(/Needs corrections: 1/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Warnings: 1/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Invoice total does not match/).length).toBeGreaterThan(0);
    expect(screen.queryByText("TOTAL_MISMATCH")).not.toBeInTheDocument();

    // Blocking errors disable Approve Invoice immediately
    const approveBtn = screen.getByRole("button", { name: "Approve Invoice" });
    expect(approveBtn).toBeDisabled();

    // Editing locally keeps server error visible (backend remains authoritative)
    const totalInput = screen.getByLabelText(/^Grand Total/) as HTMLInputElement;
    fireEvent.change(totalInput, { target: { value: "1100.00" } });
    expect(screen.getAllByText(/Invoice total does not match/).length).toBeGreaterThan(0);
    expect(screen.queryByText("TOTAL_MISMATCH")).not.toBeInTheDocument();
    expect(approveBtn).toBeDisabled();

    // Switching to Audit Trail then clicking "Go to field" jumps back to Extracted Fields and focuses the remounted input
    fireEvent.click(screen.getByRole("tab", { name: /Audit Trail/i }));
    const jumpBtns = screen.getAllByRole("button", { name: /Go to field/i });
    fireEvent.click(jumpBtns[0]!);
    await waitFor(() =>
      expect(screen.getByLabelText(/^Grand Total/)).toHaveFocus(),
    );

    // Saving corrections consumes backend validation: TOTAL_MISMATCH removed, DUE_BEFORE_INVOICE_DATE warning retained, approval unlocks
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(patchSpy).toHaveBeenCalledTimes(1));

    await waitFor(() =>
      expect(screen.queryByText("TOTAL_MISMATCH")).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText(/The due date is before the invoice date/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Needs corrections: 0/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Approve Invoice" }),
    ).toBeEnabled();
  });

  it("6 & 7: renders duplicate candidates without fake scores, fetches authorized side-by-side comparison, and enforces M-02 override policy", async () => {
    const dupInvoice = makeInvoiceDetail({
      id: "inv-dup-child",
      invoice_number: "INV-2026-410O",
      duplicate_status: "potential_duplicate",
      duplicate_of_invoice_id: "inv-dup-parent",
      duplicate_details: [
        {
          matched_invoice_id: "inv-dup-parent",
          matched_invoice_number: "INV-2026-410",
          matched_vendor_name: "Northstar Cloud LLC",
          signal_type: "near_duplicate",
          severity: "medium",
          reason: "Same vendor, identical total (1100.00), and invoice date within ±3 days.",
        },
      ],
    });
    const candidateDetail = makeInvoiceDetail({
      id: "inv-dup-parent",
      status: "approved",
      status_label: "Approved",
      invoice_number: "INV-2026-410",
      invoice_date: "2026-11-27",
      total_amount: "1100.00",
    });

    vi.spyOn(invoicesApi, "getInvoiceDetail").mockImplementation(
      async (_mode, id) =>
        id === "inv-dup-parent" ? candidateDetail : dupInvoice,
    );
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValue(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Disabled"),
    );
    const approveSpy = vi
      .spyOn(invoicesApi, "approveInvoice")
      .mockResolvedValueOnce({
        ...dupInvoice,
        status: "approved",
        status_label: "Approved",
        review_notes: "Separate contract milestone verified",
        reviewed_by: "approver@invoiceflow.test",
        reviewed_at: "2026-12-06T12:00:00Z",
      });

    renderWorkbench(["/invoices/inv-dup-child"]);

    await screen.findByTestId("duplicate-detection-alert");
    expect(screen.getByText(/Possible duplicate/i)).toBeInTheDocument();
    expect(screen.getByText(/Not Confirmed Automatically/i)).toBeInTheDocument();

    // Side-by-side candidate comparison fetches authorized candidate cleanly
    fireEvent.click(screen.getByRole("button", { name: /Compare Side-by-Side/i }));
    const compPanel = await screen.findByTestId("duplicate-comparison-panel-0");
    expect(within(compPanel).getByText("INV-2026-410")).toBeInTheDocument();
    expect(within(compPanel).getByText("2026-11-27")).toBeInTheDocument();

    // Clicking Approve routes to M-02 Duplicate Override Modal (never 1-click approves)
    fireEvent.click(
      screen.getAllByRole("button", { name: "Approve with Override..." })[0]!,
    );
    const modal = await screen.findByTestId("duplicate-override-dialog");
    const submitOverrideBtn = within(modal).getByRole("button", {
      name: "Approve with Override",
    });
    expect(submitOverrideBtn).toBeDisabled();

    // Checkbox alone still blocked; short < 5 char reason still blocked
    fireEvent.click(within(modal).getByRole("checkbox"));
    fireEvent.change(within(modal).getByLabelText(/Override Reason/), {
      target: { value: " ok " },
    });
    expect(submitOverrideBtn).toBeDisabled();

    fireEvent.change(within(modal).getByLabelText(/Override Reason/), {
      target: { value: "Separate contract milestone verified" },
    });
    expect(submitOverrideBtn).toBeEnabled();

    fireEvent.click(submitOverrideBtn);
    await waitFor(() =>
      expect(approveSpy).toHaveBeenCalledWith(
        "inv-dup-child",
        expect.objectContaining({
          confirm_duplicate_override: true,
          duplicate_override_reason: "Separate contract milestone verified",
          expected_updated_at: "2026-11-29T08:00:00Z",
        }),
        expect.any(Object),
      ),
    );
    await screen.findByTestId("approved-terminal-banner");
  });

  it("8, 9, 10, 11, 17: supports approval cancel, double-click deduplication, error canonical refresh, and invalidates dashboard & list caches", async () => {
    const clean = makeInvoiceDetail();
    const approved = makeInvoiceDetail({
      status: "approved",
      status_label: "Approved",
      reviewed_by: "approver@invoiceflow.test",
      reviewed_at: "2026-12-06T12:15:00Z",
      review_notes: "Matched signed PO",
      updated_at: "2026-12-06T12:15:00Z",
    });

    // Seed sibling user caches before approval so invalidation is directly verifiable
    workspaceCache.set("user:user-s78-1:dashboard:USD:any:any", { fake: true });
    workspaceCache.set("user:user-s78-1:invoices:q=", { fake: true });

    vi.spyOn(invoicesApi, "getInvoiceDetail")
      .mockResolvedValueOnce(clean)
      .mockResolvedValueOnce({
        ...clean,
        validation_status: "failed",
        validation_issues: [
          {
            code: "TOTAL_MISMATCH",
            severity: "error",
            field: "total_amount",
            message: "Server detected updated mismatch",
            expected: "1100.00",
            actual: "999.00",
            difference: "101.00",
          },
        ],
        updated_at: "2026-12-06T12:05:00Z",
      });
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValue(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Disabled"),
    );

    let resolveApprove!: (val: InvoiceDetailResponse) => void;
    const slowApprovePromise = new Promise<InvoiceDetailResponse>((res) => {
      resolveApprove = res;
    });
    const approveSpy = vi
      .spyOn(invoicesApi, "approveInvoice")
      // First attempt rejects with 409 gate failure -> canonical refresh updates workbench!
      .mockRejectedValueOnce(
        new ApiClientError(
          409,
          "VALIDATION_GATE_FAILED",
          "Cannot approve invoice while deterministic validation has errors.",
        ),
      )
      // Second attempt holds pending so double-click prevention can be verified
      .mockReturnValueOnce(slowApprovePromise);

    renderWorkbench(["/invoices/inv-wf-1"]);
    await screen.findByRole("button", { name: "Approve Invoice" });

    // Cancel path does not hit API
    fireEvent.click(screen.getByRole("button", { name: "Approve Invoice" }));
    const dialog1 = await screen.findByTestId("approve-confirmation-dialog");
    expect(within(dialog1).getByText(/does not send a payment/i)).toBeInTheDocument();
    fireEvent.click(within(dialog1).getByRole("button", { name: "Cancel" }));
    expect(approveSpy).not.toHaveBeenCalled();

    // Failed 409 approval triggers error banner + canonical refresh
    fireEvent.click(screen.getByRole("button", { name: "Approve Invoice" }));
    const dialog2 = await screen.findByTestId("approve-confirmation-dialog");
    fireEvent.click(within(dialog2).getByRole("button", { name: "Confirm Approval" }));
    await waitFor(() => expect(approveSpy).toHaveBeenCalledTimes(1));
    await within(dialog2).findByText(/Correct the invoice amount errors before approving/i);
    expect((await screen.findAllByText(/Invoice total does not match/)).length).toBeGreaterThan(0);

    // Close dialog cleanly, reload a passing snapshot via Refresh button isn't even needed if we test clean double-click next:
    fireEvent.click(within(dialog2).getByRole("button", { name: "Cancel" }));
    expect(approveSpy).toHaveBeenCalledTimes(1);

    // Re-open on a clean state using Re-validate -> second attempt submits once despite double click
    vi.spyOn(invoicesApi, "revalidateInvoice").mockResolvedValueOnce(clean);
    fireEvent.click(screen.getByRole("button", { name: "Re-validate" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Approve Invoice" })).toBeEnabled(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Approve Invoice" }));
    const dialog3 = await screen.findByTestId("approve-confirmation-dialog");
    const confirmBtn = within(dialog3).getByRole("button", {
      name: "Confirm Approval",
    });
    fireEvent.click(confirmBtn);
    fireEvent.click(confirmBtn);
    expect(approveSpy).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveApprove(approved);
      await slowApprovePromise;
    });

    await screen.findByTestId("approved-terminal-banner");
    expect(workspaceCache.has("user:user-s78-1:dashboard:USD:any:any")).toBe(false);
    expect(workspaceCache.has("user:user-s78-1:invoices:q=")).toBe(false);
  });

  it("12, 13, 14, 15, 16: validates rejection reasons, preserves input on failure, updates state on success, enforces locked/processing states, and handles STALE_UPDATE", async () => {
    const failedEditable = makeInvoiceDetail({
      status: "failed",
      status_label: "Failed",
      extraction_error: "Gemini JSON partial failure",
      validation_status: "failed",
      validation_issues: [
        {
          code: "MISSING_REQUIRED_FIELD",
          severity: "error",
          field: "invoice_number",
          message: "Invoice number missing.",
          expected: null,
          actual: null,
          difference: null,
        },
      ],
    });
    const staleRefreshed = makeInvoiceDetail({
      status: "rejected",
      status_label: "Rejected",
      rejection_reason: "Already rejected by concurrent session",
      reviewed_by: "approver@invoiceflow.test",
      reviewed_at: "2026-12-06T12:30:00Z",
      updated_at: "2026-12-06T12:30:00Z",
    });

    vi.spyOn(invoicesApi, "getInvoiceDetail")
      .mockResolvedValueOnce(failedEditable)
      .mockResolvedValueOnce(staleRefreshed);
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockRejectedValue(
      new ApiClientError(501, "DOCUMENT_PERSISTENCE_DISABLED", "Disabled"),
    );

    const rejectSpy = vi
      .spyOn(invoicesApi, "rejectInvoice")
      .mockRejectedValueOnce(new Error("Temporary network timeout"))
      .mockRejectedValueOnce(
        new ApiClientError(409, "STALE_UPDATE", "Record updated elsewhere."),
      );

    renderWorkbench(["/invoices/inv-wf-1"]);
    await screen.findByText(/Extraction Failed — Recovery or Rejection Allowed/i);

    // Failed invoice CANNOT approve directly, CAN reject
    expect(screen.getByRole("button", { name: "Approve Invoice" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Reject..." }));

    const rejModal = await screen.findByTestId("reject-invoice-dialog");
    const confirmRejBtn = within(rejModal).getByRole("button", {
      name: "Confirm Rejection",
    });
    const textarea = within(rejModal).getByLabelText(/Rejection Reason/);

    // Short < 5 char reason rejected cleanly
    fireEvent.change(textarea, { target: { value: "bad " } });
    fireEvent.blur(textarea);
    expect(confirmRejBtn).toBeDisabled();
    expect(within(rejModal).getByText(/at least 5 non-space/i)).toBeInTheDocument();

    // Valid reason -> failed request preserves typed textarea text
    fireEvent.change(textarea, {
      target: { value: "Corrupt scan cannot be reconciled" },
    });
    expect(confirmRejBtn).toBeEnabled();
    fireEvent.click(confirmRejBtn);
    await waitFor(() => expect(rejectSpy).toHaveBeenCalledTimes(1));
    await within(rejModal).findByText("Unable to reject invoice.");
    expect(screen.queryByText("Temporary network timeout")).not.toBeInTheDocument();
    expect((textarea as HTMLTextAreaElement).value).toBe(
      "Corrupt scan cannot be reconciled",
    );

    // Concurrent STALE_UPDATE reloads canonical rejected state cleanly
    fireEvent.click(confirmRejBtn);
    await waitFor(() => expect(rejectSpy).toHaveBeenCalledTimes(2));
    fireEvent.click(within(rejModal).getByRole("button", { name: "Cancel" }));

    await screen.findByTestId("rejected-terminal-banner");
    expect(
      screen.getByText(/Already rejected by concurrent session/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve Invoice" }),
    ).not.toBeInTheDocument();
  });

  it("18 & 19: isolates unauthorized 404 private invoices and keeps Demo mode approve/reject mutations strictly in sessionStorage without calling private APIs", async () => {
    // 18. Private 404 isolation
    vi.spyOn(invoicesApi, "getInvoiceDetail").mockRejectedValueOnce(
      new ApiClientError(404, "NOT_FOUND", "Invoice not found"),
    );
    const { unmount } = renderWorkbench(["/invoices/inv-someone-else"], true);
    await screen.findByText("Invoice Not Found");
    unmount();

    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();

    // 19. Demo mode approve + reject sync Detail, List, and Dashboard KPIs without calling /invoices/*/approve or /reject
    const demoDetail = makeInvoiceDetail({
      id: "demo-seed-1",
      is_demo: true,
      source_type: "demo_seed",
      invoice_number: "DEMO-101",
      vendor_name_extracted: "Demo Freight Co",
      vendor: {
        id: "v-demo-1",
        name: "Demo Freight Co",
        tax_id: null,
        email: null,
        address: null,
      },
    });
    vi.spyOn(invoicesApi, "getInvoiceDetail").mockResolvedValue(demoDetail);
    vi.spyOn(invoicesApi, "getInvoiceDocumentBlob").mockResolvedValue({
      blob: new Blob(["%PDF-1.4 demo"], { type: "application/pdf" }),
      filename: "demo.pdf",
      contentType: "application/pdf",
    });
    vi.spyOn(invoicesApi, "getDemoAssetBlob").mockRejectedValue(
      new ApiClientError(404, "NOT_FOUND", "Demo invoices asset omitted"),
    );
    const privateApproveSpy = vi.spyOn(invoicesApi, "approveInvoice");
    const privateRejectSpy = vi.spyOn(invoicesApi, "rejectInvoice");

    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValue(
      makeDashboardSummary("demo"),
    );
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue(
      makeListResponse("demo-seed-1"),
    );

    const demoRender = renderWorkbench(["/invoices/demo-seed-1"], false);
    await screen.findByRole("button", { name: "Approve Invoice" });

    fireEvent.click(screen.getByRole("button", { name: "Approve Invoice" }));
    const demoApproveDialog = await screen.findByTestId("approve-confirmation-dialog");
    expect(
      within(demoApproveDialog).getByText(/your account data is unchanged/i),
    ).toBeInTheDocument();
    fireEvent.change(within(demoApproveDialog).getByLabelText(/Approval Notes/i), {
      target: { value: "Approved in visitor sandbox" },
    });
    fireEvent.click(
      within(demoApproveDialog).getByRole("button", { name: "Confirm Approval" }),
    );

    await screen.findByTestId("approved-terminal-banner");
    expect(privateApproveSpy).not.toHaveBeenCalled();
    expect(privateRejectSpy).not.toHaveBeenCalled();

    const stored = sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY);
    expect(stored).toContain('"status":"approved"');
    demoRender.unmount();

    // Navigating to Dashboard "/" reflects approved spend ($1,100.00) from DemoSandbox overlay cleanly
    renderWorkbench(["/"], false);
    const demoMatches = await screen.findAllByText("Demo Freight Co");
    expect(demoMatches.length).toBeGreaterThan(0);
    expect(screen.getAllByText("$1,100.00").length).toBeGreaterThan(0);
  });
});
