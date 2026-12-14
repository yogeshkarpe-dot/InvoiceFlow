import * as React from "react";
import * as api from "@/lib/api";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { UploadSampleModal } from "@/components/upload/UploadSampleModal";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/auth-context";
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
  DemoSampleSummary,
  ExtractionResponse,
  InvoiceSummaryItem,
} from "@/types/api";

const ORIGINAL_CREATE_OBJECT_URL = URL.createObjectURL;
const ORIGINAL_REVOKE_OBJECT_URL = URL.revokeObjectURL;

function makeUserBundle(id = "user-76"): AuthTokenResponse {
  return {
    access_token: "eyJ-upload-test",
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id,
      email: "analyst@invoiceflow.test",
      full_name: "Elena Analyst",
      is_active: true,
      created_at: "2026-12-01T10:00:00Z",
      password_updated_at: "2026-12-01T10:00:00Z",
      last_login_at: "2026-12-06T09:00:00Z",
    },
  };
}

function makeFile(name: string, sizeBytes: number, type: string): File {
  const buf = new Uint8Array(Math.min(sizeBytes, 32));
  const file = new File([buf], name, { type });
  if (sizeBytes !== buf.length) {
    Object.defineProperty(file, "size", { value: sizeBytes, configurable: true });
  }
  return file;
}

function makeDemoSamples(): DemoSampleSummary[] {
  return [
    {
      sample_key: "northstar-clean",
      title: "Northstar Cloud Hosting LLC",
      filename: "northstar_clean.pdf",
      mime_type: "application/pdf",
      description: "Clean USD invoice fixture",
      scenario_tag: "valid_clean",
      asset_url: "/api/v1/demo/samples/northstar-clean/asset",
    },
    {
      sample_key: "cascade-supply-eur",
      title: "Cascade Office Supply GmbH",
      filename: "cascade_eur.pdf",
      mime_type: "application/pdf",
      description: "EUR invoice with missing due date",
      scenario_tag: "missing_due_date",
      asset_url: "/api/v1/demo/samples/cascade-supply-eur/asset",
    },
  ];
}

function makeExtractionResponse(
  overrides: Partial<ExtractionResponse> = {},
): ExtractionResponse {
  return {
    invoice_id: "inv-extracted-101",
    is_demo: false,
    status: "needs_review",
    source_type: "upload",
    demo_asset_key: null,
    validation_status: "passed",
    validation_issues: [],
    duplicate_status: "none",
    duplicate_details: [],
    metadata: {
      provider: "gemini",
      model: "gemini-2.5-flash",
      prompt_version: "v1",
      original_filename: "northstar.pdf",
      mime_type: "application/pdf",
      file_size_bytes: 245760,
      file_sha256: "a".repeat(64),
      page_count: 1,
      persisted_original_file: false,
    },
    extracted_data: {
      vendor_name: "Northstar Cloud Hosting LLC",
      vendor_tax_id: "12-3456789",
      vendor_email: "billing@northstar.test",
      vendor_address: "100 Cloud Way",
      invoice_number: "INV-2026-1042",
      invoice_date: "2026-11-15",
      due_date: "2026-12-15",
      currency: "USD",
      po_number: "PO-889",
      payment_terms: "Net 30",
      subtotal_amount: "1400.00",
      tax_amount: "140.00",
      discount_amount: "0.00",
      total_amount: "1540.00",
      ai_confidence: "0.97",
      line_items: [
        {
          line_order: 1,
          description: "Kubernetes Cluster",
          quantity: "1.0000",
          unit_price: "1400.0000",
          tax_amount: "140.00",
          line_total: "1400.00",
        },
      ],
    },
    ...overrides,
  };
}

function RouteProbe() {
  const location = useLocation();
  const { logout } = useAuth();
  return (
    <div>
      <div data-testid="current-route">{location.pathname}</div>
      <button type="button" onClick={() => void logout()}>
        Trigger Logout
      </button>
    </div>
  );
}

