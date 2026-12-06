import * as React from "react";

import { useAuth } from "@/contexts/auth-context";
import { useDemoSandbox } from "@/contexts/demo-sandbox-context";
import { ApiClientError } from "@/lib/api";
import { applyDemoSandboxToDashboard } from "@/lib/demoSandboxDashboard";
import { workspaceCache } from "@/lib/workspaceCache";
import { getDashboardSummary } from "@/services/dashboardApi";
import { listInvoices } from "@/services/invoicesApi";
import type {
  DashboardSummaryResponse,
  InvoiceSummaryItem,
  WorkspaceMode,
} from "@/types/api";

interface CachedDashboardPayload {
  summary: DashboardSummaryResponse;
  recentInvoices: InvoiceSummaryItem[];
}

interface SettledRequestState {
  signature: string;
  error: ApiClientError | Error | null;
}

interface ForcedRefreshTarget {
  key: string;
  nonce: number;
}

export interface UseDashboardDataParams {
  currency?: string;
  dateFrom?: string;
  dateTo?: string;
  enabled?: boolean;
}

export interface UseDashboardDataResult {
  summary: DashboardSummaryResponse | null;
  recentInvoices: InvoiceSummaryItem[];
  isLoading: boolean;
  isRefreshing: boolean;
  isSlowWake: boolean;
  error: ApiClientError | Error | null;
  refetch: () => void;
}

function buildCacheKey(
  mode: WorkspaceMode,
  userId: string | null,
  resetVersion: number,
  currency: string | undefined,
  dateFrom: string | undefined,
  dateTo: string | undefined,
): string {
  const scopePrefix =
    mode === "user" && userId ? `user:${userId}:dashboard` : `demo:dashboard:v${resetVersion}`;
  return `${scopePrefix}:${currency || "default"}:${dateFrom || "any"}:${dateTo || "any"}`;
}

/**
 * Fetches workspace-scoped dashboard KPIs, charts, attention items, and recent 5 invoices.
 * Separates cache keys cleanly across users and Public Demo Sandbox without downloading full ledgers.
 */
export function useDashboardData({
  currency,
  dateFrom,
  dateTo,
  enabled = true,
}: UseDashboardDataParams): UseDashboardDataResult {
  const { mode, user, isInitializing } = useAuth();
  const { resetVersion } = useDemoSandbox();

  const cleanCurrency = currency?.trim() ? currency.trim().toUpperCase() : undefined;
  const cleanFrom = dateFrom?.trim() || undefined;
  const cleanTo = dateTo?.trim() || undefined;
  const cacheKey = buildCacheKey(
    mode,
    user?.id ?? null,
    resetVersion,
    cleanCurrency,
    cleanFrom,
    cleanTo,
  );

  const subscribeCache = React.useCallback(
    (listener: () => void) => workspaceCache.subscribe(listener),
    [],
  );
  const cachedPayload = React.useSyncExternalStore(
    subscribeCache,
    () => workspaceCache.get<CachedDashboardPayload>(cacheKey) ?? null,
    () => null,
  );

  const [forcedTarget, setForcedTarget] = React.useState<ForcedRefreshTarget | null>(null);
  const [settledState, setSettledState] = React.useState<SettledRequestState | null>(null);
  const [slowSignature, setSlowSignature] = React.useState<string | null>(null);

  const inFlightSignatureRef = React.useRef<string | null>(null);
  const nextNonceRef = React.useRef(1);

  const canQuery = enabled && !isInitializing && (mode === "demo" || user !== null);
  const isForced = forcedTarget !== null && forcedTarget.key === cacheKey;
  const activeNonce = isForced ? forcedTarget.nonce : 0;
  const activeSignature = `${cacheKey}#${activeNonce}`;
  const isSettledForActive = settledState?.signature === activeSignature;
  const needsFetch = canQuery && !isSettledForActive && (cachedPayload === null || isForced);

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

    const requestOpts = {
      signal: controller.signal,
      onSlowRequest: () => {
        if (active) {
          setSlowSignature(activeSignature);
        }
      },
    };

    void Promise.all([
      getDashboardSummary(
        mode,
        {
          currency: cleanCurrency,
          date_from: cleanFrom,
          date_to: cleanTo,
        },
        requestOpts,
      ),
      listInvoices(
        mode,
        {
          page: 1,
          page_size: 5,
          sort_by: "created_at",
          sort_dir: "desc",
          date_from: cleanFrom,
          date_to: cleanTo,
        },
        requestOpts,
      ),
    ])
      .then(([summaryResp, recentResp]) => {
        if (!active) return;
        const payload: CachedDashboardPayload = {
          summary: summaryResp,
          recentInvoices: recentResp.items,
        };
        workspaceCache.set(cacheKey, payload);
        setSettledState({ signature: activeSignature, error: null });
        setForcedTarget((prev) => (prev?.key === cacheKey && prev?.nonce === activeNonce ? null : prev));
        setSlowSignature((prev) => (prev === activeSignature ? null : prev));
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") {
          return;
        }
        const normalizedError =
          err instanceof Error ? err : new Error("Failed to load dashboard data.");
        setSettledState({ signature: activeSignature, error: normalizedError });
        setForcedTarget((prev) => (prev?.key === cacheKey && prev?.nonce === activeNonce ? null : prev));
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
    cleanCurrency,
    cleanFrom,
    cleanTo,
    mode,
    needsFetch,
  ]);

  const effectivePayload = React.useMemo(() => {
    if (!cachedPayload) {
      return null;
    }
    if (cachedPayload.summary.mode !== mode) {
      return null;
    }
    if (mode === "demo") {
      return applyDemoSandboxToDashboard(cachedPayload.summary, cachedPayload.recentInvoices, {
        dateFrom: cleanFrom,
        dateTo: cleanTo,
      });
    }
    return cachedPayload;
  }, [cachedPayload, cleanFrom, cleanTo, mode]);

  const currentError =
    settledState?.signature === activeSignature ? settledState.error : null;

  return {
    summary: effectivePayload?.summary ?? null,
    recentInvoices: effectivePayload?.recentInvoices ?? [],
    isLoading: isInitializing || (needsFetch && effectivePayload === null),
    isRefreshing: needsFetch && effectivePayload !== null,
    isSlowWake: needsFetch && slowSignature === activeSignature,
    error: currentError,
    refetch,
  };
}
