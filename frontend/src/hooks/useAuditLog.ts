import * as React from "react";

import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import {
  DEFAULT_AUDIT_PAGE_SIZE,
  getAuditFilterValidationError,
  hasActiveAuditFilters,
  toAuditListQuery,
  type AuditFilterState,
} from "@/lib/auditLog";
import {
  applyDemoSandboxToAuditEvents,
  hasActiveDemoSandboxMutations,
} from "@/lib/demoSandboxInvoices";
import { workspaceCache } from "@/lib/workspaceCache";
import { listAuditEvents } from "@/services/auditApi";
import type {
  AuditEventResponse,
  AuditListQuery,
  GlobalAuditEventListResponse,
  PaginationMeta,
  WorkspaceMode,
} from "@/types/api";

interface CachedAuditListPayload {
  mode: WorkspaceMode;
  response: GlobalAuditEventListResponse;
}

interface SettledRequestState {
  signature: string;
  error: ApiClientError | Error | null;
}

interface ForcedRefreshTarget {
  key: string;
  nonce: number;
}

export interface UseAuditLogResult {
  items: AuditEventResponse[];
  pagination: PaginationMeta;
  isLoading: boolean;
  isRefreshing: boolean;
  isSlowWake: boolean;
  error: ApiClientError | Error | null;
  hasActiveFilters: boolean;
  filterValidationError: string | null;
  refetch: () => void;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  page_size: DEFAULT_AUDIT_PAGE_SIZE,
  total_items: 0,
  total_pages: 1,
};

function buildAuditCacheKey(
  mode: WorkspaceMode,
  userId: string | null,
  resetVersion: number,
  query: AuditListQuery,
  sandboxOverlayActive: boolean,
): string {
  const scopePrefix =
    mode === "user" && userId ? `user:${userId}:audit` : `demo:audit:v${resetVersion}`;

  if (mode === "demo" && sandboxOverlayActive) {
    return `${scopePrefix}:sandbox-base`;
  }

  return `${scopePrefix}:${JSON.stringify({
    q: query.q ?? "",
    event_type: query.event_type ?? "",
    actor_type: query.actor_type ?? "",
    invoice_id: query.invoice_id ?? "",
    date_from: query.date_from ?? "",
    date_to: query.date_to ?? "",
    page: query.page ?? 1,
    page_size: query.page_size ?? DEFAULT_AUDIT_PAGE_SIZE,
  })}`;
}

/**
 * Fetches workspace-isolated global audit events (`/api/v1/audit-events` or `/api/v1/demo/audit-events`)
 * with AbortController cancellation, stale response guards, date-range checks, and DemoSandbox merging.
 */
export function useAuditLog(filters: AuditFilterState): UseAuditLogResult {
  const { mode, user, isInitializing } = useAuth();
  const { resetVersion } = useDemoSandbox();

  const filterValidationError = getAuditFilterValidationError(filters);
  const query = React.useMemo(() => toAuditListQuery(filters), [filters]);
  const sandboxOverlayActive = mode === "demo" && hasActiveDemoSandboxMutations();

  const cacheKey = React.useMemo(
    () => buildAuditCacheKey(mode, user?.id ?? null, resetVersion, query, sandboxOverlayActive),
    [mode, user?.id, resetVersion, query, sandboxOverlayActive],
  );

  const subscribeCache = React.useCallback(
    (listener: () => void) => workspaceCache.subscribe(listener),
    [],
  );
  const cachedEntry = React.useSyncExternalStore(
    subscribeCache,
    () => workspaceCache.get<CachedAuditListPayload>(cacheKey) ?? null,
    () => null,
  );

  const [lastValidPayload, setLastValidPayload] = React.useState<{
    mode: WorkspaceMode;
    userId: string | null;
    response: GlobalAuditEventListResponse;
  } | null>(null);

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

    const apiQuery: AuditListQuery =
      mode === "demo" && sandboxOverlayActive ? { page: 1, page_size: 100 } : query;

    void listAuditEvents(mode, apiQuery, {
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
        const payload: CachedAuditListPayload = { mode, response };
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
          err instanceof Error ? err : new Error("Failed to load audit events.");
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

  const effectiveResponse = React.useMemo<GlobalAuditEventListResponse | null>(() => {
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
      return applyDemoSandboxToAuditEvents(source, query);
    }
    return source;
  }, [activeUserId, cachedEntry, lastValidPayload, mode, query, sandboxOverlayActive]);

  const currentError =
    settledState?.signature === activeSignature ? settledState.error : null;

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
    hasActiveFilters: hasActiveAuditFilters(filters),
    filterValidationError,
    refetch,
  };
}
