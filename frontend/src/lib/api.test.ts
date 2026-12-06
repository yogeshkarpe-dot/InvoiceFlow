import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApiClientError,
  apiBlob,
  apiGet,
  apiPost,
  apiRequest,
  apiUpload,
  buildQueryString,
  checkHealth,
  getCsrfTokenFromCookie,
  registerApiAuthBridge,
} from "./api";

describe("api client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    registerApiAuthBridge(null);
    document.cookie = "invoiceflow_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("parses health response on 200 OK", async () => {
    const payload = {
      status: "ok",
      database: "ok",
      demo_seeded: false,
      gemini_configured: false,
      timestamp: "2026-12-05T12:00:00Z",
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await checkHealth();
    expect(result).toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/v1/health",
      expect.objectContaining({
        headers: expect.any(Headers),
      }),
    );
  });

  it("throws structured ApiClientError preserving backend error code", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: "CSRF_VALIDATION_FAILED",
            message: "CSRF validation failed.",
            details: null,
          },
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      ),
    );

    let caught: unknown;
    try {
      await apiRequest("/auth/refresh", { method: "POST" });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiClientError);
    expect(caught).toMatchObject({
      status: 403,
      code: "CSRF_VALIDATION_FAILED",
      isCsrfError: true,
    });
  });

  it("builds clean query strings and parses CSRF cookie tokens", () => {
    expect(
      buildQueryString({
        q: "Northstar",
        page: 2,
        currency: undefined,
        status: "",
      }),
    ).toBe("?q=Northstar&page=2");

    expect(getCsrfTokenFromCookie("other=1; invoiceflow_csrf_token=csrf_abc123")).toBe(
      "csrf_abc123",
    );
  });

  it("attaches X-CSRF-Token when includeCsrf is enabled and supports multipart FormData uploads", async () => {
    document.cookie = "invoiceflow_csrf_token=csrf_xyz; path=/";
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const formData = new FormData();
    formData.append("file", new File(["%PDF-1.4"], "invoice.pdf", { type: "application/pdf" }));
    await apiUpload("/invoices/upload", formData, {
      token: "jwt-in-memory",
      includeCsrf: true,
    });

    const [, init] = fetchMock.mock.calls[0] ?? [];
    const sentHeaders = init?.headers as Headers;
    expect(sentHeaders.get("Authorization")).toBe("Bearer jwt-in-memory");
    expect(sentHeaders.get("X-CSRF-Token")).toBe("csrf_xyz");
    expect(sentHeaders.has("Content-Type")).toBe(false);
  });

  it("parses CSV blob downloads with Content-Disposition filename", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("invoice_number,total_amount\nINV-1,100.00\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="invoiceflow-export-20261206.csv"',
        },
      }),
    );

    const result = await apiBlob("/invoices/export.csv");
    expect(result.filename).toBe("invoiceflow-export-20261206.csv");
    expect(result.contentType).toContain("text/csv");
    expect(result.blob.size).toBeGreaterThan(0);
  });

  it("retries idempotent GET once after 401 refresh, but never retries non-idempotent POST mutations", async () => {
    const refreshSpy = vi.fn().mockResolvedValue("fresh-jwt");
    registerApiAuthBridge({
      getAccessToken: () => "stale-jwt",
      ensureFreshAccessToken: async () => "stale-jwt",
      refreshAfterUnauthorized: refreshSpy,
    });

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "AUTH_TOKEN_EXPIRED", message: "Expired" } }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const getResult = await apiGet<{ ok: boolean }>("/auth/profile");
    expect(getResult).toEqual({ ok: true });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    refreshSpy.mockClear();
    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: "AUTH_TOKEN_EXPIRED", message: "Expired" } }), {
        status: 401,
      }),
    );

    await expect(apiPost("/invoices/123/approve", {})).rejects.toMatchObject({
      status: 401,
      code: "AUTH_TOKEN_EXPIRED",
    });
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("surfaces REQUEST_ABORTED cleanly when caller cancels AbortController", async () => {
    const controller = new AbortController();
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        }),
    );

    const promise = apiGet("/invoices", { signal: controller.signal });
    controller.abort();

    await expect(promise).rejects.toMatchObject({
      code: "REQUEST_ABORTED",
    });
  });
});
