import * as React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/auth-context";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import { workspaceCache } from "@/lib/workspaceCache";
import * as invoicesApi from "@/services/invoicesApi";
import type {
  AuthTokenResponse,
  InvoiceListResponse,
  InvoiceSummaryItem,
} from "@/types/api";

function makeUserBundle(id: string, email: string, fullName: string): AuthTokenResponse {
  return {
    access_token: `eyJ-token-${id}`,
    token_type: "bearer",
    mode: "user",
    expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    user: {
      id,
      email,
      full_name: fullName,
      is_active: true,
      created_at: "2026-12-01T10:00:00Z",
      password_updated_at: "2026-12-01T10:00:00Z",
      last_login_at: "2026-12-06T09:00:00Z",
    },
  };
}

const DEMO_ITEMS: InvoiceSummaryItem[] = [
  {
    id: "inv-apex-884",
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "demo_seed",
    vendor_name: "Apex Freight Logistics Inc.",
    invoice_number: "INV-2026-884",
    invoice_date: "2026-11-28",
    due_date: "2026-12-28",
    currency: "USD",
    total_amount: "1440.00",
    ai_confidence: "0.910",
    validation_status: "failed",
    duplicate_status: "none",
    created_at: "2026-11-29T08:30:00Z",
  },
  {
    id: "inv-metro-410",
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "demo_seed",
    vendor_name: "Metro Electrical Services Co.",
    invoice_number: "INV-MES-2026-41O",
    invoice_date: "2026-11-21",
    due_date: "2026-12-21",
    currency: "USD",
    total_amount: "1850.00",
    ai_confidence: "0.940",
    validation_status: "passed",
    duplicate_status: "potential_duplicate",
    created_at: "2026-11-22T09:00:00Z",
  },
  {
    id: "inv-cascade-219",
    status: "approved",
    status_label: "Approved",
    source_type: "demo_seed",
    vendor_name: "Cascade Office Supply GmbH",
    invoice_number: "INV-EU-2026-219",
    invoice_date: "2026-11-29",
    due_date: null,
    currency: "EUR",
    total_amount: "960.00",
    ai_confidence: "0.960",
    validation_status: "passed",
    duplicate_status: "none",
    created_at: "2026-11-30T10:00:00Z",
  },
];

const NULL_HEAVY_ITEM: InvoiceSummaryItem = {
  id: "inv-null-scan",
  status: "failed",
  status_label: "Failed",
  source_type: "upload",
  vendor_name: null,
  invoice_number: null,
  invoice_date: null,
  due_date: null,
  currency: null,
  total_amount: null,
  ai_confidence: null,
  validation_status: "failed",
  duplicate_status: "none",
  created_at: "2026-11-25T10:00:00Z",
};

function makeListResponse(
  items: InvoiceSummaryItem[],
  page = 1,
  pageSize = 20,
  totalItems = items.length,
): InvoiceListResponse {
  return {
    items,
    pagination: {
      page,
      page_size: pageSize,
      total_items: totalItems,
      total_pages: totalItems > 0 ? Math.max(1, Math.ceil(totalItems / pageSize)) : 1,
    },
  };
}

function ProbeBar() {
  const auth = useAuth();
  const location = useLocation();
  return (
    <div data-testid="inv-probe">
      <span data-testid="inv-path">{`${location.pathname}${location.search}`}</span>
      <span data-testid="inv-mode">{auth.mode}</span>
      <button
        type="button"
        onClick={() =>
          auth.applyAuthBundle(makeUserBundle("user-b", "userb@company.com", "User Beta"))
        }
      >
        Switch User B
      </button>
      <button type="button" onClick={() => void auth.logout()}>
        Logout Now
      </button>
    </div>
  );
}

function AuthSeed({
  bundle,
  children,
}: {
  bundle: AuthTokenResponse | null;
  children: React.ReactNode;
}) {
  const { applyAuthBundle, status } = useAuth();
  const [seeded, setSeeded] = React.useState(bundle === null);
  const firedRef = React.useRef(false);

  if (!seeded && status === "authenticated") {
    setSeeded(true);
  }

  React.useLayoutEffect(() => {
    if (bundle && !firedRef.current && status !== "authenticated") {
      firedRef.current = true;
      applyAuthBundle(bundle);
    }
  }, [applyAuthBundle, bundle, status]);

  if (!seeded) return null;
  return <>{children}</>;
}

