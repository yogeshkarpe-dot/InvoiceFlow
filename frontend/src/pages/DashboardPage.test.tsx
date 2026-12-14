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
import * as authApi from "@/services/authApi";
import * as dashboardApi from "@/services/dashboardApi";
import * as invoicesApi from "@/services/invoicesApi";
import type {
  AuthTokenResponse,
  DashboardSummaryResponse,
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

function makeDemoSummaryUsd(): DashboardSummaryResponse {
  return {
    mode: "demo",
    active_currency: "USD",
    available_currencies: ["USD", "EUR"],
    date_from: null,
    date_to: null,
    kpis: {
      total_invoices: 8,
      needs_review_count: 3,
      needs_review_amount: "3290.00",
      approved_count: 4,
      approved_spend_amount: "14690.00",
      rejected_count: 1,
      failed_count: 0,
      flagged_issues_count: 2,
      avg_ai_confidence: "0.942",
    },
    monthly_spend: [
      { month: "2026-09", approved_amount: "4100.00", invoice_count: 1 },
      { month: "2026-10", approved_amount: "5240.00", invoice_count: 1 },
      { month: "2026-11", approved_amount: "5350.00", invoice_count: 2 },
    ],
    status_breakdown: [
      { status: "approved", count: 4 },
      { status: "needs_review", count: 3 },
      { status: "rejected", count: 1 },
    ],
    top_vendors: [
      { vendor_name: "Northstar Cloud Hosting LLC", approved_amount: "9340.00", invoice_count: 2 },
      { vendor_name: "Beacon Legal Advisory LLP", approved_amount: "3500.00", invoice_count: 1 },
      { vendor_name: "Metro Electrical Services Co.", approved_amount: "1850.00", invoice_count: 1 },
    ],
    attention_invoices: [
      {
        id: "inv-apex-1",
        invoice_number: "INV-2026-884",
        vendor_name: "Apex Freight Logistics Inc.",
        total_amount: "1440.00",
        currency: "USD",
        status: "needs_review",
        validation_status: "failed",
        duplicate_status: "none",
        invoice_date: "2026-11-28",
      },
      {
        id: "inv-metro-dup",
        invoice_number: "INV-MES-2026-41O",
        vendor_name: "Metro Electrical Services Co.",
        total_amount: "1850.00",
        currency: "USD",
        status: "needs_review",
        validation_status: "passed",
        duplicate_status: "potential_duplicate",
        invoice_date: "2026-11-21",
      },
    ],
  };
}

function makeRecentList(items: InvoiceSummaryItem[]): InvoiceListResponse {
  return {
    items,
    pagination: {
      page: 1,
      page_size: 5,
      total_items: items.length,
      total_pages: 1,
    },
  };
}

const DEMO_RECENT_ITEMS: InvoiceSummaryItem[] = [
  {
    id: "inv-apex-1",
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
    id: "inv-cascade-eur",
    status: "needs_review",
    status_label: "Pending Review",
    source_type: "demo_seed",
    vendor_name: "Cascade Office Supply GmbH",
    invoice_number: "INV-EU-2026-219",
    invoice_date: "2026-11-29",
    due_date: "2026-12-29",
    currency: "EUR",
    total_amount: "960.00",
    ai_confidence: "0.955",
    validation_status: "passed",
    duplicate_status: "none",
    created_at: "2026-11-30T12:00:00Z",
  },
  {
    id: "inv-summit-rej",
    status: "rejected",
    status_label: "Rejected",
    source_type: "demo_seed",
    vendor_name: "Summit Design Studio",
    invoice_number: "INV-2026-771",
    invoice_date: "2026-10-25",
    due_date: "2026-11-24",
    currency: "USD",
    total_amount: "1200.00",
    ai_confidence: "0.930",
    validation_status: "warning",
    duplicate_status: "none",
    created_at: "2026-10-25T18:00:00Z",
  },
  {
    id: "inv-missing-amt",
    status: "failed",
    status_label: "Failed",
    source_type: "demo_seed",
    vendor_name: "Illegible Scan Co.",
    invoice_number: null,
    invoice_date: null,
    due_date: null,
    currency: "USD",
    total_amount: null,
    ai_confidence: null,
    validation_status: "failed",
    duplicate_status: "none",
    created_at: "2026-10-20T08:00:00Z",
  },
];

function DashboardProbeControls() {
  const auth = useAuth();
  const location = useLocation();
  return (
    <div data-testid="dash-probe">
      <span data-testid="dash-path">{`${location.pathname}${location.search}`}</span>
      <span data-testid="dash-mode">{auth.mode}</span>
      <button
        type="button"
        onClick={() =>
          auth.applyAuthBundle(makeUserBundle("user-b", "userb@company.com", "User Beta"))
        }
      >
        Switch To User B
      </button>
      <button type="button" onClick={() => void auth.logout()}>
        Trigger Logout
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
  const [wasSeeded, setWasSeeded] = React.useState(bundle === null);
  const triggeredRef = React.useRef(false);

  if (!wasSeeded && status === "authenticated") {
    setWasSeeded(true);
  }

  React.useLayoutEffect(() => {
    if (bundle && !triggeredRef.current && status !== "authenticated") {
      triggeredRef.current = true;
      applyAuthBundle(bundle);
    }
  }, [applyAuthBundle, bundle, status]);

  if (!wasSeeded) {
    return null;
  }
  return <>{children}</>;
}

function renderDashboard(initialEntries: string[] = ["/"], bundle: AuthTokenResponse | null = null) {
  return render(
    <TooltipProvider>
      <ToastProvider>
        <AuthProvider skipInitialRefresh>
          <DemoSandboxProvider>
            <AuthSeed bundle={bundle}>
              <MemoryRouter initialEntries={initialEntries}>
                <DashboardProbeControls />
                <AppRoutes />
              </MemoryRouter>
            </AuthSeed>
          </DemoSandboxProvider>
        </AuthProvider>
      </ToastProvider>
    </TooltipProvider>,
  );
}

describe("Step 7.4 — Invoice overview (KPIs, Recharts, Date Filters, Workspaces & Security)", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("1 & 2. renders API statistics accurately and preserves Decimal currency & null formatting", async () => {
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValueOnce(makeDemoSummaryUsd());
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce(makeRecentList(DEMO_RECENT_ITEMS));

    renderDashboard(["/"]);

    await screen.findByText("$14,690.00");
    const metricsSection = screen.getByRole("region", { name: "Workspace key metrics" });
    expect(within(metricsSection).getByText("8")).toBeInTheDocument();
    expect(within(metricsSection).getByText("3")).toBeInTheDocument();
    expect(within(metricsSection).getByText("$3,290.00 USD awaiting decision")).toBeInTheDocument();
    expect(within(metricsSection).getByText("2")).toBeInTheDocument();
    expect(screen.queryByText(/Avg AI Confidence/i)).not.toBeInTheDocument();
    expect(within(metricsSection).getByRole("link", { name: /Needs attention/i })).toHaveAttribute("href", "/invoices?flagged=true");
    expect(within(metricsSection).getByRole("link", { name: /Approved invoice total/i })).toHaveAttribute("href", "/invoices?status=approved&currency=USD");
    // Null total_amount on failed record renders explicitly as Not detected, never $0.00
    expect(screen.getAllByText("Not detected").length).toBeGreaterThan(0);
    expect(screen.getAllByText("€960.00").length).toBeGreaterThan(0);
  });

  it("preserves date scope on count links and currency scope only on monetary links", async () => {
    const summary = makeDemoSummaryUsd();
    summary.date_from = "2026-11-01";
    summary.date_to = "2026-11-30";
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValue(summary);
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue(makeRecentList(DEMO_RECENT_ITEMS));
    renderDashboard(["/"]);
    await screen.findByText("$14,690.00");
    const metrics = within(screen.getByRole("region", { name: "Workspace key metrics" }));
    const pendingUrl = new URL(screen.getByRole("link", { name: /View pending invoices/i }).getAttribute("href")!, "https://local.example");
    expect(pendingUrl.searchParams.get("date_from")).toBe("2026-11-01");
    expect(pendingUrl.searchParams.get("date_to")).toBe("2026-11-30");
    expect(pendingUrl.searchParams.get("status")).toBe("needs_review");
    for (const label of [/Total Invoices/i, /Pending Review/i, /Needs attention/i, /Approved invoice total/i]) {
      const url = new URL(metrics.getByRole("link", { name: label }).getAttribute("href")!, "https://local.example");
      expect(url.searchParams.get("date_from")).toBe("2026-11-01");
      expect(url.searchParams.get("date_to")).toBe("2026-11-30");
      expect(url.searchParams.get("currency")).toBe(label.source.includes("Approved") ? "USD" : null);
    }
  });

  it("3. renders Monthly Spend, Top Vendors, and Status Distribution charts from API responses", async () => {
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValueOnce(makeDemoSummaryUsd());
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce(makeRecentList(DEMO_RECENT_ITEMS));

    renderDashboard(["/"]);

    await screen.findByText("Monthly Approved invoice total (USD)", {}, { timeout: 5000 });
    expect(screen.getByText("Top Vendors by Volume (USD)")).toBeInTheDocument();
    expect(screen.getByText("Status Distribution")).toBeInTheDocument();

    // Accessible chart screen-reader summaries + top vendor legend figures
    expect(
      screen.getByText(/2026-09: \$4,100\.00 across 1 approved invoices/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Northstar Cloud Hosting LLC")).toBeInTheDocument();
    expect(screen.getByText("$9,340.00")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Monthly approved spend bar chart in USD/i }),
    ).toBeInTheDocument();
  });

  it("4. updates queries cleanly on date filter changes, validates invalid ranges, and prevents duplicate requests", async () => {
    const dashSpy = vi
      .spyOn(dashboardApi, "getDashboardSummary")
      .mockResolvedValueOnce(makeDemoSummaryUsd())
      .mockResolvedValueOnce({
        ...makeDemoSummaryUsd(),
        date_from: "2026-11-01",
        date_to: "2026-11-30",
        kpis: {
          ...makeDemoSummaryUsd().kpis,
          total_invoices: 5,
          approved_count: 2,
          approved_spend_amount: "5350.00",
        },
        monthly_spend: [{ month: "2026-11", approved_amount: "5350.00", invoice_count: 2 }],
      });
    const listSpy = vi
      .spyOn(invoicesApi, "listInvoices")
      .mockResolvedValue(makeRecentList(DEMO_RECENT_ITEMS));

    renderDashboard(["/"]);
    await screen.findByText("$14,690.00");
    expect(dashSpy).toHaveBeenCalledTimes(1);

    // Invalid date range shows inline alert and blocks API dispatch
    fireEvent.change(screen.getByLabelText("Invoice Date From"), {
      target: { value: "2026-12-10" },
    });
    fireEvent.change(screen.getByLabelText("Invoice Date To"), {
      target: { value: "2026-11-01" },
    });
    expect(screen.getByText("Start date must be on or before end date.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply Dates" })).toBeDisabled();
    expect(dashSpy).toHaveBeenCalledTimes(1);

    // Valid range triggers exactly 1 updated dashboard + 1 recent list fetch
    fireEvent.change(screen.getByLabelText("Invoice Date From"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.change(screen.getByLabelText("Invoice Date To"), {
      target: { value: "2026-11-30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply Dates" }));

    await screen.findByText("$5,350.00");
    expect(screen.getByText("Range: 2026-11-01 → 2026-11-30")).toBeInTheDocument();
    expect(dashSpy).toHaveBeenCalledWith(
      "demo",
      { currency: undefined, date_from: "2026-11-01", date_to: "2026-11-30" },
      expect.any(Object),
    );
    expect(listSpy).toHaveBeenLastCalledWith(
      "demo",
      expect.objectContaining({ date_from: "2026-11-01", date_to: "2026-11-30", page_size: 5 }),
      expect.any(Object),
    );
  });

  it("5. displays zero-valued KPIs, empty charts, onboarding guidance, and upload CTA for newly registered empty account", async () => {
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValueOnce({
      mode: "user",
      active_currency: "USD",
      available_currencies: ["USD"],
      kpis: {
        total_invoices: 0,
        needs_review_count: 0,
        needs_review_amount: "0.00",
        approved_count: 0,
        approved_spend_amount: "0.00",
        rejected_count: 0,
        failed_count: 0,
        flagged_issues_count: 0,
        avg_ai_confidence: null,
      },
      monthly_spend: [],
      status_breakdown: [],
      top_vendors: [],
      attention_invoices: [],
    });
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce(makeRecentList([]));

    renderDashboard(["/"], makeUserBundle("user-new", "new@company.com", "New Analyst"));

    await screen.findByText("No invoices in your private workspace yet");
    expect(screen.getByText("$0.00")).toBeInTheDocument();
    expect(
      screen.getByText(/No approved USD invoices recorded for this period/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /View invoice options/i }));
    expect(
      await screen.findByRole("heading", { name: "Try a sample invoice" }),
    ).toBeInTheDocument();
  });

  it("6. displays dashboard skeletons while loading and cold-start wake notice on slow responses", async () => {
    let resolveDash!: (val: DashboardSummaryResponse) => void;
    vi.spyOn(dashboardApi, "getDashboardSummary").mockImplementationOnce(
      (_mode, _query, options) => {
        options?.onSlowRequest?.();
        return new Promise((resolve) => {
          resolveDash = resolve;
        });
      },
    );
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce(makeRecentList([]));

    renderDashboard(["/"]);

    expect(screen.getByLabelText("Loading dashboard metrics")).toBeInTheDocument();
    expect(screen.getByText("Loading your workspace...")).toBeInTheDocument();

    await act(async () => {
      resolveDash(makeDemoSummaryUsd());
    });

    await screen.findByText("$14,690.00");
    expect(screen.queryByLabelText("Loading dashboard metrics")).not.toBeInTheDocument();
  });

  it("7. renders actionable ErrorState with Retry on API failure and recovers cleanly", async () => {
    const dashSpy = vi
      .spyOn(dashboardApi, "getDashboardSummary")
      .mockRejectedValueOnce(
        new ApiClientError(503, "DATABASE_UNAVAILABLE", "Database connection failed."),
      )
      .mockResolvedValueOnce(makeDemoSummaryUsd());
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue(makeRecentList(DEMO_RECENT_ITEMS));

    renderDashboard(["/"]);

    await screen.findByText("Unable to load dashboard metrics");
    expect(screen.queryByText("DATABASE_UNAVAILABLE")).not.toBeInTheDocument();
    expect(screen.queryByText("$14,690.00")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    await screen.findByText("$14,690.00");
    expect(dashSpy).toHaveBeenCalledTimes(2);
  });

  it("8 & 9. navigates to /invoices/:id from recent/attention items and renders semantic StatusBadges", async () => {
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValueOnce(makeDemoSummaryUsd());
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValueOnce(makeRecentList(DEMO_RECENT_ITEMS));

    renderDashboard(["/"]);
    await screen.findByText("$14,690.00");

    expect(screen.getAllByText("Needs correction").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Possible duplicate").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Pending Review").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Rejected").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Failed").length).toBeGreaterThan(0);

    const reviewLinks = screen.getAllByRole("link", { name: "Review" });
    fireEvent.click(reviewLinks[0]);
    await waitFor(() => {
      expect(screen.getByTestId("dash-path")).toHaveTextContent("/invoices/inv-apex-1");
    });
  });

  it("10 & 11. isolates Demo Mode to /demo/* endpoints and reflects visitor sessionStorage modifications", async () => {
    sessionStorage.setItem(
      DEMO_SANDBOX_STORAGE_KEY,
      JSON.stringify({
        overridesById: {
          "inv-apex-1": {
            previous: {
              id: "inv-apex-1",
              status: "needs_review",
              vendor_name: "Apex Freight Logistics Inc.",
              invoice_number: "INV-2026-884",
              invoice_date: "2026-11-28",
              currency: "USD",
              total_amount: "1440.00",
              validation_status: "failed",
              duplicate_status: "none",
            },
            next: {
              status: "approved",
              validation_status: "passed",
            },
          },
        },
      }),
    );

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof Request ? input.url : "";
      if (url.includes("/api/v1/demo/dashboard/summary")) {
        return new Response(JSON.stringify(makeDemoSummaryUsd()), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/v1/demo/invoices")) {
        return new Response(JSON.stringify(makeRecentList(DEMO_RECENT_ITEMS)), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      throw new Error(`Unexpected private API call in demo mode: ${url}`);
    });

    renderDashboard(["/"]);

    // 14690.00 + 1440.00 reflected solely in visitor's local demo sandbox
    await screen.findByText("$16,130.00");
    expect(screen.getAllByText("Demo mode").length).toBeGreaterThan(0);
    expect(fetchSpy).toHaveBeenCalled();
    const calledUrls = fetchSpy.mock.calls.map(([arg]) =>
      typeof arg === "string" ? arg : arg instanceof Request ? arg.url : "",
    );
    expect(calledUrls.every((u) => u.includes("/api/v1/demo/"))).toBe(true);
  });

  it("12 & 13. prevents cross-user cache leaks on account switch and wipes private data on logout", async () => {
    vi.spyOn(authApi, "logoutSession").mockResolvedValue({ ok: true, message: "Signed out." });
    const dashSpy = vi
      .spyOn(dashboardApi, "getDashboardSummary")
      .mockResolvedValueOnce({
        ...makeDemoSummaryUsd(),
        mode: "user",
        kpis: { ...makeDemoSummaryUsd().kpis, approved_spend_amount: "5500.00", approved_count: 1 },
        top_vendors: [
          { vendor_name: "Alpha Private Corp", approved_amount: "5500.00", invoice_count: 1 },
        ],
      })
      .mockResolvedValueOnce({
        ...makeDemoSummaryUsd(),
        mode: "user",
        kpis: { ...makeDemoSummaryUsd().kpis, approved_spend_amount: "250.00", approved_count: 1 },
        top_vendors: [
          { vendor_name: "Beta Isolated LLC", approved_amount: "250.00", invoice_count: 1 },
        ],
      })
      .mockResolvedValueOnce(makeDemoSummaryUsd());
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue(makeRecentList([]));

    renderDashboard(["/"], makeUserBundle("user-a", "usera@company.com", "User Alpha"));

    await screen.findByText("Alpha Private Corp");
    expect(screen.getAllByText("$5,500.00").length).toBeGreaterThan(0);

    // Switch to User B cleanly -> User A cache wiped & Beta Isolated LLC fetched
    fireEvent.click(screen.getByRole("button", { name: "Switch To User B" }));
    await waitFor(() => {
      expect(screen.getByText("Beta Isolated LLC")).toBeInTheDocument();
    });
    expect(screen.queryByText("Alpha Private Corp")).not.toBeInTheDocument();
    expect(workspaceCache.keys().some((k) => k.startsWith("user:user-a"))).toBe(false);

    // Logout -> clears User B caches and returns to Demo mode
    fireEvent.click(screen.getByRole("button", { name: "Trigger Logout" }));
    await waitFor(() => {
      expect(screen.getByTestId("dash-mode")).toHaveTextContent("demo");
    });
    await screen.findByText("$14,690.00");
    expect(screen.queryByText("Beta Isolated LLC")).not.toBeInTheDocument();
    expect(workspaceCache.keys().some((k) => k.startsWith("user:"))).toBe(false);
    expect(dashSpy).toHaveBeenCalled();
  });

  it("14. switches single-currency scopes cleanly between USD and EUR without cross-currency summing", async () => {
    const dashSpy = vi
      .spyOn(dashboardApi, "getDashboardSummary")
      .mockResolvedValueOnce(makeDemoSummaryUsd())
      .mockResolvedValueOnce({
        mode: "demo",
        active_currency: "EUR",
        available_currencies: ["USD", "EUR"],
        kpis: {
          total_invoices: 8,
          needs_review_count: 3,
          needs_review_amount: "960.00",
          approved_count: 0,
          approved_spend_amount: "0.00",
          rejected_count: 0,
          failed_count: 0,
          flagged_issues_count: 2,
          avg_ai_confidence: "0.942",
        },
        monthly_spend: [],
        status_breakdown: [],
        top_vendors: [],
        attention_invoices: [],
      });
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue(makeRecentList(DEMO_RECENT_ITEMS));

    renderDashboard(["/"]);
    await screen.findByText("$14,690.00");

    const currencyGroup = screen.getByRole("group", { name: "Currency scope" });
    fireEvent.click(within(currencyGroup).getByRole("button", { name: /EUR/i }));

    await screen.findByText("Approved invoice total (EUR)");
    expect(screen.getByText("€0.00")).toBeInTheDocument();
    expect(screen.getByText("€960.00 EUR awaiting decision")).toBeInTheDocument();
    expect(dashSpy).toHaveBeenLastCalledWith(
      "demo",
      { currency: "EUR", date_from: undefined, date_to: undefined },
      expect.any(Object),
    );
  });
});
