import {
  apiBlob,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiUpload,
  buildQueryString,
  type RequestOptions,
  type UploadRequestOptions,
} from "@/lib/api";
import type {
  AuditEventListResponse,
  BinaryDownloadResult,
  CsvExportMode,
  ExtractionResponse,
  InvoiceApproveRequest,
  InvoiceDetailResponse,
  InvoiceListQuery,
  InvoiceListResponse,
  InvoiceRejectRequest,
  InvoiceUpdateRequest,
  WorkspaceMode,
} from "@/types/api";

export function listInvoices(
  mode: WorkspaceMode,
  query?: InvoiceListQuery,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<InvoiceListResponse> {
  const prefix = mode === "demo" ? "/demo" : "";
  const qs = buildQueryString(
    query as Record<string, string | number | boolean | null | undefined> | undefined,
  );
  return apiGet<InvoiceListResponse>(`${prefix}/invoices${qs}`, {
    skipAuth: mode === "demo",
    ...options,
  });
}

export function getInvoiceDetail(
  mode: WorkspaceMode,
  invoiceId: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<InvoiceDetailResponse> {
  const prefix = mode === "demo" ? "/demo" : "";
  return apiGet<InvoiceDetailResponse>(`${prefix}/invoices/${invoiceId}`, {
    skipAuth: mode === "demo",
    ...options,
  });
}

export function uploadInvoice(
  file: File,
  options?: UploadRequestOptions,
): Promise<ExtractionResponse> {
  const formData = new FormData();
  formData.append("file", file);
  return apiUpload<ExtractionResponse>("/invoices/upload", formData, {
    timeoutMs: 65_000,
    ...options,
  });
}

export function updateInvoice(
  invoiceId: string,
  payload: InvoiceUpdateRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<InvoiceDetailResponse> {
  return apiPatch<InvoiceDetailResponse, InvoiceUpdateRequest>(
    `/invoices/${invoiceId}`,
    payload,
    options,
  );
}

export function revalidateInvoice(
  invoiceId: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<InvoiceDetailResponse> {
  return apiPost<InvoiceDetailResponse>(`/invoices/${invoiceId}/validate`, undefined, options);
}

export function approveInvoice(
  invoiceId: string,
  payload: InvoiceApproveRequest = {},
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<InvoiceDetailResponse> {
  return apiPost<InvoiceDetailResponse, InvoiceApproveRequest>(
    `/invoices/${invoiceId}/approve`,
    payload,
    options,
  );
}

export function rejectInvoice(
  invoiceId: string,
  payload: InvoiceRejectRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<InvoiceDetailResponse> {
  return apiPost<InvoiceDetailResponse, InvoiceRejectRequest>(
    `/invoices/${invoiceId}/reject`,
    payload,
    options,
  );
}

export function deleteInvoice(
  invoiceId: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<void> {
  return apiDelete(`/invoices/${invoiceId}`, options);
}

export function getInvoiceAuditEvents(
  mode: WorkspaceMode,
  invoiceId: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<AuditEventListResponse> {
  const prefix = mode === "demo" ? "/demo" : "";
  return apiGet<AuditEventListResponse>(`${prefix}/invoices/${invoiceId}/audit-events`, {
    skipAuth: mode === "demo",
    ...options,
  });
}

export function exportInvoicesCsv(
  query?: InvoiceListQuery & { export_mode?: CsvExportMode },
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<BinaryDownloadResult> {
  const qs = buildQueryString(
    query as Record<string, string | number | boolean | null | undefined> | undefined,
  );
  return apiBlob(`/invoices/export.csv${qs}`, options);
}

export function getInvoiceDocumentBlob(
  invoiceId: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<BinaryDownloadResult> {
  return apiBlob(`/invoices/${invoiceId}/document`, options);
}

export function getDemoAssetBlob(
  assetKey: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<BinaryDownloadResult> {
  return apiBlob(`/demo/assets/${encodeURIComponent(assetKey)}`, {
    skipAuth: true,
    ...options,
  });
}
