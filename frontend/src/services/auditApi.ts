import { apiGet, buildQueryString, type RequestOptions } from "@/lib/api";
import type {
  AuditListQuery,
  GlobalAuditEventListResponse,
  WorkspaceMode,
} from "@/types/api";

export function listAuditEvents(
  mode: WorkspaceMode,
  query?: AuditListQuery,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<GlobalAuditEventListResponse> {
  const prefix = mode === "demo" ? "/demo" : "";
  const qs = buildQueryString(
    query as Record<string, string | number | boolean | null | undefined> | undefined,
  );
  return apiGet<GlobalAuditEventListResponse>(`${prefix}/audit-events${qs}`, {
    skipAuth: mode === "demo",
    ...options,
  });
}
