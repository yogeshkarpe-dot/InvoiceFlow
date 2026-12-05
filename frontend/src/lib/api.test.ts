import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiClientError, apiRequest, checkHealth } from "./api";

describe("api client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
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

  it("throws structured ApiClientError when backend returns standard error envelope", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: "NOT_FOUND",
            message: "Not Found",
            details: null,
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(apiRequest("/missing")).rejects.toMatchObject({
      name: "ApiClientError",
      status: 404,
      code: "NOT_FOUND",
      message: "Not Found",
    } satisfies Partial<ApiClientError>);
  });
});
