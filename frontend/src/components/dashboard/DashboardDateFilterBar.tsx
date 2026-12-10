import * as React from "react";
import { Calendar, RefreshCw, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildPresetDateRange, validateDateRange } from "@/lib/demoSandboxDashboard";
import { cn } from "@/lib/utils";

const CURRENCY_BADGE_SYMBOLS: Record<string, string> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  CAD: "CA$",
  AUD: "A$",
  INR: "₹",
  JPY: "¥",
};

export interface DashboardDateFilterBarProps {
  availableCurrencies: string[];
  activeCurrency: string;
  onCurrencyChange: (currency: string) => void;
  dateFrom: string;
  dateTo: string;
  onDateRangeChange: (dateFrom: string, dateTo: string) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
}

/**
 * Dashboard single-currency scope selector and invoice-date range controls (Step 7.4 §6).
 * Validates `from <= to` before dispatching queries and highlights the active date range cleanly.
 */
export function DashboardDateFilterBar({
  availableCurrencies,
  activeCurrency,
  onCurrencyChange,
  dateFrom,
  dateTo,
  onDateRangeChange,
  isRefreshing,
  onRefresh,
}: DashboardDateFilterBarProps) {
  const [draftFrom, setDraftFrom] = React.useState(dateFrom);
  const [draftTo, setDraftTo] = React.useState(dateTo);

  // Sync draft controls when parent resets filters externally (e.g. "Reset Date Filter").
  const [syncedFrom, setSyncedFrom] = React.useState(dateFrom);
  const [syncedTo, setSyncedTo] = React.useState(dateTo);
  if (dateFrom !== syncedFrom || dateTo !== syncedTo) {
    setSyncedFrom(dateFrom);
    setSyncedTo(dateTo);
    setDraftFrom(dateFrom);
    setDraftTo(dateTo);
  }

  const rangeError = validateDateRange(draftFrom, draftTo);
  const hasAppliedDates = Boolean(dateFrom || dateTo);
  const hasPendingEdits = draftFrom !== dateFrom || draftTo !== dateTo;

  const currencies =
    availableCurrencies.length > 0
      ? availableCurrencies.includes(activeCurrency)
        ? availableCurrencies
        : [...availableCurrencies, activeCurrency]
      : [activeCurrency || "USD"];

  const activeRangeSummary = React.useMemo(() => {
    if (dateFrom && dateTo) {
      return `${dateFrom} → ${dateTo}`;
    }
    if (dateFrom) {
      return `From ${dateFrom}`;
    }
    if (dateTo) {
      return `Through ${dateTo}`;
    }
    return "All dates";
  }, [dateFrom, dateTo]);

  function handleApplyPreset(preset: "all" | "last30" | "last90" | "ytd") {
    const next = buildPresetDateRange(preset);
    setDraftFrom(next.dateFrom);
    setDraftTo(next.dateTo);
    if (next.dateFrom !== dateFrom || next.dateTo !== dateTo) {
      onDateRangeChange(next.dateFrom, next.dateTo);
    }
  }

  function handleApplySubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rangeError) {
      return;
    }
    if (draftFrom !== dateFrom || draftTo !== dateTo) {
      onDateRangeChange(draftFrom, draftTo);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-border-default bg-bg-surface p-3.5 shadow-[var(--shadow-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Active range pill + quick presets */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={hasAppliedDates ? "info" : "secondary"} className="gap-1.5">
            <Calendar className="size-3.5" aria-hidden="true" />
            <span>Range: {activeRangeSummary}</span>
          </Badge>

          <div role="group" aria-label="Quick date presets" className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: "all", label: "All Dates" },
                { id: "last30", label: "Last 30d" },
                { id: "last90", label: "Last 90d" },
                { id: "ytd", label: "YTD" },
              ] as const
            ).map((preset) => {
              const isAllActive = preset.id === "all" && !hasAppliedDates;
              return (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  variant={isAllActive ? "secondary" : "ghost"}
                  onClick={() => handleApplyPreset(preset.id)}
                  className="h-7 px-2.5 text-[12px]"
                >
                  {preset.label}
                </Button>
              );
            })}
          </div>
        </div>

        {/* Single-Currency Scope Selector + Refresh */}
        <div className="flex min-h-[34px] flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Currency scope"
            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-1"
          >
            {currencies.map((code) => {
              const upper = code.toUpperCase();
              const isActive = upper === activeCurrency.toUpperCase();
              const symbol = CURRENCY_BADGE_SYMBOLS[upper];
              return (
                <button
                  key={upper}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    if (!isActive) {
                      onCurrencyChange(upper);
                    }
                  }}
                  className={cn(
                    "cursor-pointer rounded-[var(--radius-xs)] px-2.5 py-1 text-[12px] leading-[16px] font-medium transition-colors focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
                    isActive
                      ? "bg-brand-primary text-text-inverse shadow-[var(--shadow-subtle)]"
                      : "text-text-secondary hover:bg-bg-surface hover:text-text-primary",
                  )}
                >
                  {symbol ? `${upper} (${symbol})` : upper}
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={onRefresh}
            aria-label="Refresh dashboard data"
            className="h-8 px-2.5"
          >
            <RefreshCw
              className={cn("size-3.5", isRefreshing && "animate-spin")}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{isRefreshing ? "Refreshing..." : "Refresh"}</span>
          </Button>
        </div>
      </div>

      {/* Explicit custom invoice-date range form */}
      <form
        onSubmit={handleApplySubmit}
        className="flex flex-col gap-2 border-t border-border-default pt-3 sm:flex-row sm:flex-wrap sm:items-end sm:gap-3"
      >
        <div className="flex flex-1 flex-wrap items-end gap-3">
          <div className="min-w-[140px] flex-1 sm:max-w-[180px]">
            <Label htmlFor="dashboard-date-from" className="mb-1 block">
              Invoice Date From
            </Label>
            <Input
              id="dashboard-date-from"
              name="date_from"
              type="date"
              value={draftFrom}
              aria-invalid={Boolean(rangeError)}
              aria-describedby={rangeError ? "dashboard-date-error" : undefined}
              onChange={(event) => setDraftFrom(event.target.value)}
              className="h-8 text-[13px]"
            />
          </div>

          <div className="min-w-[140px] flex-1 sm:max-w-[180px]">
            <Label htmlFor="dashboard-date-to" className="mb-1 block">
              Invoice Date To
            </Label>
            <Input
              id="dashboard-date-to"
              name="date_to"
              type="date"
              value={draftTo}
              aria-invalid={Boolean(rangeError)}
              aria-describedby={rangeError ? "dashboard-date-error" : undefined}
              onChange={(event) => setDraftTo(event.target.value)}
              className="h-8 text-[13px]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="submit"
            size="sm"
            variant="default"
            disabled={Boolean(rangeError) || !hasPendingEdits}
            className="h-8"
          >
            Apply Dates
          </Button>
          {(hasAppliedDates || draftFrom || draftTo) && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => handleApplyPreset("all")}
              className="h-8 text-text-secondary"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Clear</span>
            </Button>
          )}
        </div>

        {rangeError && (
          <p
            id="dashboard-date-error"
            role="alert"
            className="w-full text-[12px] font-medium text-status-danger-fg"
          >
            {rangeError}
          </p>
        )}
      </form>
    </div>
  );
}
