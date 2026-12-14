import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ExportCsvDialog } from "@/components/invoices/ExportCsvDialog";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import {
  encodeCsvRow,
  formatCsvFixedDecimal,
  renderDemoInvoicesCsv,
  sanitizeCsvCell,
  sanitizeCsvFilename,
} from "@/lib/demoCsvExport";
import { DEFAULT_INVOICE_FILTER_STATE } from "@/lib/invoiceListParams";
import { workspaceCache } from "@/lib/workspaceCache";
import * as authApi from "@/services/authApi";
import * as invoicesApi from "@/services/invoicesApi";
import type {
  AuthTokenResponse,
  BinaryDownloadResult,
  InvoiceDetailResponse,
  WorkspaceMode,
} from "@/types/api";

function makeDetail(overrides: Partial<InvoiceDetailResponse> = {}): InvoiceDetailResponse {
  return {
    id: "inv-csv-1",
    is_demo: true,
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "demo_seed",
    original_filename: "sample.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 1024,
    file_sha256: "abc",
    demo_asset_key: "northstar-oct-2026",
    vendor: {
      id: "vend-1",
      name: '=CMD|"calc"!A0, "Müller GmbH €"',
      tax_id: " +DE-10",
      email: "billing@muller.example",
      address: "Berlin",
    },
    vendor_name_extracted: '=CMD|"calc"!A0, "Müller GmbH €"',
    vendor_tax_id_extracted: " +DE-10",
    vendor_email_extracted: "billing@muller.example",
    vendor_address_extracted: "Berlin",
    invoice_number: "@SUM(1,2)",
    invoice_date: "2026-11-20",
    due_date: "2026-12-20",
    currency: "EUR",
    po_number: "-PO\nLine2",
    payment_terms: "Net 30",
    subtotal_amount: "250.50",
    tax_amount: "47.60",
    discount_amount: "-15.00",
    total_amount: "298.10",
    ai_confidence: "0.945",
    ai_model: "gemini-2.5-flash",
    ai_prompt_version: "v1",
    raw_extraction_json: null,
    extraction_error: null,
    validation_status: "passed",
    validation_issues: [],
    duplicate_status: "none",
    duplicate_of_invoice_id: null,
    duplicate_details: [],
    review_notes: null,
    rejection_reason: "\t=BAD()",
    reviewed_by: "Reviewer",
    reviewed_at: "2026-11-21T10:00:00Z",
    line_items: [
      {
        id: "li-1",
        line_order: 1,
        description: '=HYPERLINK("http://evil.example")',
        quantity: "2.1250",
        unit_price: "100.3333",
        tax_amount: "47.60",
        line_total: "213.21",
      },
    ],
    audit_events: [],
    created_at: "2026-11-20T09:00:00Z",
    updated_at: "2026-11-21T10:00:00Z",
    ...overrides,
  };
}

function makeAuthBundle(): AuthTokenResponse {
  return {
    access_token: "eyJ-csv-user-token",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id: "user-csv-1",
      email: "csv@example.com",
      full_name: "CSV User",
      is_active: true,
      created_at: "2026-12-01T00:00:00Z",
      password_updated_at: "2026-12-01T00:00:00Z",
      last_login_at: "2026-12-06T00:00:00Z",
    },
  };
}

function renderExportDialog(props: {
  mode: WorkspaceMode;
  matchingCount?: number;
  isCountLoading?: boolean;
  onExportSuccess?: (s: { filename: string; exportMode: string; invoiceCount: number }) => void;
}) {
  const onOpenChange = vi.fn();
  const onExportSuccess = props.onExportSuccess ?? vi.fn();
  render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh={props.mode === "demo"}>
          <DemoSandboxProvider>
            <MemoryRouter>
              <ExportCsvDialog
                open
                onOpenChange={onOpenChange}
                mode={props.mode}
                filters={{
                  ...DEFAULT_INVOICE_FILTER_STATE,
                  status: "needs_review",
                  currency: "EUR",
                  q: "Müller",
                }}
                matchingCount={props.matchingCount ?? 3}
                isCountLoading={props.isCountLoading ?? false}
                onExportSuccess={onExportSuccess}
              />
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
  return { onOpenChange, onExportSuccess };
}

