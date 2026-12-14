import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { AuditEventCard } from "@/components/audit/AuditEventCard";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { invalidateWorkspaceInvoiceCaches } from "@/hooks/useInvoicesList";
import { ApiClientError } from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import * as auditApi from "@/services/auditApi";
import * as authApi from "@/services/authApi";
import type {
  AuditEventResponse,
  AuthTokenResponse,
  GlobalAuditEventListResponse,
} from "@/types/api";

function makeAuthBundle(id: string, fullName: string): AuthTokenResponse {
  return {
    access_token: `eyJ-audit-${id}`,
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id,
      email: `${id}@example.com`,
      full_name: fullName,
      is_active: true,
      created_at: "2026-12-01T00:00:00Z",
      password_updated_at: "2026-12-01T00:00:00Z",
      last_login_at: "2026-12-06T00:00:00Z",
    },
  };
}

function makeAuditItem(overrides: Partial<AuditEventResponse> = {}): AuditEventResponse {
  return {
    id: "ev-1",
    invoice_id: "inv-audit-410",
    invoice_number: "INV-MES-2026-410",
    vendor_name: "Metro Supply Co.",
    event_type: "invoice.approved",
    actor_type: "user",
    actor_label: "Alex Rivera",
    summary: "Approved invoice INV-MES-2026-410 with duplicate override.",
    metadata_json: {
      duplicate_override_reason: "Distinct quarterly contract shipment",
      notes: "PO verified by AP lead",
    },
    created_at: "2026-12-04T16:42:11Z",
    ...overrides,
  };
}

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="audit-location-probe">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderAuditApp(initialPath = "/audit", skipInitialRefresh = true) {
  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh={skipInitialRefresh}>
          <DemoSandboxProvider>
            <MemoryRouter initialEntries={[initialPath]}>
              <LocationProbe />
              <AppRoutes />
            </MemoryRouter>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("AuditEventCard & S-05 AuditLogPage (/audit)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();
    document.cookie =
      "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("renders structured diff rows, redacts secret keys, and blocks links on deleted invoices", () => {
    const editedEvent = makeAuditItem({
      id: "ev-edit-1",
      event_type: "invoice.updated",
      summary: "Invoice details updated.",
      metadata_json: {
        changed_fields: {
          due_date: { before: null, after: "2026-12-15" },
          total_amount: { before: "1390.00", after: "1300.00" },
        },
        api_key: "SECRET_SHOULD_NOT_SHOW",
        password: "SECRET_SHOULD_NOT_SHOW",
        validation_status: "passed",
      },
    });
    const deletedEvent = makeAuditItem({
      id: "ev-del-1",
      invoice_id: null,
      invoice_number: "INV-DEL-888",
      event_type: "invoice.deleted",
      summary: "Deleted draft invoice INV-DEL-888.",
      metadata_json: { deleted_invoice_id: "uuid-del-888", invoice_number: "INV-DEL-888" },
    });

    render(
      <MemoryRouter>
        <AuditEventCard event={editedEvent} />
        <AuditEventCard event={deletedEvent} />
      </MemoryRouter>,
    );

    expect(screen.getByText("Due Date:")).toBeInTheDocument();
    expect(screen.getByText("2026-12-15")).toBeInTheDocument();
    expect(screen.getByText("1390.00")).toBeInTheDocument();
    expect(screen.getByText("1300.00")).toBeInTheDocument();
    expect(screen.queryByText("invoice.updated")).not.toBeInTheDocument();
    expect(screen.queryByText("invoice.deleted")).not.toBeInTheDocument();

    // Expand details and assert sensitive metadata keys stay redacted
    fireEvent.click(screen.getAllByRole("button", { name: /View technical details/i })[0]!);
    expect(screen.queryByText(/SECRET_SHOULD_NOT_SHOW/)).not.toBeInTheDocument();

    // Active invoice renders link; deleted invoice renders muted text without /invoices/null link
    const link = screen.getByRole("link", { name: "INV-MES-2026-410" });
    expect(link).toHaveAttribute("href", "/invoices/inv-audit-410");
    expect(screen.queryByRole("link", { name: /INV-DEL-888/i })).not.toBeInTheDocument();
    expect(screen.getByText(/INV-DEL-888 \(deleted\)/i)).toBeInTheDocument();
  });

  it("loads authenticated /audit feed, syncs filters/URL, validates invalid dates, and supports retry", async () => {
    document.cookie = "invoiceflow_csrf_token=audit-csrf-1; path=/";
    vi.spyOn(authApi, "refreshSession").mockResolvedValueOnce(
      makeAuthBundle("user-aud-1", "Alex Rivera"),
    );

    const failThenPass = vi
      .spyOn(auditApi, "listAuditEvents")
      .mockRejectedValueOnce(new ApiClientError(500, "SERVER_ERROR", "This service is temporarily unavailable. Try again shortly."))
      .mockImplementation(async (_mode, query) => ({
        items: [
          makeAuditItem({
            summary: `Fetched q=${query?.q ?? ""} ev=${query?.event_type ?? ""}`,
          }),
        ],
        pagination: { page: 1, page_size: 30, total_items: 1, total_pages: 1 },
      }));

    renderAuditApp("/audit", false);

    // Error state + Retry button recovers cleanly
    await screen.findByText(/Unable to load audit log/i);
    expect(screen.getByText(/We could not complete this action/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Try again|Retry/i }));

    await screen.findByText("INV-MES-2026-410");
    expect(failThenPass).toHaveBeenCalledTimes(2);

    // Invalid client date range blocks API calls cleanly
    fireEvent.change(screen.getByLabelText("Audit start date"), {
      target: { value: "2026-12-20" },
    });
    fireEvent.change(screen.getByLabelText("Audit end date"), {
      target: { value: "2026-11-01" },
    });
    await screen.findByText(/Start date must be on or before end date/i);
    expect(failThenPass).toHaveBeenCalledTimes(2);

    // Clear dates & submit search via Enter
    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    const searchInput = screen.getByLabelText("Search audit events");
    fireEvent.change(searchInput, { target: { value: "INV-MES-2026-410" } });
    fireEvent.keyDown(searchInput, { key: "Enter" });

    await waitFor(() => {
      expect(screen.getByTestId("audit-location-probe").textContent).toContain(
        "q=INV-MES-2026-410",
      );
    });
  });

  it("merges DemoSandbox events onto /demo/audit-events cleanly and invalidates user audit cache on mutations", async () => {
    // 1) Cache prefix invalidation isolates & refreshes user audit cache
    workspaceCache.set("user:u-1:audit:default", { stale: true });
    workspaceCache.set("demo:audit:v0:default", { demo: true });
    invalidateWorkspaceInvoiceCaches("user", "u-1");
    expect(workspaceCache.has("user:u-1:audit:default")).toBe(false);
    expect(workspaceCache.has("demo:audit:v0:default")).toBe(true);

    // 2) Demo mode merges DemoSandbox deletion & override events onto /demo/audit-events
    sessionStorage.setItem(
      DEMO_SANDBOX_STORAGE_KEY,
      JSON.stringify({
        deletedIds: ["demo-deleted-1"],
        sandboxAuditEvents: [
          makeAuditItem({
            id: "sandbox-del-event",
            invoice_id: null,
            invoice_number: "INV-SANDBOX-DEL",
            event_type: "invoice.deleted",
            actor_type: "demo_visitor",
            actor_label: "Demo mode Visitor (Sandbox)",
            summary: "Simulated deletion of draft invoice INV-SANDBOX-DEL.",
            created_at: "2026-12-06T12:00:00Z",
          }),
        ],
      }),
    );

    const demoFeed: GlobalAuditEventListResponse = {
      items: [
        makeAuditItem({
          id: "base-demo-1",
          invoice_id: "demo-keep-1",
          invoice_number: "INV-2026-1004",
          event_type: "invoice.approved",
          actor_type: "demo_seed",
          actor_label: "Demo Seed",
          summary: "Approved synthetic invoice INV-2026-1004.",
          created_at: "2026-10-13T16:30:00Z",
        }),
        makeAuditItem({
          id: "base-demo-deleted",
          invoice_id: "demo-deleted-1",
          invoice_number: "INV-SHOULD-CASCADE",
          event_type: "invoice.uploaded",
          actor_type: "demo_seed",
          actor_label: "Demo Seed",
          summary: "Should be removed because demo-deleted-1 is deleted.",
          created_at: "2026-10-10T10:00:00Z",
        }),
      ],
      pagination: { page: 1, page_size: 30, total_items: 2, total_pages: 1 },
    };

    const listSpy = vi.spyOn(auditApi, "listAuditEvents").mockResolvedValue(demoFeed);

    renderAuditApp("/audit", true);

    await screen.findByText("Invoice removed from the list.");
    expect(screen.getByText("Invoice approved.")).toBeInTheDocument();
    expect(screen.queryByText(/Should be removed/)).not.toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledWith("demo", { page: 1, page_size: 100 }, expect.any(Object));
  });
});
