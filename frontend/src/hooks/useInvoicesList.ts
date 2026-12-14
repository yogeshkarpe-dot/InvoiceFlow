import * as React from "react";

import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import {
  applyDemoSandboxToInvoiceList,
  hasActiveDemoSandboxMutations,
  recordDemoSandboxDeletion,
} from "@/lib/demoSandboxInvoices";
import {
  getInvoiceFilterValidationError,
  hasActiveInvoiceFilters,
  toInvoiceListQuery,
  type InvoiceFilterState,
} from "@/lib/invoiceListParams";
import { workspaceCache } from "@/lib/workspaceCache";
import { deleteInvoice, listInvoices } from "@/services/invoicesApi";
import type {
  InvoiceListQuery,
  InvoiceListResponse,
  InvoiceSummaryItem,
  PaginationMeta,
  WorkspaceMode,
} from "@/types/api";

interface CachedInvoiceListPayload {
  mode: WorkspaceMode;
  response: InvoiceListResponse;
}

interface SettledRequestState {
  signature: string;
  error: ApiClientError | Error | null;
}

interface ForcedRefreshTarget {
  key: string;
  nonce: number;
}

export interface UseInvoicesListResult {
  items: InvoiceSummaryItem[];
  pagination: PaginationMeta;
  isLoading: boolean;
  isRefreshing: boolean;
  isSlowWake: boolean;
  error: ApiClientError | Error | null;
  hasActiveFilters: boolean;
  filterValidationError: string | null;
  refetch: () => void;
  deleteInvoiceItem: (invoice: InvoiceSummaryItem) => Promise<void>;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  page_size: 20,
  total_items: 0,
  total_pages: 1,
};

function buildCacheKey(
  mode: WorkspaceMode,
  userId: string | null,
  resetVersion: number,
  query: InvoiceListQuery,
  sandboxOverlayActive: boolean,
): string {
  const scopePrefix =
    mode === "user" && userId ? `user:${userId}:invoices` : `demo:invoices:v${resetVersion}`;

  if (mode === "demo" && sandboxOverlayActive) {
    return `${scopePrefix}:sandbox-base`;
  }

  return `${scopePrefix}:${JSON.stringify({
    flagged: query.flagged ?? false,
    q: query.q ?? "",
    status: query.status ?? "",
    validation_status: query.validation_status ?? "",
    duplicate_status: query.duplicate_status ?? "",
    currency: query.currency ?? "",
    date_from: query.date_from ?? "",
    date_to: query.date_to ?? "",
    min_amount: query.min_amount ?? "",
    max_amount: query.max_amount ?? "",
    sort_by: query.sort_by ?? "created_at",
    sort_dir: query.sort_dir ?? "desc",
    page: query.page ?? 1,
    page_size: query.page_size ?? 20,
  })}`;
}

export function invalidateWorkspaceInvoiceCaches(
  mode: WorkspaceMode,
  userId: string | null,
): void {
  if (mode === "user" && userId) {
    workspaceCache.invalidatePrefix(`user:${userId}:invoices:`);
    workspaceCache.invalidatePrefix(`user:${userId}:dashboard:`);
    workspaceCache.invalidatePrefix(`user:${userId}:audit:`);
    return;
  }
  workspaceCache.invalidatePrefix("demo:");
}

/**
 * Fetches paginated, searchable, filterable, sortable workspace invoices with:
 * - Strict workspace isolation (user:<id>:invoices vs demo:invoices:v<n>)
 * - AbortController cancellation of obsolete requests
 * - Stale response guard so slow responses never overwrite newer queries
 * - Cache invalidation on deletion across both Invoice History and Dashboard
 */