function renderInvoicesPage(
  initialEntries: string[] = ["/invoices"],
  bundle: AuthTokenResponse | null = null,
) {
  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh>
          <DemoSandboxProvider>
            <AuthSeed bundle={bundle}>
              <MemoryRouter initialEntries={initialEntries}>
                <ProbeBar />
                <AppRoutes />
              </MemoryRouter>
            </AuthSeed>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("Step 7.5 — Invoice History & Management (S-02 / R-03)", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("1, 9, 10 & 14. renders backend invoices, status/validation/duplicate badges, missing nulls without $0.00, and row navigation", async () => {
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce(
      makeListResponse([...DEMO_ITEMS, NULL_HEAVY_ITEM]),
    );

    renderInvoicesPage(["/invoices"]);

    await screen.findAllByText("INV-2026-884");
    expect(screen.getAllByText("$1,440.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("€960.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Possible duplicate").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Needs correction").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Checks passed").length).toBeGreaterThan(0);
    expect(screen.queryByText(/^AI \d+%$/)).not.toBeInTheDocument();

    // Null amount, vendor, invoice number never display fake $0.00
    expect(screen.getAllByText("Unknown vendor").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Not detected").length).toBeGreaterThan(0);
    expect(screen.queryByText("$0.00")).not.toBeInTheDocument();

    // Row navigation -> /invoices/:id mounts real Step 7.7 InvoiceReviewPage
    vi.spyOn(invoicesApi, "getInvoiceDetail").mockImplementationOnce(
      () => new Promise(() => {}),
    );
    const reviewLinks = screen.getAllByRole("link", { name: /^Review$/i });
    fireEvent.click(reviewLinks[0]);
    await waitFor(() => {
      expect(screen.getByTestId("inv-path")).toHaveTextContent("/invoices/inv-apex-884");
    });
    expect(await screen.findByLabelText("Loading invoice workbench")).toBeInTheDocument();
  });

  it("2 & 3. debounces search input, avoids one request per keystroke, resets page, and clears search", async () => {
    vi.useFakeTimers();
    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockResolvedValue(makeListResponse(DEMO_ITEMS, 3, 20, 60));

    renderInvoicesPage(["/invoices?page=3"]);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(listSpy).toHaveBeenCalledTimes(1);

    const searchBox = screen.getByRole("searchbox");
    fireEvent.change(searchBox, { target: { value: "N" } });
    fireEvent.change(searchBox, { target: { value: "No" } });
    fireEvent.change(searchBox, { target: { value: "North" } });

    // Before 300ms debounce, no additional request sent
    expect(listSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      vi.advanceTimersByTime(320);
      await Promise.resolve();
    });

    expect(listSpy).toHaveBeenCalledTimes(2);
    expect(listSpy).toHaveBeenLastCalledWith(
      "demo",
      expect.objectContaining({ q: "North", page: 1 }),
      expect.any(Object),
    );

    // Clear button restores default query immediately
    fireEvent.click(screen.getByRole("button", { name: "Clear search query" }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(listSpy).toHaveBeenLastCalledWith(
      "demo",
      expect.objectContaining({ q: undefined, page: 1 }),
      expect.any(Object),
    );
  });

  it("4, 7 & 8. combines URL-synced filters, blocks invalid ranges, resets page, and clears filters", async () => {
    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockResolvedValue(makeListResponse(DEMO_ITEMS, 2, 20, 40));

    renderInvoicesPage([
      "/invoices?status=needs_review&validation_status=failed&currency=USD&date_from=2026-11-01&date_to=2026-11-30&min_amount=100.00&max_amount=5000.00&page=2",
    ]);

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        "demo",
        expect.objectContaining({
          status: "needs_review",
          validation_status: "failed",
          currency: "USD",
          date_from: "2026-11-01",
          date_to: "2026-11-30",
          min_amount: "100.00",
          max_amount: "5000.00",
          page: 2,
        }),
        expect.any(Object),
      );
    });

    // Active filter chips rendered & More Filters expanded automatically
    expect(screen.getByText("Status: Pending Review")).toBeInTheDocument();
    expect(screen.getByText("Amount: 100.00 – 5000.00")).toBeInTheDocument();

    // Invalid date range shows inline alert and does NOT dispatch API call
    const callsBeforeInvalid = listSpy.mock.calls.length;
    fireEvent.change(screen.getByLabelText("Invoice Date From"), {
      target: { value: "2026-12-15" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Start date must be on or before end date.",
    );
    expect(listSpy).toHaveBeenCalledTimes(callsBeforeInvalid);

    // Invalid amount range shows alert
    fireEvent.change(screen.getByLabelText("Invoice Date From"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.change(screen.getByLabelText("Min Amount"), {
      target: { value: "9000.00" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Min amount must be less than or equal to max amount.",
    );

    // Clear Filters resets all filters and sets page=1
    fireEvent.click(screen.getByRole("button", { name: /Clear Filters/i }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        "demo",
        expect.objectContaining({
          status: undefined,
          validation_status: undefined,
          currency: undefined,
          page: 1,
        }),
        expect.any(Object),
      );
    });
  });

  it("5 & 6. triggers server-side sorting across columns and server pagination", async () => {
    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockResolvedValueOnce(makeListResponse(DEMO_ITEMS.slice(0, 2), 1, 2, 5))
      .mockResolvedValueOnce(makeListResponse(DEMO_ITEMS.slice(2, 3), 2, 2, 5))
      .mockResolvedValueOnce(makeListResponse(DEMO_ITEMS.slice(0, 2), 1, 2, 5));

    renderInvoicesPage(["/invoices?page=1&page_size=2"]);
    await screen.findAllByText("INV-2026-884");

    // Next page -> page=2
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        "demo",
        expect.objectContaining({ page: 2, page_size: 2 }),
        expect.any(Object),
      );
    });

    // Click Invoice # sortable column -> resets to page 1 with invoice_number asc
    fireEvent.click(screen.getByRole("button", { name: "Invoice #" }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        "demo",
        expect.objectContaining({ sort_by: "invoice_number", sort_dir: "asc", page: 1 }),
        expect.any(Object),
      );
    });
    expect(screen.getByRole("columnheader", { name: /Invoice #/i })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
  });

  it("11 & 12. distinguishes empty new workspace from filtered empty state", async () => {
    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockResolvedValueOnce(makeListResponse([], 1, 20, 0))
      .mockResolvedValueOnce(makeListResponse([], 1, 20, 0));

    // Unfiltered newly registered empty private workspace
    renderInvoicesPage(["/invoices"], makeUserBundle("user-empty", "empty@co.com", "New User"));
    await screen.findByText("No invoices in your private workspace yet");
    expect(screen.getAllByRole("button", { name: /View invoice options/i }).length).toBeGreaterThan(0);

    // Filtered zero matches on populated route -> shows Reset Filters
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "doesnotexist" } });
    fireEvent.submit(screen.getByRole("searchbox").closest("form")!);

    await screen.findByText("No invoices match your active filters");
    expect(screen.getByRole("button", { name: /Reset Filters/i })).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledTimes(2);
  });

  it("13. surfaces ErrorState with working Retry control on API failures", async () => {
    vi.spyOn(invoicesApi, "listInvoices")
      .mockRejectedValueOnce(
        new ApiClientError(
          503,
          "SERVICE_UNAVAILABLE",
          "This service is temporarily unavailable. Try again shortly.",
          null,
        ),
      )
      .mockResolvedValueOnce(makeListResponse(DEMO_ITEMS));

    renderInvoicesPage(["/invoices"]);

    await screen.findByText("Unable to load invoice list");
    expect(screen.getByText("This service is temporarily unavailable. Try again shortly.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    await screen.findAllByText("INV-2026-884");
  });

  it("15. confirms draft deletion, invalidates invoice & dashboard caches, and clamps out-of-range page", async () => {
    const userBundle = makeUserBundle("user-del", "del@company.com", "Delete Tester");
    workspaceCache.set("user:user-del:dashboard:USD:any:any", { stale: true });
    workspaceCache.set("user:user-del:invoices:extra", { stale: true });

    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      // Page 2 initially has 1 draft item out of 3 total (page_size=2)
      .mockResolvedValueOnce(makeListResponse([DEMO_ITEMS[0]], 2, 2, 3))
      // After deletion invalidates cache, Page 2 now sees total_pages=1 -> empty page 2
      .mockResolvedValueOnce(makeListResponse([], 2, 2, 2))
      // Auto-clamped Page 1 now renders remaining 2 invoices
      .mockResolvedValueOnce(makeListResponse(DEMO_ITEMS.slice(1, 3), 1, 2, 2));
    const deleteSpy = vi.spyOn(invoicesApi, "deleteInvoice").mockResolvedValueOnce(undefined);

    renderInvoicesPage(["/invoices?page=2&page_size=2"], userBundle);
    await screen.findAllByText("INV-2026-884");

    // Open row menu and trigger Delete Draft
    fireEvent.keyDown(
      screen.getAllByRole("button", { name: /More actions for invoice INV-2026-884/i })[0],
      { key: "Enter" },
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: /Delete Draft Invoice/i }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Delete draft invoice?")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete Invoice" }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith("inv-apex-884");
    });

    // Stale dashboard key was invalidated too
    expect(workspaceCache.has("user:user-del:dashboard:USD:any:any")).toBe(false);
    expect(workspaceCache.has("user:user-del:invoices:extra")).toBe(false);

    // Auto-clamped back to Page 1 cleanly
    await screen.findAllByText("INV-EU-2026-219");
    expect(listSpy).toHaveBeenLastCalledWith(
      "user",
      expect.objectContaining({ page: 1, page_size: 2 }),
      expect.any(Object),
    );
  });

  it("16 & 17. isolates Demo mode sandbox deletions in sessionStorage and clears private data across user switch/logout", async () => {
    const userA = makeUserBundle("user-a", "usera@company.com", "User Alpha");
    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockImplementation(async (mode) => {
        if (mode === "demo") {
          return makeListResponse(DEMO_ITEMS);
        }
        return makeListResponse([
          {
            ...DEMO_ITEMS[0],
            id: "inv-priv-1",
            vendor_name: "Secret Private Vendor Ltd",
            invoice_number: "PRIV-001",
            source_type: "upload",
          },
        ]);
      });

    // User A sees private vendor
    renderInvoicesPage(["/invoices"], userA);
    await screen.findAllByText("Secret Private Vendor Ltd");

    // Switching to User B evicts User A cache immediately
    workspaceCache.set("user:user-a:invoices:keep-check", { leak: true });
    fireEvent.click(screen.getByRole("button", { name: "Switch User B" }));
    expect(workspaceCache.has("user:user-a:invoices:keep-check")).toBe(false);

    // Logout clears private vendor and enters Demo mode strictly calling /demo/invoices
    fireEvent.click(screen.getByRole("button", { name: "Logout Now" }));
    await screen.findAllByText("Apex Freight Logistics Inc.");
    expect(screen.queryByText("Secret Private Vendor Ltd")).not.toBeInTheDocument();
    expect(listSpy).toHaveBeenLastCalledWith("demo", expect.any(Object), expect.any(Object));

    // Delete in Demo mode writes to sessionStorage without calling backend DELETE
    const deleteSpy = vi.spyOn(invoicesApi, "deleteInvoice");
    fireEvent.keyDown(
      screen.getAllByRole("button", { name: /More actions for invoice INV-2026-884/i })[0],
      { key: "Enter" },
    );
    fireEvent.click(await screen.findByRole("menuitem", { name: /Delete Draft Invoice/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete Invoice" }));

    await waitFor(() => {
      expect(screen.queryByText("INV-2026-884")).not.toBeInTheDocument();
    });
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY)).toContain("inv-apex-884");

    // Reset Demo prompts confirmation when visitor edits exist, then restores deleted synthetic item
    fireEvent.click(screen.getByRole("button", { name: /Reset Demo/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Confirm Reset Demo/i }));
    await screen.findAllByText("INV-2026-884");
    expect(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY)).toBeNull();
  });

  it("18. aborts obsolete in-flight requests and prevents stale responses from overwriting newer queries", async () => {
    let firstResolve!: (res: InvoiceListResponse) => void;
    let capturedFirstSignal: AbortSignal | undefined;

    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockImplementationOnce((_mode, _query, options) => {
        capturedFirstSignal = options?.signal;
        return new Promise((resolve) => {
          firstResolve = resolve;
        });
      })
      .mockResolvedValueOnce(makeListResponse([DEMO_ITEMS[2]]));

    renderInvoicesPage(["/invoices"]);
    expect(listSpy).toHaveBeenCalledTimes(1);

    // Change filter before first slow response completes -> aborts first and fires newer query
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Cascade" } });
    fireEvent.submit(screen.getByRole("searchbox").closest("form")!);

    await screen.findAllByText("Cascade Office Supply GmbH");
    expect(capturedFirstSignal?.aborted).toBe(true);

    // Late resolution from stale request #1 must NEVER overwrite Cascade results
    await act(async () => {
      firstResolve(makeListResponse([DEMO_ITEMS[0]]));
      await Promise.resolve();
    });

    expect(screen.getAllByText("Cascade Office Supply GmbH").length).toBeGreaterThan(0);
    expect(screen.queryByText("INV-2026-884")).not.toBeInTheDocument();
  });
});
