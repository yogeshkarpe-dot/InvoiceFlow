import * as React from "react";
import { useSearchParams } from "react-router-dom";

import { AttentionQueueCard } from "@/components/dashboard/AttentionQueueCard";
import { DashboardDateFilterBar } from "@/components/dashboard/DashboardDateFilterBar";
import {
  ColdStartWakeNotice,
  DashboardEmptyState,
  DashboardSkeleton,
} from "@/components/dashboard/DashboardStates";
import { KpiCardsGrid } from "@/components/dashboard/KpiCard";
import { RecentInvoicesCard } from "@/components/dashboard/RecentInvoicesCard";
import { SpendCharts } from "@/components/dashboard/SpendCharts";
import { useShellHeader } from "@/components/layout/shell-context";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/error-state";
import { useAuth } from "@/contexts/auth-context";
import { useDashboardData } from "@/hooks/useDashboardData";
import { ApiClientError } from "@/lib/api";
import { validateDateRange } from "@/lib/demoSandboxDashboard";

function sanitizeUrlCurrency(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(trimmed) ? trimmed : undefined;
}

function sanitizeUrlDate(raw: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : "";
}

function formatConfidencePercent(value: string | null | undefined): string | null {
  if (!value) return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return `${(num * 100).toFixed(1)}%`;
}

/**
 * S-01 / R-04 Executive Dashboard (`/`).
 * Displays single-currency KPIs, Recharts spend/vendor/status charts, Needs Attention queue,
 * and Recent Invoices scoped strictly to Public Demo or Authenticated Private Workspace.
 */
export function DashboardPage() {
  const { mode } = useAuth();
  const { setHeaderMeta, openUploadDialog } = useShellHeader();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlCurrency = sanitizeUrlCurrency(searchParams.get("currency"));
  const rawDateFrom = sanitizeUrlDate(searchParams.get("date_from"));
  const rawDateTo = sanitizeUrlDate(searchParams.get("date_to"));
  const isUrlRangeValid = validateDateRange(rawDateFrom, rawDateTo) === null;
  const activeDateFrom = isUrlRangeValid ? rawDateFrom : "";
  const activeDateTo = isUrlRangeValid ? rawDateTo : "";

  React.useEffect(() => {
    setHeaderMeta({
      title: "Executive Dashboard",
      breadcrumbs: [{ label: "Dashboard" }],
    });
  }, [setHeaderMeta]);

  const { summary, recentInvoices, isLoading, isRefreshing, isSlowWake, error, refetch } =
    useDashboardData({
      currency: urlCurrency,
      dateFrom: activeDateFrom || undefined,
      dateTo: activeDateTo || undefined,
    });

  const handleCurrencyChange = React.useCallback(
    (nextCurrency: string) => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set("currency", nextCurrency.toUpperCase());
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const handleDateRangeChange = React.useCallback(
    (nextFrom: string, nextTo: string) => {
      if (validateDateRange(nextFrom, nextTo) !== null) {
        return;
      }
      const nextParams = new URLSearchParams(searchParams);
      if (nextFrom.trim()) {
        nextParams.set("date_from", nextFrom.trim());
      } else {
        nextParams.delete("date_from");
      }
      if (nextTo.trim()) {
        nextParams.set("date_to", nextTo.trim());
      } else {
        nextParams.delete("date_to");
      }
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const hasDateFilter = Boolean(activeDateFrom || activeDateTo);
  const errorMessage =
    error instanceof ApiClientError
      ? error.message
      : error
        ? "Unable to reach the dashboard API. Check your connection and retry."
        : null;
  const errorCode = error instanceof ApiClientError ? error.code : undefined;

  const avgConfidenceLabel = formatConfidencePercent(summary?.kpis.avg_ai_confidence);

  return (
    <div className="space-y-5">
      {/* Page Intro Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] leading-[30px] font-semibold tracking-[-0.02em] text-text-primary sm:text-[24px] sm:leading-[32px]">
              Accounts Payable Overview
            </h1>
            {mode === "demo" && (
              <Badge variant="warning" className="font-normal">
                Synthetic Data
              </Badge>
            )}
          </div>
          <p className="text-[13px] leading-[18px] text-text-secondary">
            {mode === "demo"
              ? "Synthetic seeded workspace — monitor validation exceptions, duplicate risks, and approved spend."
              : "Isolated private workspace — monitor extraction checks, duplicate risks, and approved spend."}
          </p>
        </div>

        {avgConfidenceLabel && (
          <Badge variant="secondary" className="font-mono-tabular w-fit shrink-0">
            Avg AI Confidence: {avgConfidenceLabel}
          </Badge>
        )}
      </div>

      {/* Filter Toolbar (always interactive outside cold initial load) */}
      <DashboardDateFilterBar
        availableCurrencies={summary?.available_currencies ?? [urlCurrency ?? "USD"]}
        activeCurrency={summary?.active_currency ?? urlCurrency ?? "USD"}
        onCurrencyChange={handleCurrencyChange}
        dateFrom={activeDateFrom}
        dateTo={activeDateTo}
        onDateRangeChange={handleDateRangeChange}
        isRefreshing={isRefreshing}
        onRefresh={refetch}
      />

      {isSlowWake && <ColdStartWakeNotice />}

      {errorMessage && (
        <ErrorState
          title="Unable to load dashboard metrics"
          message={errorMessage}
          errorCode={errorCode}
          onRetry={refetch}
        />
      )}

      {isLoading ? (
        <DashboardSkeleton />
      ) : summary ? (
        <>
          <KpiCardsGrid summary={summary} />

          {summary.kpis.total_invoices === 0 && (
            <DashboardEmptyState
              mode={summary.mode}
              hasDateFilter={hasDateFilter}
              onResetDates={() => handleDateRangeChange("", "")}
              onOpenUpload={openUploadDialog}
            />
          )}

          <SpendCharts
            activeCurrency={summary.active_currency}
            monthlySpend={summary.monthly_spend}
            topVendors={summary.top_vendors}
            statusBreakdown={summary.status_breakdown}
            totalInvoices={summary.kpis.total_invoices}
          />

          <AttentionQueueCard
            items={summary.attention_invoices}
            needsReviewCount={summary.kpis.needs_review_count}
            activeCurrency={summary.active_currency}
          />

          <RecentInvoicesCard
            items={recentInvoices}
            activeCurrency={summary.active_currency}
          />
        </>
      ) : null}
    </div>
  );
}