export function useInvoicesList(filters: InvoiceFilterState): UseInvoicesListResult {
  const { mode, user, isInitializing } = useAuth();
  const { resetVersion } = useDemoSandbox();

  const filterValidationError = getInvoiceFilterValidationError(filters);
  const query = React.useMemo(() => toInvoiceListQuery(filters), [filters]);
  const sandboxOverlayActive = mode === "demo" && hasActiveDemoSandboxMutations();

  const cacheKey = React.useMemo(
    () => buildCacheKey(mode, user?.id ?? null, resetVersion, query, sandboxOverlayActive),
    [mode, user?.id, resetVersion, query, sandboxOverlayActive],
  );

  const subscribeCache = React.useCallback(
    (listener: () => void) => workspaceCache.subscribe(listener),
    [],
  );
  const cachedEntry = React.useSyncExternalStore(
    subscribeCache,
    () => workspaceCache.get<CachedInvoiceListPayload>(cacheKey) ?? null,
    () => null,
  );

  const [lastValidPayload, setLastValidPayload] = React.useState<{
    mode: WorkspaceMode;
    userId: string | null;
    response: InvoiceListResponse;
  } | null>(null);

  // Clear local fallback snapshot immediately when workspace identity changes.
  const activeUserId = mode === "user" ? (user?.id ?? null) : null;
  if (
    lastValidPayload !== null &&
    (lastValidPayload.mode !== mode || lastValidPayload.userId !== activeUserId)
  ) {
    setLastValidPayload(null);
  }

  const [forcedTarget, setForcedTarget] = React.useState<ForcedRefreshTarget | null>(null);
  const [settledState, setSettledState] = React.useState<SettledRequestState | null>(null);
  const [slowSignature, setSlowSignature] = React.useState<string | null>(null);

  const inFlightSignatureRef = React.useRef<string | null>(null);
  const latestSignatureRef = React.useRef<string>("");
  const nextNonceRef = React.useRef(1);

  const canQuery =
    !isInitializing &&
    filterValidationError === null &&
    (mode === "demo" || user !== null);

  const isForced = forcedTarget !== null && forcedTarget.key === cacheKey;
  const activeNonce = isForced ? forcedTarget.nonce : 0;
  const activeSignature = `${cacheKey}#${activeNonce}`;

  React.useEffect(() => {
    latestSignatureRef.current = activeSignature;
  }, [activeSignature]);

  const isErrorSettledForActive =
    settledState?.signature === activeSignature && settledState.error !== null;
  const needsFetch =
    canQuery && !isErrorSettledForActive && (cachedEntry === null || isForced);

  const refetch = React.useCallback(() => {
    const nonce = nextNonceRef.current++;
    setForcedTarget({ key: cacheKey, nonce });
  }, [cacheKey]);

  React.useEffect(() => {
    if (!needsFetch) {
      return;
    }
    if (inFlightSignatureRef.current === activeSignature) {
      return;
    }
    inFlightSignatureRef.current = activeSignature;

    const controller = new AbortController();
    let active = true;

    const apiQuery: InvoiceListQuery =
      mode === "demo" && sandboxOverlayActive
        ? { page: 1, page_size: 100, sort_by: "created_at", sort_dir: "desc" }
        : query;

    void listInvoices(mode, apiQuery, {
      signal: controller.signal,
      onSlowRequest: () => {
        if (active && latestSignatureRef.current === activeSignature) {
          setSlowSignature(activeSignature);
        }
      },
    })
      .then((response) => {
        if (!active || latestSignatureRef.current !== activeSignature) {
          return;
        }
        const payload: CachedInvoiceListPayload = { mode, response };
        workspaceCache.set(cacheKey, payload);
        setLastValidPayload({
          mode,
          userId: mode === "user" ? (user?.id ?? null) : null,
          response,
        });
        setSettledState({ signature: activeSignature, error: null });
        setForcedTarget((prev) =>
          prev?.key === cacheKey && prev?.nonce === activeNonce ? null : prev,
        );
        setSlowSignature((prev) => (prev === activeSignature ? null : prev));
      })
      .catch((err: unknown) => {
        if (!active || latestSignatureRef.current !== activeSignature) {
          return;
        }
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") {
          return;
        }
        const normalizedError =
          err instanceof Error ? err : new Error("Failed to load invoice records.");
        setSettledState({ signature: activeSignature, error: normalizedError });
        setForcedTarget((prev) =>
          prev?.key === cacheKey && prev?.nonce === activeNonce ? null : prev,
        );
        setSlowSignature((prev) => (prev === activeSignature ? null : prev));
      })
      .finally(() => {
        if (inFlightSignatureRef.current === activeSignature) {
          inFlightSignatureRef.current = null;
        }
      });

    return () => {
      active = false;
      controller.abort();
      if (inFlightSignatureRef.current === activeSignature) {
        inFlightSignatureRef.current = null;
      }
    };
  }, [
    activeNonce,
    activeSignature,
    cacheKey,
    mode,
    needsFetch,
    query,
    sandboxOverlayActive,
    user?.id,
  ]);

  const effectiveResponse = React.useMemo<InvoiceListResponse | null>(() => {
    const source =
      cachedEntry && cachedEntry.mode === mode
        ? cachedEntry.response
        : lastValidPayload &&
            lastValidPayload.mode === mode &&
            lastValidPayload.userId === activeUserId
          ? lastValidPayload.response
          : null;

    if (!source) {
      return null;
    }
    if (mode === "demo" && sandboxOverlayActive) {
      return applyDemoSandboxToInvoiceList(source, query);
    }
    return source;
  }, [activeUserId, cachedEntry, lastValidPayload, mode, query, sandboxOverlayActive]);

  const currentError =
    settledState?.signature === activeSignature ? settledState.error : null;

  const deleteInvoiceItem = React.useCallback(
    async (invoice: InvoiceSummaryItem) => {
      if (mode === "demo") {
        recordDemoSandboxDeletion(invoice.id, invoice);
        setLastValidPayload(null);
        invalidateWorkspaceInvoiceCaches("demo", null);
        return;
      }
      await deleteInvoice(invoice.id);
      setLastValidPayload(null);
      invalidateWorkspaceInvoiceCaches("user", user?.id ?? null);
    },
    [mode, user?.id],
  );

  return {
    items: effectiveResponse?.items ?? [],
    pagination: effectiveResponse?.pagination ?? {
      ...DEFAULT_PAGINATION,
      page: filters.page,
      page_size: filters.page_size,
    },
    isLoading:
      isInitializing ||
      (needsFetch && effectiveResponse === null && currentError === null),
    isRefreshing: needsFetch && effectiveResponse !== null,
    isSlowWake: needsFetch && slowSignature === activeSignature,
    error: currentError,
    hasActiveFilters: hasActiveInvoiceFilters(filters),
    filterValidationError,
    refetch,
    deleteInvoiceItem,
  };
}
