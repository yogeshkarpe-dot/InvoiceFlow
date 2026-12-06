import { apiGet, buildQueryString, type RequestOptions } from "@/lib/api";
import type { DashboardSummaryResponse, WorkspaceMode } from "@/types/api";

export function getDashboardSummary(
  mode: WorkspaceMode,
  currency?: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<DashboardSummaryResponse> {
  const prefix = mode === "demo" ? "/demo" : "";
  const query = buildQueryString({ currency });
  return apiGet<DashboardSummaryResponse>(`${prefix}/dashboard/summary${query}`, {
    skipAuth: mode === "demo",
    ...options,
  });
}
