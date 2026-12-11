import * as React from "react";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "@/App";
import { FeatureErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { PdfCanvasRenderer } from "@/components/review/PdfCanvasRenderer";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { DemoSandboxProvider } from "@/contexts/DemoSandboxContext";
import { DEMO_SANDBOX_STORAGE_KEY } from "@/contexts/demo-sandbox-context";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { lazyWithRetry } from "@/lib/lazyImport";
import { workspaceCache } from "@/lib/workspaceCache";
import * as auditApi from "@/services/auditApi";
import * as dashboardApi from "@/services/dashboardApi";
import * as invoicesApi from "@/services/invoicesApi";

describe("Step 7.11 — Route Code Splitting, Error Boundaries, Caching & Resource Cleanup", () => {
  afterEach(() => {
    // Unsubscribe mounted pages before cache notifications and mock restoration.
    cleanup();
    vi.restoreAllMocks();
    workspaceCache.clearAll();
    sessionStorage.clear();
    localStorage.clear();
  });

  it("1. lazyWithRetry recovers cleanly after a transient dynamic import failure", async () => {
    let attempts = 0;
    const LazyPanel = lazyWithRetry(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ChunkLoadError: transient network drop");
      }
      return {
        default: function RecoveredPanel() {
          return <div>Recovered Lazy Panel Content</div>;
        },
      };
    });

    render(
      <React.Suspense fallback={<div role="status">Loading panel...</div>}>
        <LazyPanel />
      </React.Suspense>,
    );

    expect(await screen.findByText("Recovered Lazy Panel Content")).toBeInTheDocument();
    expect(attempts).toBe(2);
  });

  it("2. FeatureErrorBoundary isolates chunk or render failures without crashing shell and resets on navigation/retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldFail = true;

    function FlakyFeature() {
      if (shouldFail) {
        throw new Error("Simulated lazy chunk failure");
      }
      return <div>Feature Restored Cleanly</div>;
    }

    function Harness() {
      const [routeKey, setRouteKey] = React.useState("/first");
      return (
        <div>
          <nav>
            <button type="button" onClick={() => setRouteKey("/second")}>
              Navigate Away
            </button>
          </nav>
          <FeatureErrorBoundary
            title="Isolated section failed"
            errorCode="SECTION_FAILED"
            resetKey={routeKey}
          >
            <FlakyFeature />
          </FeatureErrorBoundary>
        </div>
      );
    }

    const first = render(<Harness />);

    expect(screen.getByText("Isolated section failed")).toBeInTheDocument();
    expect(screen.getByText("SECTION_FAILED")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Navigate Away" })).toBeInTheDocument();

    // Retry while issue clears -> recovers inside same section
    shouldFail = false;
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(screen.getByText("Feature Restored Cleanly")).toBeInTheDocument();
    first.unmount();

    // Fail again then navigate -> resetKey clears boundary error automatically
    shouldFail = true;
    const { rerender } = render(
      <FeatureErrorBoundary resetKey="key-1">
        <FlakyFeature />
      </FeatureErrorBoundary>,
    );
    expect(screen.getByText("Section temporarily unavailable")).toBeInTheDocument();
    shouldFail = false;
    rerender(
      <FeatureErrorBoundary resetKey="key-2">
        <FlakyFeature />
      </FeatureErrorBoundary>,
    );
    expect(screen.getByText("Feature Restored Cleanly")).toBeInTheDocument();
  });

  it("3. enforces bounded eviction (max 60 entries) and workspace prefix isolation on workspaceCache", () => {
    workspaceCache.set("demo:pinned", { demo: true });
    for (let i = 0; i < 65; i += 1) {
      workspaceCache.set(`user:u1:item:${i}`, { idx: i });
    }

    expect(workspaceCache.keys().length).toBeLessThanOrEqual(60);
    // Earliest items evicted while recent user items remain intact
    expect(workspaceCache.has("user:u1:item:0")).toBe(false);
    expect(workspaceCache.has("user:u1:item:64")).toBe(true);
    expect(workspaceCache.isFresh("user:u1:item:64", 60_000)).toBe(true);

    // User cache eviction never deletes distinct demo keys if still present
    workspaceCache.set("demo:summary:USD", { ok: true });
    workspaceCache.clearUserCaches();
    expect(workspaceCache.has("user:u1:item:64")).toBe(false);
    expect(workspaceCache.has("demo:summary:USD")).toBe(true);
  });

  it("4. revokes Object URLs cleanly when document blobs change or hook unmounts", async () => {
    const createSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValueOnce("blob:inv-1")
      .mockReturnValueOnce("blob:inv-2");
    const revokeSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    const blob1 = new Blob(["pdf-1"], { type: "application/pdf" });
    const blob2 = new Blob(["pdf-2"], { type: "application/pdf" });

    const { result, rerender, unmount } = renderHook(
      ({ file }: { file: Blob | null }) => useObjectUrl(file),
      { initialProps: { file: blob1 } },
    );

    await waitFor(() => {
      expect(result.current).toBe("blob:inv-1");
    });
    expect(createSpy).toHaveBeenCalledTimes(1);

    rerender({ file: blob2 });
    await waitFor(() => {
      expect(result.current).toBe("blob:inv-2");
    });
    expect(revokeSpy).toHaveBeenCalledWith("blob:inv-1");

    unmount();
    expect(revokeSpy).toHaveBeenCalledWith("blob:inv-2");
  });

  it("5. cleans up PDF.js document and loading tasks cleanly on unmount without leaking", async () => {
    const destroyDocSpy = vi.fn().mockResolvedValue(undefined);
    const destroyTaskSpy = vi.fn().mockResolvedValue(undefined);
    const fakeBlob = {
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
    } as unknown as Blob;

    vi.doMock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({
      default: "/assets/mock-worker.mjs",
    }));
    vi.doMock("pdfjs-dist", () => ({
      GlobalWorkerOptions: { workerSrc: "" },
      getDocument: () => ({
        promise: Promise.resolve({
          numPages: 2,
          getPage: vi.fn().mockResolvedValue({
            getViewport: () => ({ width: 400, height: 600 }),
            render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
          }),
          destroy: destroyDocSpy,
        }),
        destroy: destroyTaskSpy,
      }),
    }));

    const onNumPagesChange = vi.fn();
    const onRenderError = vi.fn();

    const { unmount } = render(
      <PdfCanvasRenderer
        fileOrBlob={fakeBlob}
        currentPage={1}
        zoomMode="fit"
        zoomPercent={100}
        onNumPagesChange={onNumPagesChange}
        onRenderError={onRenderError}
      />,
    );

    await waitFor(() => {
      expect(onNumPagesChange).toHaveBeenCalledWith(2);
    });

    unmount();
    expect(destroyDocSpy).toHaveBeenCalledTimes(1);
    expect(destroyTaskSpy).toHaveBeenCalledTimes(1);
    vi.doUnmock("pdfjs-dist");
    vi.doUnmock("pdfjs-dist/build/pdf.worker.min.mjs?url");
  });

  it("6. supports deep-link lazy route access, accessible suspense fallback, and Escape dismissal on confirmation dialogs", async () => {
    vi.spyOn(auditApi, "listAuditEvents").mockResolvedValueOnce({
      items: [],
      pagination: { page: 1, page_size: 30, total_items: 0, total_pages: 1 },
    });
    vi.spyOn(dashboardApi, "getDashboardSummary").mockResolvedValue({
      mode: "demo",
      active_currency: "USD",
      available_currencies: ["USD"],
      kpis: {
        total_invoices: 1,
        needs_review_count: 1,
        needs_review_amount: "100.00",
        approved_count: 0,
        approved_spend_amount: "0.00",
        rejected_count: 0,
        failed_count: 0,
        flagged_issues_count: 0,
        avg_ai_confidence: "0.950",
      },
      monthly_spend: [],
      status_breakdown: [],
      top_vendors: [],
      attention_invoices: [],
    });
    vi.spyOn(invoicesApi, "listInvoices").mockResolvedValue({
      items: [],
      pagination: { page: 1, page_size: 5, total_items: 0, total_pages: 1 },
    });

    sessionStorage.setItem(
      DEMO_SANDBOX_STORAGE_KEY,
      JSON.stringify({ deletedIds: ["demo-1"] }),
    );

    render(
      <TooltipProvider>
        <ToastProvider>
          <AuthProvider skipInitialRefresh>
            <DemoSandboxProvider>
              <MemoryRouter initialEntries={["/audit"]}>
                <AppRoutes />
              </MemoryRouter>
            </DemoSandboxProvider>
          </AuthProvider>
        </ToastProvider>
      </TooltipProvider>,
    );

    expect(
      await screen.findByText(/Append-Only Immutable Compliance & State Transition Log/i),
    ).toBeInTheDocument();

    // Keyboard Escape dismisses confirmation dialog cleanly without discarding edits
    const resetButtons = screen.getAllByRole("button", { name: /Reset Demo/i });
    fireEvent.click(resetButtons[0]);
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("Reset Demo Sandbox?");

    await act(async () => {
      fireEvent.keyDown(dialog, { key: "Escape" });
    });

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(sessionStorage.getItem(DEMO_SANDBOX_STORAGE_KEY)).not.toBeNull();
  });
});
