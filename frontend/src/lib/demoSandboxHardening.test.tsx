import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceShellLayout } from "@/components/layout/WorkspaceShellLayout";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/auth-context";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import {
  applyDemoSandboxToDashboard,
  getDemoSandboxChangeSummary,
  readDemoSandboxState,
} from "@/lib/demoSandboxDashboard";
import {
  applyDemoSandboxToAuditEvents,
  applyDemoSandboxToInvoiceDetail,
  applyDemoSandboxToInvoiceList,
  recordDemoSandboxDecision,
  recordDemoSandboxExtraction,
} from "@/lib/demoSandboxInvoices";
import { renderDemoInvoicesCsv } from "@/lib/demoCsvExport";
import { workspaceCache } from "@/lib/workspaceCache";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import * as authApi from "@/services/authApi";
import { getDemoAssetBlob } from "@/services/invoicesApi";
import type {
  AuthTokenResponse,
  DashboardSummaryResponse,
  ExtractionResponse,
  GlobalAuditEventListResponse,
  InvoiceDetailResponse,
  InvoiceSummaryItem,
} from "@/types/api";

function makeBaseSummary(): DashboardSummaryResponse {
  return {
    mode: "demo",
    active_currency: "USD",
    available_currencies: ["USD", "EUR"],
    kpis: {
      total_invoices: 1,
      needs_review_count: 1,
      needs_review_amount: "1250.00",
      approved_count: 0,
      approved_spend_amount: "0.00",
      rejected_count: 0,
      failed_count: 0,
      flagged_issues_count: 0,
      avg_ai_confidence: "0.950",
    },
    monthly_spend: [],
    status_breakdown: [{ status: "needs_review", count: 1 }],
    top_vendors: [],
    attention_invoices: [
      {
        id: "demo-seed-1",
        invoice_number: "INV-SEED-001",
        vendor_name: "Northstar Office Supplies",
        total_amount: "1250.00",
        currency: "USD",
        status: "needs_review",
        validation_status: "passed",
        duplicate_status: "none",
        invoice_date: "2026-10-15",
      },
    ],
  };
}

function makeBaseListItem(): InvoiceSummaryItem {
  return {
    id: "demo-seed-1",
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "demo_seed",
    vendor_name: "Northstar Office Supplies",
    invoice_number: "INV-SEED-001",
    invoice_date: "2026-10-15",
    due_date: "2026-11-15",
    currency: "USD",
    total_amount: "1250.00",
    ai_confidence: "0.950",
    validation_status: "passed",
    duplicate_status: "none",
    created_at: "2026-10-15T10:00:00Z",
  };
}

function makeSampleExtraction(): ExtractionResponse {
  return {
    invoice_id: "demo-sample-northstar-1",
    is_demo: true,
    status: "needs_review",
    source_type: "demo_sample",
    demo_asset_key: "northstar-office-clean",
    duplicate_status: "none",
    validation_status: "passed",
    validation_issues: [],
    duplicate_details: [],
    extracted_data: {
      vendor_name: "Northstar Office Supplies",
      vendor_tax_id: "US-94-3318820",
      vendor_email: "billing@northstar-demo.test",
      vendor_address: "500 Market St, San Francisco, CA",
      invoice_number: "INV-DEMO-771",
      invoice_date: "2026-11-10",
      due_date: "2026-12-10",
      currency: "USD",
      po_number: "PO-7710",
      payment_terms: "Net 30",
      subtotal_amount: "500.00",
      tax_amount: "40.00",
      discount_amount: "0.00",
      total_amount: "540.00",
      ai_confidence: "0.982",
      line_items: [
        {
          line_order: 1,
          description: "Ergonomic Standing Desks",
          quantity: "2.0000",
          unit_price: "250.0000",
          tax_amount: "40.00",
          line_total: "500.00",
        },
      ],
    },
    metadata: {
      provider: "demo_extractor",
      model: "synthetic-demo-v1",
      prompt_version: "1.0.0",
      original_filename: "northstar_clean.pdf",
      mime_type: "application/pdf",
      file_size_bytes: 42100,
      file_sha256: "deadbeef1234",
      page_count: 1,
      persisted_original_file: false,
    },
  };
}