describe("demoCsvExport utilities & M-04 ExportCsvDialog", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();
    document.cookie =
      "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("neutralizes CWE-1236 payloads, strips null bytes, preserves negative decimals, and RFC-4180 quotes", () => {
    expect(sanitizeCsvCell('=CMD("a")')).toBe('\'=CMD("a")');
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvCell("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(sanitizeCsvCell("\t=1")).toBe("'\t=1");
    expect(sanitizeCsvCell("  \n+1")).toBe("'  \n+1");
    expect(sanitizeCsvCell("Safe\x00Vendor")).toBe("SafeVendor");
    expect(sanitizeCsvCell(null)).toBe("");

    // Fixed decimal helper keeps minus signs and exact precision without float error or commas
    expect(formatCsvFixedDecimal("-15.00", 2)).toBe("-15.00");
    expect(formatCsvFixedDecimal("2.125", 4)).toBe("2.1250");
    expect(formatCsvFixedDecimal("0.9451", 3)).toBe("0.945");
    expect(formatCsvFixedDecimal(null, 2)).toBe("");

    expect(encodeCsvRow(["a,b", 'say "hi"', "plain"])).toBe('"a,b","say ""hi""",plain');

    expect(sanitizeCsvFilename("../../evil\\path/report.csv")).toBe("report.csv");
    expect(sanitizeCsvFilename("custom_ledger", "fallback.csv")).toBe("custom_ledger.csv");

    const summaryCsv = renderDemoInvoicesCsv([makeDetail()], "summary");
    expect(summaryCsv).toContain("invoice_id,status,vendor_name");
    expect(summaryCsv).toContain('"\'=CMD|""calc""!A0, ""Müller GmbH €"""');
    expect(summaryCsv).toContain(",-15.00,");
    expect(summaryCsv).toContain("'@SUM(1,2)");

    const lineCsv = renderDemoInvoicesCsv(
      [makeDetail(), makeDetail({ id: "inv-empty-li", line_items: [] })],
      "line_items",
    );
    expect(lineCsv).toContain("invoice_id,status,vendor_name,invoice_number");
    expect(lineCsv).toContain('\'=HYPERLINK(""http://evil.example"")');
    expect(lineCsv).toContain(",2.1250,100.3333,");
    expect(lineCsv).toContain("inv-empty-li,");
  });

  it("streams authenticated CSV with active filters, prevents concurrent clicks, and revokes Object URL", async () => {
    document.cookie = "invoiceflow_csrf_token=csv-csrf-1; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());
    const blobSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:csv-1");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    let resolveExport!: (val: BinaryDownloadResult) => void;
    const exportSpy = vi
      .spyOn(invoicesApi, "exportInvoicesCsv")
      .mockImplementationOnce(
        () =>
          new Promise<BinaryDownloadResult>((resolve) => {
            resolveExport = resolve;
          }),
      );

    const { onExportSuccess, onOpenChange } = renderExportDialog({
      mode: "user",
      matchingCount: 4,
    });

    await screen.findByText(/4 matching invoices/i);
    expect(screen.getByText(/They are not measured accuracy/)).toBeInTheDocument();
    expect(screen.getByText(/Status: Pending Review/i)).toBeInTheDocument();
    expect(screen.getByText(/Currency: EUR/i)).toBeInTheDocument();

    // Switch to Line Items Expanded mode
    fireEvent.click(screen.getByLabelText(/Line Items Expanded/i));

    const downloadBtn = screen.getByRole("button", { name: /Download CSV/i });
    fireEvent.click(downloadBtn);
    fireEvent.click(downloadBtn); // prevented while in flight

    expect(exportSpy).toHaveBeenCalledTimes(1);
    expect(exportSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        export_mode: "line_items",
        status: "needs_review",
        currency: "EUR",
        q: "Müller",
      }),
      expect.any(Object),
    );

    await act(async () => {
      resolveExport({
        blob: new Blob(["invoice_id\ninv-1\n"], { type: "text/csv" }),
        filename: "invoiceflow-export-20261206.csv",
        contentType: "text/csv",
      });
    });

    await waitFor(() => {
      expect(blobSpy).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeSpy).toHaveBeenCalledWith("blob:csv-1");
      expect(onExportSuccess).toHaveBeenCalledWith({
        filename: "invoiceflow-export-20261206.csv",
        exportMode: "line_items",
        invoiceCount: 4,
      });
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("shows actionable error on export failure and disables export when 0 matching invoices", async () => {
    document.cookie = "invoiceflow_csrf_token=csv-csrf-2; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeAuthBundle());
    vi.spyOn(invoicesApi, "exportInvoicesCsv").mockRejectedValueOnce(
      new ApiClientError(422, "EXPORT_LIMIT_EXCEEDED", "Export is limited to 5000 invoices."),
    );

    const { onOpenChange } = renderExportDialog({ mode: "user", matchingCount: 2 });
    fireEvent.click(screen.getByRole("button", { name: /Download CSV/i }));

    await screen.findByText(/Export is limited to 5000 invoices/i);
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("disables Download CSV when matchingCount is 0 and explains empty filter match", () => {
    renderExportDialog({ mode: "demo", matchingCount: 0 });
    expect(screen.getByText(/No matching invoices/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download CSV/i })).toBeDisabled();
  });

  it("generates sanitized client-side CSV in Demo mode mode without calling user /export.csv", async () => {
    const exportSpy = vi.spyOn(invoicesApi, "exportInvoicesCsv");
    const blobSpy = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:demo-csv");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const detail = makeDetail({
      id: "demo-muller-1",
      status: "needs_review",
      currency: "EUR",
    });
    sessionStorage.setItem(
      DEMO_SANDBOX_STORAGE_KEY,
      JSON.stringify({
        detailOverridesById: { "demo-muller-1": detail },
      }),
    );

    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce({
      items: [
        {
          id: "demo-muller-1",
          status: "needs_review",
          status_label: "Pending Review",
          source_type: "demo_seed",
          vendor_name: '=CMD|"calc"!A0, "Müller GmbH €"',
          invoice_number: "@SUM(1,2)",
          invoice_date: "2026-11-20",
          due_date: "2026-12-20",
          currency: "EUR",
          total_amount: "298.10",
          ai_confidence: "0.945",
          validation_status: "passed",
          duplicate_status: "none",
          created_at: "2026-11-20T09:00:00Z",
        },
      ],
      pagination: { page: 1, page_size: 100, total_items: 1, total_pages: 1 },
    });

    const { onExportSuccess } = renderExportDialog({ mode: "demo", matchingCount: 1 });
    fireEvent.click(screen.getByRole("button", { name: /Download CSV/i }));

    await waitFor(() => {
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(onExportSuccess).toHaveBeenCalled();
    });
    expect(exportSpy).not.toHaveBeenCalled();
    expect(blobSpy).toHaveBeenCalledTimes(1);
    const createdBlob = blobSpy.mock.calls[0]![0] as Blob;
    expect(createdBlob.type).toContain("text/csv");
    expect(revokeSpy).toHaveBeenCalledWith("blob:demo-csv");
  });
});