async function renderModalHarness({
  initialOpen = true,
  authenticated = false,
}: {
  initialOpen?: boolean;
  authenticated?: boolean;
} = {}) {
  if (authenticated) {
    document.cookie = "invoiceflow_csrf_token=csrf-upload; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(makeUserBundle());
  }

  function Wrapper() {
    const [open, setOpen] = React.useState(initialOpen);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Reopen Modal
        </button>
        <UploadSampleModal open={open} onOpenChange={setOpen} />
        <RouteProbe />
      </>
    );
  }

  return act(async () => render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh={!authenticated}>
          <DemoSandboxProvider>
            <MemoryRouter initialEntries={["/invoices"]}>
              <Routes>
                <Route path="*" element={<Wrapper />} />
              </Routes>
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  ));
}

describe("UploadSampleModal (S-03 & S-03b)", () => {
  beforeEach(() => {
    vi.spyOn(api, "checkHealth").mockResolvedValue({ status: "ok", database: "ok", demo_seeded: true, gemini_configured: true, live_extraction_enabled: true, timestamp: new Date().toISOString() });
  });
  it.each([false, undefined])("fails closed for capability %s", async capability => {
    vi.mocked(api.checkHealth).mockResolvedValue({ status: "ok", database: "ok", demo_seeded: true, gemini_configured: false, live_extraction_enabled: capability, timestamp: new Date().toISOString() });
    await renderModalHarness({authenticated:true});
    expect(screen.queryByRole("button", {name:/Process invoice/})).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(capability === false ? "intentionally disabled in this hosted demo" : "could not be checked");
  });
  it("fails closed for unavailable capability", async () => {
    vi.mocked(api.checkHealth).mockRejectedValue(new Error("unavailable"));
    await renderModalHarness({authenticated:true});
    expect(screen.queryByRole("button", {name:/Process invoice/})).not.toBeInTheDocument();
  });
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

  it("uploads valid PDF in Private Workspace, shows upload % and AI progress, caches file in memory, invalidates workspace caches, and navigates to Review", async () => {
    workspaceCache.set("user:user-76:dashboard:default", { cached: true });
    workspaceCache.set("user:user-76:invoices:page1", { cached: true });
    workspaceCache.set("demo:summary:default", { untouched: true });

    let triggerSlow: (() => void) | undefined;
    let triggerPct: ((pct: number | null) => void) | undefined;
    let triggerComplete: (() => void) | undefined;
    let resolveUpload!: (val: ExtractionResponse) => void;

    const uploadSpy = vi.spyOn(invoicesApi, "uploadInvoice").mockImplementation(
      (_file, opts) => {
        triggerPct = opts?.onUploadProgress;
        triggerComplete = opts?.onUploadComplete;
        triggerSlow = opts?.onSlowRequest;
        return new Promise<ExtractionResponse>((resolve) => {
          resolveUpload = resolve;
        });
      },
    );

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const input = screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)");
    const pdf = makeFile("northstar.pdf", 245760, "application/pdf");
    fireEvent.change(input, { target: { files: [pdf] } });

    expect(screen.getByText("northstar.pdf")).toBeInTheDocument();
    expect(screen.getByText("PDF Document")).toBeInTheDocument();

    const submitBtn = screen.getByRole("button", { name: "Process invoice →" });
    expect(submitBtn).toBeEnabled();

    // Double-click must submit strictly once
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    expect(uploadSpy.mock.calls[0]?.[0]).toBe(pdf);

    // Real upload % feedback
    act(() => {
      triggerPct?.(45);
    });
    expect(screen.getByText(/45% uploaded/)).toBeInTheDocument();

    // Non-computable fallback + AI extraction stage + slow cold-start notice
    act(() => {
      triggerPct?.(null);
    });
    expect(screen.getByText("Uploading your file...")).toBeInTheDocument();

    act(() => {
      triggerComplete?.();
      triggerSlow?.();
    });
    expect(
      screen.getByText(/Reading invoice details/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Loading your workspace...")).toBeInTheDocument();

    // Complete upload + extraction
    await act(async () => {
      resolveUpload(makeExtractionResponse());
    });

    expect(screen.getByText("Invoice ready for review")).toBeInTheDocument();
    expect(screen.queryByText(/AI confidence/i)).not.toBeInTheDocument();
    expect(screen.getByText("Northstar Cloud Hosting LLC")).toBeInTheDocument();
    expect(screen.getByText("$1,540.00")).toBeInTheDocument();
    expect(screen.getByText("Pending Review")).toBeInTheDocument();
    expect(screen.getByText("Checks passed")).toBeInTheDocument();
    expect(screen.getByText("No Duplicate")).toBeInTheDocument();

    // Ephemeral in-memory File cached; private user caches invalidated; demo cache preserved
    expect(sessionFileCache.get("inv-extracted-101")).toBe(pdf);
    expect(workspaceCache.has("user:user-76:dashboard:default")).toBe(false);
    expect(workspaceCache.has("user:user-76:invoices:page1")).toBe(false);
    expect(workspaceCache.has("demo:summary:default")).toBe(true);

    // Navigate directly to /invoices/:id via Review Invoice ->
    fireEvent.click(screen.getByRole("button", { name: "Review Invoice →" }));
    expect(screen.getByTestId("current-route")).toHaveTextContent(
      "/invoices/inv-extracted-101",
    );
  });

  it("supports image preview with ObjectURL creation & revocation on file removal, plus drag-and-drop and client rejections", async () => {
    const createMock = vi.fn().mockReturnValue("blob:invoiceflow/png-preview");
    const revokeMock = vi.fn();
    URL.createObjectURL = createMock;
    URL.revokeObjectURL = revokeMock;

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const dropzone = screen.getByTestId("invoice-dropzone");
    const uploadSpy = vi.spyOn(invoicesApi, "uploadInvoice");

    // Multi-file drop rejected
    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [
          makeFile("one.pdf", 100, "application/pdf"),
          makeFile("two.pdf", 100, "application/pdf"),
        ],
      },
    });
    expect(
      screen.getByText(/Only one invoice file can be uploaded at a time/i),
    ).toBeInTheDocument();
    expect(uploadSpy).not.toHaveBeenCalled();

    // Unsupported type rejected
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [makeFile("payload.svg", 512, "image/svg+xml")] },
    });
    expect(screen.getByText(/PDF, PNG, and JPEG/i)).toBeInTheDocument();

    // > 5 MB file rejected cleanly client-side
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [makeFile("oversized.pdf", 5_242_881, "application/pdf")] },
    });
    expect(screen.getByText(/File exceeds the 5 MB limit/i)).toBeInTheDocument();

    // 0-byte empty file rejected cleanly client-side
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [makeFile("empty.pdf", 0, "application/pdf")] },
    });
    expect(screen.getByText(/Selected file is empty/i)).toBeInTheDocument();

    // Valid PNG via drag-and-drop displays image thumbnail
    const pngFile = makeFile("receipt.png", 4096, "image/png");
    fireEvent.drop(dropzone, { dataTransfer: { files: [pngFile] } });

    await waitFor(() => {
      expect(
        screen.getByAltText("Preview of receipt.png"),
      ).toHaveAttribute("src", "blob:invoiceflow/png-preview");
    });

    // Removing file clears selection and revokes ObjectURL
    fireEvent.click(screen.getByRole("button", { name: "Remove File" }));
    await waitFor(() => {
      expect(revokeMock).toHaveBeenCalledWith("blob:invoiceflow/png-preview");
    });
    expect(screen.queryByAltText("Preview of receipt.png")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Process invoice →" }),
    ).toBeDisabled();
  });

  it("cancels in-flight upload cleanly while preserving selectedFile", async () => {
    vi.spyOn(invoicesApi, "uploadInvoice").mockImplementation((_file, opts) => {
      return new Promise((_resolve, reject) => {
        opts?.signal?.addEventListener("abort", () => {
          reject(new ApiClientError(0, "REQUEST_ABORTED", "Request canceled."));
        });
      });
    });

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const pdf = makeFile("cancel-me.pdf", 1024, "application/pdf");
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [pdf] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Process invoice →" }));

    expect(screen.getByRole("button", { name: "Cancel Upload" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel Upload" }));

    await waitFor(() => {
      expect(screen.getByText("cancel-me.pdf")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "Process invoice →" }),
    ).toBeEnabled();
  });

  it("displays null extracted fields honestly without fabricating amounts and escapes XSS strings", async () => {
    vi.spyOn(invoicesApi, "uploadInvoice").mockResolvedValueOnce(
      makeExtractionResponse({
        invoice_id: "inv-null-fields",
        validation_status: "warning",
        validation_issues: [
          {
            code: "MISSING_INVOICE_NUMBER",
            severity: "warning",
            field: "invoice_number",
            message: "Invoice number missing <img src=x onerror=alert(1)>",
            expected: null,
            actual: null,
            difference: null,
          },
        ],
        extracted_data: {
          vendor_name: "<script>alert('xss')</script>",
          vendor_tax_id: null,
          vendor_email: null,
          vendor_address: null,
          invoice_number: null,
          invoice_date: null,
          due_date: null,
          currency: null,
          po_number: null,
          payment_terms: null,
          subtotal_amount: null,
          tax_amount: null,
          discount_amount: null,
          total_amount: null,
          ai_confidence: null,
          line_items: [],
        },
      }),
    );

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const pdf = makeFile("missing-fields.pdf", 2048, "application/pdf");
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [pdf] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Process invoice →" }));

    await screen.findByText("Invoice ready for review");
    expect(screen.getByText("<script>alert('xss')</script>")).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getAllByText(/Not provided/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("$0.00")).not.toBeInTheDocument();
    expect(screen.getByText("Pending Review")).toBeInTheDocument();
  });

  it.each([
    {
      label: "413 PAYLOAD_TOO_LARGE",
      err: new ApiClientError(413, "PAYLOAD_TOO_LARGE", "Too large"),
      expectCode: "PAYLOAD_TOO_LARGE",
      expectRetry: false,
    },
    {
      label: "415 UNSUPPORTED_MEDIA_TYPE",
      err: new ApiClientError(415, "UNSUPPORTED_MEDIA_TYPE", "Bad magic bytes"),
      expectCode: "UNSUPPORTED_MEDIA_TYPE",
      expectRetry: false,
    },
    {
      label: "422 PDF_ENCRYPTED",
      err: new ApiClientError(422, "PDF_ENCRYPTED", "Locked PDF"),
      expectCode: "PDF_ENCRYPTED",
      expectRetry: false,
    },
    {
      label: "422 PDF_PAGE_LIMIT_EXCEEDED",
      err: new ApiClientError(422, "PDF_PAGE_LIMIT_EXCEEDED", "Too many pages", {
        page_count: 8,
      }),
      expectCode: "PDF_PAGE_LIMIT_EXCEEDED",
      expectRetry: false,
    },
    {
      label: "409 CONFLICT duplicate",
      err: new ApiClientError(409, "CONFLICT", "Duplicate active invoice", {
        invoice_number: "INV-DUP-1",
      }),
      expectCode: "CONFLICT",
      expectRetry: false,
    },
    {
      label: "429 RATE_LIMITED",
      err: new ApiClientError(429, "RATE_LIMITED", "Rate limited"),
      expectCode: "RATE_LIMITED",
      expectRetry: true,
    },
    {
      label: "503 AI_NOT_CONFIGURED",
      err: new ApiClientError(503, "AI_NOT_CONFIGURED", "Gemini key not configured"),
      expectCode: "AI_NOT_CONFIGURED",
      expectRetry: false,
    },
  ])("handles $label cleanly with accurate guidance and retry policy", async ({ err, expectCode, expectRetry }) => {
    const uploadSpy = vi.spyOn(invoicesApi, "uploadInvoice").mockRejectedValueOnce(err);

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const pdf = makeFile("err-case.pdf", 2048, "application/pdf");
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [pdf] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Process invoice →" }));

    expect((await screen.findAllByText("Invoice processing did not finish")).length).toBeGreaterThan(0);
    expect(err.code).toBe(expectCode);
    expect(screen.queryByText(expectCode)).not.toBeInTheDocument();
    if (expectCode === "CONFLICT") {
      expect(screen.getByRole("link", { name: /Open Invoices Ledger/i })).toBeInTheDocument();
    }
    if (expectRetry) {
      uploadSpy.mockResolvedValueOnce(makeExtractionResponse({ invoice_id: "inv-after-retry" }));
      fireEvent.click(screen.getByRole("button", { name: "Retry Extraction" }));
      await screen.findByText("Invoice ready for review");
      expect(uploadSpy).toHaveBeenCalledTimes(2);
    } else {
      expect(screen.queryByRole("button", { name: "Retry Extraction" })).not.toBeInTheDocument();
    }
  });

  it("reconciles ambiguous 504 timeout against workspace ledger and opens existing review without blind duplicate re-upload", async () => {
    vi.spyOn(invoicesApi, "uploadInvoice").mockRejectedValueOnce(
      new ApiClientError(504, "EXTRACTION_TIMEOUT", "Gateway timeout"),
    );

    const matchedItem: InvoiceSummaryItem = {
      id: "inv-reconciled-9",
      status: "needs_review",
      status_label: "Pending Review",
      source_type: "upload",
      vendor_name: "Northstar Cloud Hosting LLC",
      invoice_number: "INV-REC-9",
      invoice_date: "2026-12-01",
      due_date: null,
      currency: "USD",
      total_amount: "900.00",
      ai_confidence: "0.95",
      validation_status: "passed",
      duplicate_status: "none",
      created_at: new Date().toISOString(),
    };
    const listSpy = vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce({
      items: [matchedItem],
      pagination: { page: 1, page_size: 10, total_items: 1, total_pages: 1 },
    });

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const pdf = makeFile("timeout.pdf", 4096, "application/pdf");
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [pdf] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Process invoice →" }));

    await screen.findByText(/This invoice was saved. Open it for review instead of uploading it again/i);
    expect(listSpy).toHaveBeenCalledTimes(1);
    expect(sessionFileCache.get("inv-reconciled-9")).toBe(pdf);
    expect(screen.queryByRole("button", { name: "Retry Extraction" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open Existing Review →" }));
    expect(screen.getByTestId("current-route")).toHaveTextContent(
      "/invoices/inv-reconciled-9",
    );
  });

  it("allows safe retry with selectedFile preserved when ambiguous network reconciliation finds no saved invoice", async () => {
    const uploadSpy = vi
      .spyOn(invoicesApi, "uploadInvoice")
      .mockRejectedValueOnce(new ApiClientError(0, "NETWORK_ERROR", "Lost connection"));
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce({
      items: [],
      pagination: { page: 1, page_size: 10, total_items: 0, total_pages: 1 },
    });

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    const pdf = makeFile("network-drop.pdf", 2048, "application/pdf");
    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [pdf] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Process invoice →" }));

    await screen.findByText(/No new invoice was found. Check your invoice list before trying again/i);
    expect(screen.getByRole("button", { name: "Retry Extraction" })).toBeInTheDocument();
    expect(uploadSpy).toHaveBeenCalledTimes(1);
  });

  it("handles 401 session expiration cleanly and clears ephemeral sessionFileCache on logout", async () => {
    vi.spyOn(invoicesApi, "uploadInvoice").mockRejectedValueOnce(
      new ApiClientError(401, "AUTH_TOKEN_EXPIRED", "Access token expired"),
    );
    vi.spyOn(authApi, "logoutSession").mockResolvedValue({ ok: true, message: "Signed out" });

    await renderModalHarness({ authenticated: true });
    await waitFor(() => {
      expect(screen.getByText("Private Workspace")).toBeInTheDocument();
    });

    sessionFileCache.set("inv-prior-1", makeFile("prior.pdf", 100, "application/pdf"));
    expect(sessionFileCache.size).toBe(1);

    fireEvent.change(screen.getByLabelText("Choose invoice file (PDF, PNG, or JPEG)"), {
      target: { files: [makeFile("expired.pdf", 1024, "application/pdf")] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Process invoice →" }));

    await screen.findByText(/Your session expired before processing finished/);
    expect(screen.queryByText("AUTH_TOKEN_EXPIRED")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in →" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Trigger Logout" }));

    await waitFor(() => {
      expect(sessionFileCache.size).toBe(0);
    });
  });

  it("runs Demo mode sample extraction strictly in sessionStorage, keeps local files off Gemini, supports sample retry, and detects session duplicates", async () => {
    const uploadSpy = vi.spyOn(invoicesApi, "uploadInvoice");
    const listSpy = vi
      .spyOn(demoApi, "listDemoSamples")
      .mockRejectedValueOnce(new Error("Temporary demo outage"))
      .mockResolvedValueOnce({ items: makeDemoSamples() });

    const extractSpy = vi
      .spyOn(demoApi, "extractDemoSample")
      .mockResolvedValueOnce(
        makeExtractionResponse({
          invoice_id: "demo-ns-1",
          is_demo: true,
          source_type: "demo_sample",
          demo_asset_key: "northstar-clean",
          duplicate_status: "none",
        }),
      )
      .mockResolvedValueOnce(
        makeExtractionResponse({
          invoice_id: "demo-ns-2",
          is_demo: true,
          source_type: "demo_sample",
          demo_asset_key: "northstar-clean",
          duplicate_status: "none",
        }),
      );

    await renderModalHarness({ authenticated: false });

    // Failed demo sample list does not spin endlessly; clicking Retry loads list cleanly
    await screen.findByText("Sample library unavailable");
    expect(listSpy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText("Northstar Cloud Hosting LLC");

    // Demo offers samples directly, without an unused file-format chooser.
    expect(screen.queryByLabelText("Choose invoice file (PDF, PNG, or JPEG)")).not.toBeInTheDocument();
    expect(screen.queryByText(/You can also check a local file format/)).not.toBeInTheDocument();
    expect(screen.getByText(/No file upload or live AI processing is needed/)).toBeInTheDocument();
    expect(uploadSpy).not.toHaveBeenCalled();

    // Extracting Northstar sample persists only to DemoSandbox sessionStorage
    fireEvent.click(screen.getByRole("button", { name: /Northstar Cloud Hosting LLC/i }));
    await screen.findByText("Sample ready for review");
    expect(screen.queryByText(/AI confidence/i)).not.toBeInTheDocument();
    expect(extractSpy).toHaveBeenCalledWith("northstar-clean", expect.any(Object));
    expect(screen.getByText("No Duplicate")).toBeInTheDocument();

    const storedFirst = JSON.parse(
      sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY) ?? "{}",
    );
    expect(storedFirst.addedInvoices).toHaveLength(1);
    expect(storedFirst.addedInvoices[0].id).toBe("demo-ns-1");

    // Extracting matching vendor + invoice number again flags GAP-07 near duplicate cleanly in Demo session
    fireEvent.click(screen.getByRole("button", { name: "Process Another" }));
    fireEvent.click(screen.getByRole("button", { name: /Northstar Cloud Hosting LLC/i }));
    await screen.findByText("Sample ready for review");
    expect(screen.getByText("Possible duplicate")).toBeInTheDocument();
    expect(uploadSpy).not.toHaveBeenCalled();

    // Navigating via Review Invoice -> routes cleanly
    fireEvent.click(screen.getByRole("button", { name: "Review Invoice →" }));
    expect(within(screen.getByTestId("current-route")).getByText("/invoices/demo-ns-2")).toBeInTheDocument();
  });
});