function makeBaseDetail(id = "demo-seed-1"): InvoiceDetailResponse {
  return {
    id,
    is_demo: true,
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "demo_seed",
    original_filename: "northstar-sep-2026.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 28000,
    file_sha256: "seedsha256",
    demo_asset_key: "northstar-sep-2026",
    vendor: {
      id: "vendor-1",
      name: "Northstar Office Supplies",
      tax_id: "US-94-3318820",
      email: "billing@northstar-demo.test",
      address: "500 Market St, San Francisco, CA",
    },
    vendor_name_extracted: "Northstar Office Supplies",
    vendor_tax_id_extracted: "US-94-3318820",
    vendor_email_extracted: "billing@northstar-demo.test",
    vendor_address_extracted: "500 Market St, San Francisco, CA",
    invoice_number: "INV-SEED-001",
    invoice_date: "2026-10-15",
    due_date: "2026-11-15",
    currency: "USD",
    po_number: "PO-100",
    payment_terms: "Net 30",
    subtotal_amount: "1150.00",
    tax_amount: "100.00",
    discount_amount: "0.00",
    total_amount: "1250.00",
    ai_confidence: "0.950",
    ai_model: "synthetic-demo-v1",
    ai_prompt_version: "1.0.0",
    raw_extraction_json: null,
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
    created_at: "2026-10-15T10:00:00Z",
    updated_at: "2026-10-15T10:00:00Z",
    line_items: [
      {
        id: "li-1",
        line_order: 1,
        description: "Paper supplies",
        quantity: "10.0000",
        unit_price: "115.0000",
        tax_amount: "100.00",
        line_total: "1150.00",
      },
    ],
    audit_events: [
      {
        id: "ev-seed-1",
        invoice_id: id,
        invoice_number: "INV-SEED-001",
        vendor_name: "Northstar Office Supplies",
        event_type: "invoice.extracted",
        actor_type: "demo_seed",
        actor_label: "Synthetic Seed",
        summary: "Seeded synthetic invoice.",
        metadata_json: {},
        created_at: "2026-10-15T10:00:00Z",
      },
    ],
  };
}

function DemoProbe() {
  const location = useLocation();
  const { mode, user, getAccessToken } = useAuth();
  return (
    <div data-testid="demo-probe">
      <span data-testid="probe-path">{location.pathname}</span>
      <span data-testid="probe-mode">{mode}</span>
      <span data-testid="probe-user">{user?.email ?? "guest"}</span>
      <span data-testid="probe-token">{getAccessToken() ?? "none"}</span>
    </div>
  );
}

