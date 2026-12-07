import * as React from "react";
import { Clock, FileText, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { AuditEventCard } from "@/components/audit/AuditEventCard";
import { ColdStartWakeNotice } from "@/components/dashboard/DashboardStates";
import { useShellHeader } from "@/components/layout/shell-context";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pagination } from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { useAuditLog } from "@/hooks/useAuditLog";
import { ApiClientError } from "@/lib/api";
import {
  AUDIT_ACTOR_TYPE_OPTIONS,
  AUDIT_EVENT_TYPE_OPTIONS,
  AUDIT_PAGE_SIZE_OPTIONS,
  DEFAULT_AUDIT_FILTER_STATE,
  parseAuditFilterParams,
  serializeAuditFilterParams,
  type AuditFilterState,
} from "@/lib/auditLog";

const ALL_VALUE = "__all__";
const SEARCH_DEBOUNCE_MS = 300;
const DATE_DEBOUNCE_MS = 350;

function isCommitReadyDate(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const year = Number.parseInt(trimmed.slice(0, 4), 10);
  return year >= 1900 && year <= 2100;
}

function AuditLogSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Loading audit log" className="p-4 space-y-2.5">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle/60 p-3.5 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-5 w-20 rounded-sm" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-3.5 w-44" />
          </div>
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </Card>
  );
}

/**
 * S-05: Global Audit Log (/audit).
 * Chronological workspace-isolated compliance & state-transition log with server-side search,
 * event/actor/date filters, structured field diffs, DemoSandbox parity, and pagination.
 */
