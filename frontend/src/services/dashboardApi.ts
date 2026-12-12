import { apiGet, buildQueryString, type RequestOptions } from "@/lib/api";
import type {
  DashboardSummaryQuery,
  DashboardSummaryResponse,
  WorkspaceMode,
} from "@/types/api";

export function getDashboardSummary(
  mode: WorkspaceMode,
  query?: DashboardSummaryQuery | string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<DashboardSummaryResponse> {
  const prefix = mode === "demo" ? "/demo" : "";
  const normalizedQuery: DashboardSummaryQuery | undefined =
    typeof query === "string" ? { currency: query } : query;
  const qs = buildQueryString(
    normalizedQuery as Record<string, string | number | boolean | null | undefined> | undefined,
  );
  return apiGet<DashboardSummaryResponse>(`${prefix}/dashboard/summary${qs}`, {
    skipAuth: mode === "demo",
    timeoutMs: 60000,
    ...options,
  });
}
