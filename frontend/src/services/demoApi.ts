import { apiGet, apiPost, type RequestOptions } from "@/lib/api";
import type {
  DemoSampleListResponse,
  ExtractDemoSampleRequest,
  ExtractionResponse,
  SandboxValidateRequest,
  SandboxValidateResponse,
} from "@/types/api";

export function listDemoSamples(
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<DemoSampleListResponse> {
  return apiGet<DemoSampleListResponse>("/demo/samples", {
    skipAuth: true,
    ...options,
  });
}

export function extractDemoSample(
  sampleKey: string,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<ExtractionResponse> {
  return apiPost<ExtractionResponse, ExtractDemoSampleRequest>(
    "/demo/extract-sample",
    { sample_key: sampleKey },
    {
      skipAuth: true,
      ...options,
    },
  );
}

export function validateDemoSandbox(
  payload: SandboxValidateRequest,
  options?: Omit<RequestOptions, "method" | "body">,
): Promise<SandboxValidateResponse> {
  return apiPost<SandboxValidateResponse, SandboxValidateRequest>(
    "/demo/validate-sandbox",
    payload,
    {
      skipAuth: true,
      ...options,
    },
  );
}