describe("Step 7.10 — Public Demo Sandbox Hardening, Recovery, Reset Confirmation & Privacy", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    workspaceCache.clearAll();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    localStorage.clear();
    workspaceCache.clearAll();
  });

  it("1. recovers cleanly from malformed, array, prototype-polluting, or corrupt sessionStorage payloads", () => {
    const corruptPayloads = [
      "{not-valid-json",
      "null",
      "[1, 2, 3]",
      JSON.stringify({ edited: true }),
      JSON.stringify({
        overridesById: {
          "__proto__": { next: { status: "approved" } },
          "bad-override": { previous: "not-an-object" },
        },
        addedInvoices: [null, 42, { broken: true }],
        deletedIds: ["", 123, null],
        sandboxAuditEvents: [{ id: 1 }],
      }),
    ];

    for (const raw of corruptPayloads) {
      sessionStorage.setItem(DEMO_SANDBOX_STORAGE_KEY, raw);
      expect(readDemoSandboxState()).toBeNull();
      expect(getDemoSandboxChangeSummary().hasChanges).toBe(false);

      expect(() =>
        applyDemoSandboxToDashboard(makeBaseSummary(), [makeBaseListItem()], {}),
      ).not.toThrow();
      expect(() =>
        applyDemoSandboxToInvoiceList(
          {
            items: [makeBaseListItem()],
            pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
          },
          {},
        ),
      ).not.toThrow();
      expect(() => applyDemoSandboxToInvoiceDetail("demo-seed-1", makeBaseDetail())).not.toThrow();
      expect(() =>
        applyDemoSandboxToAuditEvents(
          { items: [], pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 1 } },
          {},
        ),
      ).not.toThrow();
    }
  });

  it("2. prompts confirmation before discarding meaningful sandbox changes, preserves edits on Cancel, and wipes on Confirm", async () => {
    recordDemoSandboxExtraction(makeSampleExtraction());
    expect(getDemoSandboxChangeSummary()).toMatchObject({
      hasChanges: true,
      addedCount: 1,
    });

    workspaceCache.set("demo:summary:USD", { cached: true });
    workspaceCache.set("user:priv-1:summary:USD", { keepPrivate: true });

    render(
      <TooltipProvider>
        <ToastProvider>
          <AuthProvider skipInitialRefresh>
            <DemoSandboxProvider>
              <MemoryRouter initialEntries={["/"]}>
                <Routes>
                  <Route element={<WorkspaceShellLayout />}>
                    <Route path="/" element={<div>Demo Home</div>} />
                  </Route>
                </Routes>
              </MemoryRouter>
            </DemoSandboxProvider>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Reset Demo/i }));

    // Confirmation dialog opens listing unsaved changes and reassuring privacy boundaries
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Reset Demo Sandbox?")).toBeInTheDocument();
    expect(within(dialog).getByText(/1 processed sample invoice/i)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Shared synthetic seed data and registered private accounts are untouched/i),
    ).toBeInTheDocument();

    // Cancel preserves sessionStorage & cache
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY)).not.toBeNull();
    expect(workspaceCache.has("demo:summary:USD")).toBe(true);

    // Trigger again and confirm reset
    fireEvent.click(screen.getByRole("button", { name: /Reset Demo/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Confirm Reset Demo/i }));

    await waitFor(() => {
      expect(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY)).toBeNull();
    });
    expect(workspaceCache.has("demo:summary:USD")).toBe(false);
    expect(workspaceCache.has("user:priv-1:summary:USD")).toBe(true);
    expect(screen.getByText("Demo sandbox reset")).toBeInTheDocument();
  });

  it("3. maintains coherent Demo E2E state across extraction, approval, dashboard, list, detail, audit, and CSV export with zero private/Gemini endpoints", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      // Node's native Response cannot consume jsdom's Blob (it has no stream()).
      .mockResolvedValueOnce(new Response(new TextEncoder().encode("%PDF-1.4"), {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      }));

    // Step 1: Verify demo document preview helper requests exclusively /api/v1/demo/assets/* (never private /invoices/*/document)
    const preview = await getDemoAssetBlob("northstar-sep-2026");
    expect(preview.blob.type).toBe("application/pdf");
    expect(await preview.blob.text()).toBe("%PDF-1.4");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const fetchedUrl = String(fetchSpy.mock.calls[0][0]);
    expect(fetchedUrl).toMatch(/\/api\/v1\/demo\/assets\/northstar-sep-2026$/);
    expect(fetchedUrl).not.toMatch(/\/api\/v1\/invoices\//);

    // Step 2: Simulate demo extraction -> review approval inside sandbox
    const addedItem = recordDemoSandboxExtraction(makeSampleExtraction());
    const extractedDetail = applyDemoSandboxToInvoiceDetail(addedItem.id, null);
    expect(extractedDetail).not.toBeNull();

    const approvedDetail = recordDemoSandboxDecision(extractedDetail!, {
      action: "approve",
      payload: {
        notes: "Verified PO match in demo session",
        confirm_duplicate_override: false,
      },
    });
    expect(approvedDetail.status).toBe("approved");

    // Step 3: Verify Dashboard, Invoice List, Audit Timeline, and CSV all reflect the sandbox mutation
    const dashResult = applyDemoSandboxToDashboard(
      makeBaseSummary(),
      [makeBaseListItem()],
      {},
    );
    expect(dashResult.summary.kpis.total_invoices).toBe(2);
    expect(dashResult.summary.kpis.approved_count).toBe(1);
    expect(dashResult.summary.kpis.approved_spend_amount).toBe("540.00");

    const listResult = applyDemoSandboxToInvoiceList(
      {
        items: [makeBaseListItem()],
        pagination: { page: 1, page_size: 20, total_items: 1, total_pages: 1 },
      },
      { status: "approved" },
    );
    expect(listResult.items.map((i) => i.invoice_number)).toEqual(["INV-DEMO-771"]);

    const auditFeed: GlobalAuditEventListResponse = {
      items: [],
      pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 1 },
    };
    const auditResult = applyDemoSandboxToAuditEvents(auditFeed, { invoice_id: addedItem.id });
    expect(auditResult.items.some((ev) => ev.event_type === "invoice.approved")).toBe(true);

    const csvOutput = renderDemoInvoicesCsv([approvedDetail], "summary");
    expect(csvOutput).toContain("INV-DEMO-771");
    expect(csvOutput).toContain("540.00");

    // Still zero calls made to private mutation or Gemini routes during pure sandbox review & export
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("4. displays clear Create Free Account & empty private workspace guidance in Demo mode and transitions cleanly on registration", async () => {
    const authBundle: AuthTokenResponse = {
      access_token: "jwt-new-private-user",
      token_type: "bearer",
      mode: "user",
      expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      user: {
        id: "user-fresh-99",
        email: "recruiter@firm.com",
        full_name: "Recruiter Reviewer",
        is_active: true,
        created_at: "2026-12-07T06:00:00Z",
        password_updated_at: "2026-12-07T06:00:00Z",
        last_login_at: "2026-12-07T06:00:00Z",
      },
    };
    vi.spyOn(authApi, "registerAccount").mockResolvedValueOnce(authBundle);

    // Seed Demo mutation first and verify private account transition stays cleanly separated
    recordDemoSandboxExtraction(makeSampleExtraction());
    workspaceCache.set("user:old-user:invoices", ["must-be-cleared"]);

    render(
      <TooltipProvider>
        <ToastProvider>
          <AuthProvider skipInitialRefresh>
            <DemoSandboxProvider>
              <MemoryRouter initialEntries={["/"]}>
                <Routes>
                  <Route element={<WorkspaceShellLayout />}>
                    <Route path="/" element={<div>Private Clean Dashboard</div>} />
                  </Route>
                  <Route path="/register" element={<RegisterPage />} />
                </Routes>
                <DemoProbe />
              </MemoryRouter>
            </DemoSandboxProvider>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>,
    );

    expect(screen.getByText(/Browser-isolated edits · Accounts start empty/i)).toBeInTheDocument();
    const createAccountLinks = screen.getAllByRole("link", { name: /Create.*Account/i });
    fireEvent.click(createAccountLinks[0]);

    expect(
      await screen.findByText(/New accounts start empty — synthetic Public Demo invoices stay in the demo sandbox/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Full Name"), {
      target: { value: "Recruiter Reviewer" },
    });
    fireEvent.change(screen.getByLabelText("Work Email"), {
      target: { value: "recruiter@firm.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "SafeDemoPass99" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "SafeDemoPass99" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create Private Workspace/i }));

    await waitFor(() => {
      expect(screen.getByTestId("probe-mode")).toHaveTextContent("user");
    });
    expect(screen.getByTestId("probe-user")).toHaveTextContent("recruiter@firm.com");
    expect(screen.getByTestId("probe-token")).toHaveTextContent("jwt-new-private-user");
    expect(workspaceCache.has("user:old-user:invoices")).toBe(false);

    // Verify applyDemoSandboxToDashboard never merges demo sessionStorage data when mode === "user"
    const privateSummary: DashboardSummaryResponse = {
      ...makeBaseSummary(),
      mode: "user",
      kpis: {
        ...makeBaseSummary().kpis,
        total_invoices: 0,
        needs_review_count: 0,
        needs_review_amount: "0.00",
      },
      attention_invoices: [],
      status_breakdown: [],
    };
    const mergedForPrivate = applyDemoSandboxToDashboard(privateSummary, [], {});
    expect(mergedForPrivate.summary.kpis.total_invoices).toBe(0);
    expect(mergedForPrivate.recentInvoices).toHaveLength(0);
  });
});
