import * as React from "react";
import { Filter, Search, SlidersHorizontal, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { validateDateRange } from "@/lib/demoSandboxDashboard";
import {
  CURRENCY_FILTER_OPTIONS,
  DUPLICATE_STATUS_OPTIONS,
  getActiveFilterChips,
  hasActiveInvoiceFilters,
  INVOICE_STATUS_OPTIONS,
  PAGE_SIZE_OPTIONS,
  SORT_BY_OPTIONS,
  validateAmountRange,
  VALIDATION_STATUS_OPTIONS,
  type ActiveFilterChip,
  type InvoiceFilterState,
} from "@/lib/invoiceListParams";
import { cn } from "@/lib/utils";
import type {
  DuplicateStatus,
  InvoiceSortBy,
  InvoiceStatus,
  SortDirection,
  ValidationStatus,
} from "@/types/api";

const ALL_VALUE = "__all__";
const SEARCH_DEBOUNCE_MS = 300;
const RANGE_DEBOUNCE_MS = 350;

function isCommitReadyDate(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const year = Number.parseInt(trimmed.slice(0, 4), 10);
  return year >= 1900 && year <= 2100;
}

export interface InvoiceFiltersBarProps {
  filters: InvoiceFilterState;
  validationError: string | null;
  onUpdateFilters: (
    patch: Partial<InvoiceFilterState>,
    options?: { resetPage?: boolean },
  ) => void;
  onClearFilters: () => void;
}

/**
 * Search, multi-filter, range-validation, sort & clear toolbar for S-02 & R-03.
 * Debounces free-text search (300 ms) while allowing instant Enter submit and Clear.
 */
export function InvoiceFiltersBar({
  filters,
  validationError,
  onUpdateFilters,
  onClearFilters,
}: InvoiceFiltersBarProps) {
  const [searchDraft, setSearchDraft] = React.useState(filters.q);
  const [draftDateFrom, setDraftDateFrom] = React.useState(filters.date_from);
  const [draftDateTo, setDraftDateTo] = React.useState(filters.date_to);
  const [draftMinAmount, setDraftMinAmount] = React.useState(filters.min_amount);
  const [draftMaxAmount, setDraftMaxAmount] = React.useState(filters.max_amount);
  const [showAdvanced, setShowAdvanced] = React.useState(() =>
    Boolean(
      filters.date_from ||
        filters.date_to ||
        filters.min_amount ||
        filters.max_amount ||
        filters.sort_by !== "created_at" ||
        filters.sort_dir !== "desc" ||
        filters.page_size !== 20,
    ),
  );

  // Sync drafts when external URL change, chip removal, or Clear Filters updates committed values.
  const [syncedQ, setSyncedQ] = React.useState(filters.q);
  if (filters.q !== syncedQ) {
    setSyncedQ(filters.q);
    setSearchDraft(filters.q);
  }
  const [syncedRange, setSyncedRange] = React.useState({
    date_from: filters.date_from,
    date_to: filters.date_to,
    min_amount: filters.min_amount,
    max_amount: filters.max_amount,
  });
  if (
    filters.date_from !== syncedRange.date_from ||
    filters.date_to !== syncedRange.date_to ||
    filters.min_amount !== syncedRange.min_amount ||
    filters.max_amount !== syncedRange.max_amount
  ) {
    setSyncedRange({
      date_from: filters.date_from,
      date_to: filters.date_to,
      min_amount: filters.min_amount,
      max_amount: filters.max_amount,
    });
    setDraftDateFrom(filters.date_from);
    setDraftDateTo(filters.date_to);
    setDraftMinAmount(filters.min_amount);
    setDraftMaxAmount(filters.max_amount);
  }

  // Keep latest update callback ref updated outside render so debounce timer stays stable.
  const updateRef = React.useRef(onUpdateFilters);
  const skipNextDebounceRef = React.useRef(false);
  const searchTimerRef = React.useRef<number | null>(null);
  const rangeTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    updateRef.current = onUpdateFilters;
  }, [onUpdateFilters]);

  React.useEffect(() => {
    if (skipNextDebounceRef.current) {
      if (!hasActiveInvoiceFilters(filters)) {
        skipNextDebounceRef.current = false;
      }
      return;
    }
    const trimmedDraft = searchDraft.trim();
    const trimmedCommitted = filters.q.trim();
    if (trimmedDraft === trimmedCommitted) {
      return;
    }
    const timer = window.setTimeout(() => {
      updateRef.current({ q: trimmedDraft }, { resetPage: true });
    }, SEARCH_DEBOUNCE_MS);
    searchTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (searchTimerRef.current === timer) searchTimerRef.current = null;
    };
  }, [searchDraft, filters]);

  const draftRangeError =
    validateDateRange(draftDateFrom, draftDateTo) ??
    validateAmountRange(draftMinAmount, draftMaxAmount);
  const displayedValidationError = draftRangeError ?? validationError;

  React.useEffect(() => {
    if (skipNextDebounceRef.current) {
      return;
    }
    if (draftRangeError !== null) {
      return;
    }
    if (!isCommitReadyDate(draftDateFrom) || !isCommitReadyDate(draftDateTo)) {
      return;
    }
    const cleanMin = draftMinAmount.trim();
    const cleanMax = draftMaxAmount.trim();
    if (
      draftDateFrom === filters.date_from &&
      draftDateTo === filters.date_to &&
      cleanMin === filters.min_amount &&
      cleanMax === filters.max_amount
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      updateRef.current(
        {
          date_from: draftDateFrom,
          date_to: draftDateTo,
          min_amount: cleanMin,
          max_amount: cleanMax,
        },
        { resetPage: true },
      );
    }, RANGE_DEBOUNCE_MS);
    rangeTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (rangeTimerRef.current === timer) rangeTimerRef.current = null;
    };
  }, [
    draftDateFrom,
    draftDateTo,
    draftMaxAmount,
    draftMinAmount,
    draftRangeError,
    filters,
  ]);

  const activeChips = React.useMemo(() => getActiveFilterChips(filters), [filters]);
  const hasFilters =
    hasActiveInvoiceFilters(filters) ||
    Boolean(searchDraft.trim() || draftDateFrom || draftDateTo || draftMinAmount.trim() || draftMaxAmount.trim());
  const advancedCount = [
    draftDateFrom || draftDateTo || filters.date_from || filters.date_to,
    draftMinAmount.trim() || draftMaxAmount.trim() || filters.min_amount || filters.max_amount,
    filters.sort_by !== "created_at" || filters.sort_dir !== "desc",
    filters.page_size !== 20,
  ].filter(Boolean).length;

  function flushRangeDraftsNow() {
    if (draftRangeError !== null) return;
    if (!isCommitReadyDate(draftDateFrom) || !isCommitReadyDate(draftDateTo)) return;
    const cleanMin = draftMinAmount.trim();
    const cleanMax = draftMaxAmount.trim();
    if (
      draftDateFrom !== filters.date_from ||
      draftDateTo !== filters.date_to ||
      cleanMin !== filters.min_amount ||
      cleanMax !== filters.max_amount
    ) {
      onUpdateFilters(
        {
          date_from: draftDateFrom,
          date_to: draftDateTo,
          min_amount: cleanMin,
          max_amount: cleanMax,
        },
        { resetPage: true },
      );
    }
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdateFilters({ q: searchDraft.trim() }, { resetPage: true });
  }

  function handleClearSearch() {
    setSearchDraft("");
    if (filters.q) {
      onUpdateFilters({ q: "" }, { resetPage: true });
    }
  }

  function handleClearAll() {
    if (hasActiveInvoiceFilters(filters)) {
      skipNextDebounceRef.current = true;
    }
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    if (rangeTimerRef.current !== null) {
      window.clearTimeout(rangeTimerRef.current);
      rangeTimerRef.current = null;
    }
    setSearchDraft("");
    setDraftDateFrom("");
    setDraftDateTo("");
    setDraftMinAmount("");
    setDraftMaxAmount("");
    onClearFilters();
  }

  function handleRemoveChip(key: ActiveFilterChip["key"]) {
    if (key === "flagged") {
      onUpdateFilters({ flagged: false }, { resetPage: true });
      return;
    }
    if (key === "q") {
      handleClearSearch();
      return;
    }
    if (key === "date_from") {
      setDraftDateFrom("");
      setDraftDateTo("");
      onUpdateFilters({ date_from: "", date_to: "" }, { resetPage: true });
      return;
    }
    if (key === "min_amount") {
      setDraftMinAmount("");
      setDraftMaxAmount("");
      onUpdateFilters({ min_amount: "", max_amount: "" }, { resetPage: true });
      return;
    }
    onUpdateFilters({ [key]: "" }, { resetPage: true });
  }

  const isAllQuickActive =
    !filters.flagged && !filters.status && !filters.validation_status && !filters.duplicate_status;
  const isPendingQuickActive =
    filters.status === "needs_review" && !filters.validation_status && !filters.duplicate_status;
  const isFlaggedQuickActive =
    !filters.status &&
    filters.validation_status === "failed" &&
    !filters.duplicate_status;

  return (
    <Card className="p-3.5 sm:p-4">
      <div className="space-y-3">
        {/* Primary row: Debounced Search + Dropdown Filters + Advanced / Clear */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center">
          <form
            onSubmit={handleSearchSubmit}
            className="relative min-w-0 flex-1 lg:min-w-[260px] lg:max-w-[340px]"
            role="search"
          >
            <Label htmlFor="invoice-search-input" className="sr-only">
              Search invoices by vendor, invoice number, PO number, or line item description
            </Label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <Input
              id="invoice-search-input"
              type="search"
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Search vendor, invoice #, PO #, or items..."
              className="bg-bg-subtle pr-8 pl-9 text-[13px]"
            />
            {searchDraft && (
              <IconButton
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Clear search query"
                onClick={handleClearSearch}
                className="absolute top-1/2 right-1 -translate-y-1/2 size-7 text-text-muted hover:text-text-primary"
              >
                <X className="size-3.5" />
              </IconButton>
            )}
          </form>

          {/* Desktop / Tablet inline filter dropdowns (matching S-02) */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <div className="min-w-[140px]">
              <Label htmlFor="filter-status" className="sr-only">
                Filter by lifecycle status
              </Label>
              <Select
                value={filters.status || ALL_VALUE}
                onValueChange={(value) =>
                  onUpdateFilters(
                    { status: value === ALL_VALUE ? "" : (value as InvoiceStatus) },
                    { resetPage: true },
                  )
                }
              >
                <SelectTrigger id="filter-status" aria-label="Status filter" className="h-9 text-[13px]">
                  <SelectValue placeholder="Status: All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>Status: All</SelectItem>
                  {INVOICE_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-[145px]">
              <Label htmlFor="filter-validation" className="sr-only">
                Filter by validation status
              </Label>
              <Select
                value={filters.validation_status || ALL_VALUE}
                onValueChange={(value) =>
                  onUpdateFilters(
                    {
                      validation_status:
                        value === ALL_VALUE ? "" : (value as ValidationStatus),
                    },
                    { resetPage: true },
                  )
                }
              >
                <SelectTrigger
                  id="filter-validation"
                  aria-label="Validation filter"
                  className="h-9 text-[13px]"
                >
                  <SelectValue placeholder="Validation: Any" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>Validation: Any</SelectItem>
                  {VALIDATION_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-[140px]">
              <Label htmlFor="filter-duplicate" className="sr-only">
                Filter by duplicate status
              </Label>
              <Select
                value={filters.duplicate_status || ALL_VALUE}
                onValueChange={(value) =>
                  onUpdateFilters(
                    {
                      duplicate_status:
                        value === ALL_VALUE ? "" : (value as DuplicateStatus),
                    },
                    { resetPage: true },
                  )
                }
              >
                <SelectTrigger
                  id="filter-duplicate"
                  aria-label="Duplicate filter"
                  className="h-9 text-[13px]"
                >
                  <SelectValue placeholder="Duplicate: Any" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>Duplicate: Any</SelectItem>
                  {DUPLICATE_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-[130px]">
              <Label htmlFor="filter-currency" className="sr-only">
                Filter by currency
              </Label>
              <Select
                value={filters.currency || ALL_VALUE}
                onValueChange={(value) =>
                  onUpdateFilters(
                    { currency: value === ALL_VALUE ? "" : value },
                    { resetPage: true },
                  )
                }
              >
                <SelectTrigger
                  id="filter-currency"
                  aria-label="Currency filter"
                  className="h-9 text-[13px]"
                >
                  <SelectValue placeholder="Currency: All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>Currency: All</SelectItem>
                  {CURRENCY_FILTER_OPTIONS.map((code) => (
                    <SelectItem key={code} value={code}>
                      {code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={showAdvanced}
              aria-controls="invoice-advanced-filters"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className={cn(
                "h-9 gap-1.5 text-[12px]",
                showAdvanced && "border-brand-primary bg-brand-soft-bg text-brand-primary",
              )}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              <span>More Filters</span>
              {advancedCount > 0 && (
                <Badge variant="info" className="px-1.5 py-0 text-[10px]">
                  {advancedCount}
                </Badge>
              )}
            </Button>

            {hasFilters && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleClearAll}
                className="h-9 gap-1 text-[12px] text-text-secondary hover:text-text-primary"
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Clear Filters</span>
              </Button>
            )}
          </div>
        </div>

        {/* Mobile Quick Filter Pills (Figma R-03) */}
        <div className="flex flex-wrap items-center gap-1.5 sm:hidden" aria-label="Quick status presets">
          <button
            type="button"
            onClick={() =>
              onUpdateFilters(
                { status: "", validation_status: "", duplicate_status: "" },
                { resetPage: true },
              )
            }
            className={cn(
              "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
              isAllQuickActive
                ? "border-brand-primary bg-brand-primary text-text-inverse"
                : "border-border-default bg-bg-surface text-text-secondary hover:bg-bg-subtle",
            )}
          >
            All
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateFilters(
                { status: "needs_review", validation_status: "", duplicate_status: "" },
                { resetPage: true },
              )
            }
            className={cn(
              "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
              isPendingQuickActive
                ? "border-brand-primary bg-brand-primary text-text-inverse"
                : "border-border-default bg-bg-surface text-text-secondary hover:bg-bg-subtle",
            )}
          >
            Pending Review
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateFilters(
                { status: "", validation_status: "failed", duplicate_status: "" },
                { resetPage: true },
              )
            }
            className={cn(
              "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
              isFlaggedQuickActive
                ? "border-brand-primary bg-brand-primary text-text-inverse"
                : "border-border-default bg-bg-surface text-text-secondary hover:bg-bg-subtle",
            )}
          >
            Flagged Math
          </button>
        </div>

        {/* Collapsible Advanced Filters: Date range, Amount range, Sort & Page Size */}
        {showAdvanced && (
          <div
            id="invoice-advanced-filters"
            className="grid grid-cols-1 gap-3 border-t border-border-default pt-3 sm:grid-cols-2 lg:grid-cols-6"
          >
            <div>
              <Label htmlFor="filter-date-from" className="mb-1 block text-[11px] font-medium text-text-secondary">
                Invoice Date From
              </Label>
              <Input
                id="filter-date-from"
                type="date"
                value={draftDateFrom}
                aria-invalid={Boolean(displayedValidationError && draftDateFrom && draftDateTo)}
                onChange={(e) => setDraftDateFrom(e.target.value)}
                onBlur={flushRangeDraftsNow}
                className="h-9 text-[13px]"
              />
            </div>

            <div>
              <Label htmlFor="filter-date-to" className="mb-1 block text-[11px] font-medium text-text-secondary">
                Invoice Date To
              </Label>
              <Input
                id="filter-date-to"
                type="date"
                value={draftDateTo}
                aria-invalid={Boolean(displayedValidationError && draftDateFrom && draftDateTo)}
                onChange={(e) => setDraftDateTo(e.target.value)}
                onBlur={flushRangeDraftsNow}
                className="h-9 text-[13px]"
              />
            </div>

            <div>
              <Label htmlFor="filter-min-amount" className="mb-1 block text-[11px] font-medium text-text-secondary">
                Min Amount
              </Label>
              <Input
                id="filter-min-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={draftMinAmount}
                aria-invalid={Boolean(displayedValidationError && draftMinAmount)}
                onChange={(e) => setDraftMinAmount(e.target.value)}
                onBlur={flushRangeDraftsNow}
                className="font-mono-tabular h-9 text-[13px]"
              />
            </div>

            <div>
              <Label htmlFor="filter-max-amount" className="mb-1 block text-[11px] font-medium text-text-secondary">
                Max Amount
              </Label>
              <Input
                id="filter-max-amount"
                type="text"
                inputMode="decimal"
                placeholder="10000.00"
                value={draftMaxAmount}
                aria-invalid={Boolean(displayedValidationError && draftMaxAmount)}
                onChange={(e) => setDraftMaxAmount(e.target.value)}
                onBlur={flushRangeDraftsNow}
                className="font-mono-tabular h-9 text-[13px]"
              />
            </div>

            <div>
              <Label htmlFor="filter-sort-by" className="mb-1 block text-[11px] font-medium text-text-secondary">
                Sort Field
              </Label>
              <Select
                value={filters.sort_by}
                onValueChange={(value) =>
                  onUpdateFilters({ sort_by: value as InvoiceSortBy }, { resetPage: true })
                }
              >
                <SelectTrigger id="filter-sort-by" aria-label="Sort field" className="h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_BY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="filter-sort-dir" className="mb-1 block text-[11px] font-medium text-text-secondary">
                  Order
                </Label>
                <Select
                  value={filters.sort_dir}
                  onValueChange={(value) =>
                    onUpdateFilters({ sort_dir: value as SortDirection }, { resetPage: true })
                  }
                >
                  <SelectTrigger id="filter-sort-dir" aria-label="Sort direction" className="h-9 text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">Desc</SelectItem>
                    <SelectItem value="asc">Asc</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="filter-page-size" className="mb-1 block text-[11px] font-medium text-text-secondary">
                  Per Page
                </Label>
                <Select
                  value={String(filters.page_size)}
                  onValueChange={(value) =>
                    onUpdateFilters(
                      { page_size: Number.parseInt(value, 10) || 20 },
                      { resetPage: true },
                    )
                  }
                >
                  <SelectTrigger id="filter-page-size" aria-label="Rows per page" className="h-9 text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((sz) => (
                      <SelectItem key={sz} value={String(sz)}>
                        {sz}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}

        {/* Inline range validation alert */}
        {displayedValidationError && (
          <p
            role="alert"
            className="rounded-[var(--radius-sm)] border border-status-danger-border bg-status-danger-bg px-3 py-1.5 text-[12px] font-medium text-status-danger-fg"
          >
            {displayedValidationError}
          </p>
        )}

        {/* Active filter chips summary */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-border-default pt-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary">
              <Filter className="size-3" aria-hidden="true" />
              Active:
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => handleRemoveChip(chip.key)}
                className="inline-flex items-center gap-1 rounded-full border border-brand-soft-border bg-brand-soft-bg px-2.5 py-0.5 text-[11px] font-medium text-status-info-fg transition-colors hover:bg-brand-soft-border/40"
              >
                <span>{chip.label}</span>
                <X className="size-3" aria-hidden="true" />
                <span className="sr-only">Remove {chip.label} filter</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