export function AuditLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { mode } = useAuth();
  const { resetDemoSandbox } = useDemoSandbox();
  const { setHeaderMeta } = useShellHeader();

  React.useEffect(() => {
    setHeaderMeta({
      title: "Ledger Audit Trail",
      breadcrumbs: [{ label: "Dashboard", to: "/" }, { label: "Audit Log" }],
    });
  }, [setHeaderMeta]);

  const filters = React.useMemo(
    () => parseAuditFilterParams(searchParams),
    [searchParams],
  );

  const [searchDraft, setSearchDraft] = React.useState(filters.q);
  const [draftDateFrom, setDraftDateFrom] = React.useState(filters.date_from);
  const [draftDateTo, setDraftDateTo] = React.useState(filters.date_to);

  const [syncedQ, setSyncedQ] = React.useState(filters.q);
  if (filters.q !== syncedQ) {
    setSyncedQ(filters.q);
    setSearchDraft(filters.q);
  }
  const [syncedDates, setSyncedDates] = React.useState({
    date_from: filters.date_from,
    date_to: filters.date_to,
  });
  if (
    filters.date_from !== syncedDates.date_from ||
    filters.date_to !== syncedDates.date_to
  ) {
    setSyncedDates({
      date_from: filters.date_from,
      date_to: filters.date_to,
    });
    setDraftDateFrom(filters.date_from);
    setDraftDateTo(filters.date_to);
  }

  const updateFilters = React.useCallback(
    (patch: Partial<AuditFilterState>, options?: { resetPage?: boolean }) => {
      setSearchParams(
        (prev) => {
          const current = parseAuditFilterParams(prev);
          const next: AuditFilterState = {
            ...current,
            ...patch,
            page: options?.resetPage ? 1 : (patch.page ?? current.page),
          };
          return serializeAuditFilterParams(next);
        },
        { replace: false },
      );
    },
    [setSearchParams],
  );

  const skipNextDebounceRef = React.useRef(false);
  const searchTimerRef = React.useRef<number | null>(null);
  const dateTimerRef = React.useRef<number | null>(null);

  const clearFilters = React.useCallback(() => {
    if (
      filters.q ||
      filters.event_type ||
      filters.actor_type ||
      filters.invoice_id ||
      filters.date_from ||
      filters.date_to
    ) {
      skipNextDebounceRef.current = true;
    }
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    if (dateTimerRef.current !== null) {
      window.clearTimeout(dateTimerRef.current);
      dateTimerRef.current = null;
    }
    setSearchDraft("");
    setDraftDateFrom("");
    setDraftDateTo("");
    setSearchParams(serializeAuditFilterParams(DEFAULT_AUDIT_FILTER_STATE), {
      replace: false,
    });
  }, [filters, setSearchParams]);

  // 300ms debounced free-text search matching invoice #, UUID, vendor, actor, or summary.
  React.useEffect(() => {
    if (skipNextDebounceRef.current) {
      if (!filters.q && !filters.date_from && !filters.date_to) {
        skipNextDebounceRef.current = false;
      }
      return;
    }
    const trimmedDraft = searchDraft.trim();
    if (trimmedDraft === filters.q.trim()) {
      return;
    }
    const timer = window.setTimeout(() => {
      updateFilters({ q: searchDraft }, { resetPage: true });
    }, SEARCH_DEBOUNCE_MS);
    searchTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (searchTimerRef.current === timer) searchTimerRef.current = null;
    };
  }, [filters.date_from, filters.date_to, filters.q, searchDraft, updateFilters]);

  // 350ms debounced date bounds once complete YYYY-MM-DD strings are entered.
  React.useEffect(() => {
    if (skipNextDebounceRef.current) {
      return;
    }
    if (draftDateFrom === filters.date_from && draftDateTo === filters.date_to) {
      return;
    }
    if (!isCommitReadyDate(draftDateFrom) || !isCommitReadyDate(draftDateTo)) {
      return;
    }
    const timer = window.setTimeout(() => {
      updateFilters(
        { date_from: draftDateFrom, date_to: draftDateTo },
        { resetPage: true },
      );
    }, DATE_DEBOUNCE_MS);
    dateTimerRef.current = timer;
    return () => {
      window.clearTimeout(timer);
      if (dateTimerRef.current === timer) dateTimerRef.current = null;
    };
  }, [draftDateFrom, draftDateTo, filters.date_from, filters.date_to, updateFilters]);

  const {
    items,
    pagination,
    isLoading,
    isRefreshing,
    isSlowWake,
    error,
    hasActiveFilters,
    filterValidationError,
    refetch,
  } = useAuditLog(filters);

  const isClampingOutOfRangePage =
    !isLoading &&
    !error &&
    pagination.total_items > 0 &&
    filters.page > pagination.total_pages;

  React.useEffect(() => {
    if (isClampingOutOfRangePage) {
      updateFilters({ page: pagination.total_pages });
    }
  }, [isClampingOutOfRangePage, pagination.total_pages, updateFilters]);

  return (
    <div className="space-y-5">
      {/* Section Header matching Figma S-05 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[20px] leading-[28px] font-semibold tracking-[-0.02em] text-text-primary sm:text-[22px] sm:leading-[30px]">
              Append-Only Immutable Compliance &amp; State Transition Log
            </h1>
            <Badge variant={mode === "demo" ? "warning" : "info"}>
              {mode === "demo" ? "Synthetic Data" : "Private Workspace"}
            </Badge>
          </div>
          <p className="mt-1 text-[13px] leading-[18px] text-text-secondary">
            {mode === "demo"
              ? "Inspect seeded synthetic invoice compliance events merged live with your browser sandbox mutations."
              : "Chronological ledger-level trail of uploads, edits, deterministic validations, duplicate overrides, approvals, rejections, and deletions."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {!isLoading && !error && (
            <Badge
              variant="outline"
              shape="square"
              className="font-mono-tabular px-2.5 py-1 text-text-secondary"
            >
              <Clock className="size-3.5 text-text-muted" aria-hidden="true" />
              <span>
                {pagination.total_items} event
                {pagination.total_items === 1 ? "" : "s"}
              </span>
            </Badge>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={refetch}
            disabled={isLoading || isRefreshing || filterValidationError !== null}
            aria-label="Refresh audit log"
          >
            <RefreshCw
              className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Figma S-05 Filter Toolbar Card */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-end gap-3">
          {/* Search Input */}
          <div className="min-w-[220px] flex-[2_1_240px] space-y-1">
            <Label htmlFor="audit-search-input" className="text-[11px] uppercase tracking-[0.04em] text-text-muted">
              Search Reference
            </Label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-2.5 size-3.5 text-text-muted"
                aria-hidden="true"
              />
              <Input
                id="audit-search-input"
                type="search"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    updateFilters({ q: searchDraft }, { resetPage: true });
                  }
                }}
                placeholder="Search Invoice UUID / # / vendor..."
                aria-label="Search audit events"
                className="pl-8 pr-8"
              />
              {searchDraft && (
                <IconButton
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Clear search query"
                  onClick={() => {
                    setSearchDraft("");
                    updateFilters({ q: "" }, { resetPage: true });
                  }}
                  className="absolute right-1 size-6"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </IconButton>
              )}
            </div>
          </div>

          {/* Event Type Select */}
          <div className="w-full sm:w-[188px] space-y-1">
            <Label htmlFor="audit-event-type-select" className="text-[11px] uppercase tracking-[0.04em] text-text-muted">
              Event Type
            </Label>
            <Select
              value={filters.event_type || ALL_VALUE}
              onValueChange={(nextVal) =>
                updateFilters(
                  { event_type: nextVal === ALL_VALUE ? "" : nextVal },
                  { resetPage: true },
                )
              }
            >
              <SelectTrigger id="audit-event-type-select" aria-label="Filter by event type">
                <SelectValue placeholder="All Events" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Event Type: All</SelectItem>
                {AUDIT_EVENT_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Actor Select */}
          <div className="w-full sm:w-[155px] space-y-1">
            <Label htmlFor="audit-actor-select" className="text-[11px] uppercase tracking-[0.04em] text-text-muted">
              Actor
            </Label>
            <Select
              value={filters.actor_type || ALL_VALUE}
              onValueChange={(nextVal) =>
                updateFilters(
                  { actor_type: nextVal === ALL_VALUE ? "" : nextVal },
                  { resetPage: true },
                )
              }
            >
              <SelectTrigger id="audit-actor-select" aria-label="Filter by actor">
                <SelectValue placeholder="All Actors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_VALUE}>Actor: All</SelectItem>
                {AUDIT_ACTOR_TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Range */}
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-end">
            <div className="w-full sm:w-[150px] space-y-1">
              <Label htmlFor="audit-date-from" className="text-[11px] uppercase tracking-[0.04em] text-text-muted">
                From
              </Label>
              <Input
                id="audit-date-from"
                type="date"
                value={draftDateFrom}
                onChange={(e) => setDraftDateFrom(e.target.value)}
                aria-label="Audit start date"
              />
            </div>
            <div className="w-full sm:w-[150px] space-y-1">
              <Label htmlFor="audit-date-to" className="text-[11px] uppercase tracking-[0.04em] text-text-muted">
                To
              </Label>
              <Input
                id="audit-date-to"
                type="date"
                value={draftDateTo}
                onChange={(e) => setDraftDateTo(e.target.value)}
                aria-label="Audit end date"
              />
            </div>
          </div>
        </div>

        {(hasActiveFilters || filters.invoice_id) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-text-secondary">
              {filters.invoice_id && (
                <Badge variant="info" shape="square" className="font-mono-tabular text-[11px]">
                  Invoice ID: {filters.invoice_id}
                </Badge>
              )}
              {filters.event_type && (
                <Badge variant="outline" shape="square" className="text-[11px]">
                  Type: {filters.event_type}
                </Badge>
              )}
              {filters.actor_type && (
                <Badge variant="outline" shape="square" className="text-[11px]">
                  Actor: {filters.actor_type}
                </Badge>
              )}
              {(filters.date_from || filters.date_to) && (
                <Badge variant="outline" shape="square" className="font-mono-tabular text-[11px]">
                  {filters.date_from || "..."} → {filters.date_to || "..."}
                </Badge>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearFilters}
              className="gap-1.5 text-text-secondary"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          </div>
        )}

        {filterValidationError && (
          <Alert variant="destructive" className="mt-3">
            <AlertTitle>Invalid date range</AlertTitle>
            <AlertDescription>{filterValidationError}</AlertDescription>
          </Alert>
        )}
      </Card>

      {/* Cold-Start Non-Blocking Wake Notice (>2.5s) */}
      {isSlowWake && <ColdStartWakeNotice />}

      {/* API Error State */}
      {error && (
        <ErrorState
          title="Unable to load audit log"
          message={
            error instanceof ApiClientError
              ? error.message
              : "Could not load audit events right now. Please try again."
          }
          errorCode={error instanceof ApiClientError ? error.code : undefined}
          onRetry={refetch}
        />
      )}

      {/* Initial Loading Skeleton -> Empty State -> Chronological Feed & Pagination */}
      {!error && (isLoading || isClampingOutOfRangePage) ? (
        <AuditLogSkeleton />
      ) : !error && items.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            title="No audit events match your filters"
            description="Try clearing the event type, actor, date range, or search reference to view all workspace audit history."
            action={
              <Button type="button" variant="default" onClick={clearFilters}>
                <RotateCcw className="size-4" aria-hidden="true" />
                <span>Reset Filters</span>
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="No audit events recorded yet"
            description={
              mode === "demo"
                ? "Synthetic demo events were cleared in this browser session. Reset the demo sandbox or explore invoices to generate new events."
                : "Upload, edit, validate, or review an invoice to populate your immutable compliance audit log."
            }
            action={
              mode === "demo" ? (
                <Button type="button" variant="default" onClick={resetDemoSandbox}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  <span>Reset Demo</span>
                </Button>
              ) : (
                <Button asChild type="button" variant="default">
                  <Link to="/invoices">
                    <FileText className="size-4" aria-hidden="true" />
                    <span>Go to Invoices</span>
                  </Link>
                </Button>
              )
            }
          />
        )
      ) : !error ? (
        <Card className="overflow-hidden">
          <div className="space-y-2.5 p-4" data-testid="global-audit-list">
            {items.map((ev) => (
              <AuditEventCard key={ev.id} event={ev} showInvoiceLink />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default bg-bg-surface px-4 py-1">
            <div className="flex items-center gap-2 py-1.5 text-[12px] text-text-secondary">
              <span>Per page</span>
              <Select
                value={String(filters.page_size)}
                onValueChange={(nextVal) =>
                  updateFilters(
                    { page_size: Number.parseInt(nextVal, 10) || 30 },
                    { resetPage: true },
                  )
                }
              >
                <SelectTrigger className="h-8 w-[76px]" aria-label="Events per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIT_PAGE_SIZE_OPTIONS.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Pagination
              page={pagination.page}
              pageSize={pagination.page_size}
              totalItems={pagination.total_items}
              totalPages={pagination.total_pages}
              onPageChange={(nextPage) => updateFilters({ page: nextPage })}
              className="border-t-0 px-0"
            />
          </div>
        </Card>
      ) : null}
    </div>
  );
}
