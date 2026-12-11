import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequest } from "../../functions/api/[[path]]";

const env = { BACKEND_ORIGIN: "https://api.example.test", PROXY_SHARED_SECRET: "s".repeat(40) };
afterEach(() => vi.unstubAllGlobals());

describe("production same-origin proxy security", () => {
  it("rejects unknown routes, encoded paths and unsupported methods before fetch", async () => {
    const upstream = vi.fn();
    vi.stubGlobal("fetch", upstream);
    for (const path of ["/api/v1/admin", "/api/v2/invoices", "/api/v1/demo/assets/a%2fb"]) {
      expect((await onRequest({ request: new Request(`https://app.example.test${path}`), env })).status).toBe(404);
    }
    expect((await onRequest({ request: new Request("https://app.example.test/api/v1/auth/session",
      { method: "DELETE" }), env })).status).toBe(405);
    expect(upstream).not.toHaveBeenCalled();
  });

  it("streams multipart with query, auth and CSRF intact and strips hop headers both ways", async () => {
    const upstream = vi.fn().mockResolvedValue(new Response(new Uint8Array([37, 80, 68, 70]), {
      status: 201, headers: { "Content-Type": "application/pdf", "Cache-Control": "public",
        "Connection": "x-internal", "x-internal": "hidden", "x-invoiceflow-proxy-secret": "hidden" },
    }));
    vi.stubGlobal("fetch", upstream);
    const request = new Request("https://app.example.test/api/v1/invoices/upload?q=a%20b", {
      method: "POST", body: new Uint8Array([1, 2, 3]), headers: {
        "Content-Type": "multipart/form-data; boundary=synthetic", "Authorization": "Bearer synthetic",
        "X-CSRF-Token": "synthetic", "Origin": "https://app.example.test",
        "Connection": "x-unsafe", "x-unsafe": "hidden", "x-forwarded-port": "80",
      },
    });
    const response = await onRequest({ request, env });
    expect(upstream.mock.calls[0][0]).toBe("https://api.example.test/api/v1/invoices/upload?q=a%20b");
    const options = upstream.mock.calls[0][1];
    expect(options.body).toBe(request.body);
    expect(options.redirect).toBe("manual");
    expect(options.headers.get("authorization")).toBe("Bearer synthetic");
    expect(options.headers.get("content-type")).toContain("boundary=synthetic");
    expect(options.headers.get("origin")).toBe("https://app.example.test");
    expect(options.headers.get("x-csrf-token")).toBe("synthetic");
    expect(options.headers.has("x-unsafe")).toBe(false);
    expect(options.headers.has("x-forwarded-port")).toBe(false);
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.has("x-internal")).toBe(false);
    expect(response.headers.has("x-invoiceflow-proxy-secret")).toBe(false);
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([37, 80, 68, 70]);
  });

  it("preserves CSV download headers and empty delete responses", async () => {
    const upstream = vi.fn().mockResolvedValueOnce(new Response("invoice,total\nsynthetic,1.00", {
      headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=export.csv" },
    })).mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", upstream);
    const csv = await onRequest({ request: new Request("https://app.example.test/api/v1/invoices/export.csv"), env });
    expect(csv.headers.get("content-disposition")).toContain("export.csv");
    expect(await csv.text()).toContain("synthetic,1.00");
    const deleted = await onRequest({ request: new Request("https://app.example.test/api/v1/invoices/00000000-0000-0000-0000-000000000000", { method: "DELETE" }), env });
    expect(deleted.status).toBe(204);
    expect(await deleted.text()).toBe("");
  });

  it("replaces spoofable forwarding and proxy-auth headers while preserving cookies", async () => {
    const cookies = new Headers();
    cookies.append("Set-Cookie", "refresh=synthetic; HttpOnly; Secure; SameSite=Lax");
    cookies.append("Set-Cookie", "csrf=synthetic; Secure; SameSite=Lax");
    const upstream = vi.fn().mockResolvedValue(new Response("{}", { headers: cookies }));
    vi.stubGlobal("fetch", upstream);
    const request = new Request("https://app.example.test/api/v1/auth/session", { headers: {
      "cf-connecting-ip": "192.0.2.15", "x-forwarded-for": "198.51.100.99",
      "x-invoiceflow-proxy-secret": "attacker", "x-forwarded-host": "evil.test",
    } });
    const response = await onRequest({ request, env });
    const headers = upstream.mock.calls[0][1].headers as Headers;
    expect(headers.get("x-forwarded-for")).toBe("192.0.2.15");
    expect(headers.get("x-forwarded-host")).toBe("app.example.test");
    expect(headers.get("x-invoiceflow-proxy-secret")).toBe(env.PROXY_SHARED_SECRET);
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.getSetCookie()).toHaveLength(2);
    expect(response.headers.getSetCookie()[1]).toContain("csrf=synthetic");
    expect(response.headers.get("x-invoiceflow-proxy-secret")).toBeNull();
  });

  it("preserves separate cookies through the Workers legacy Headers API", async () => {
    const response = new Response("{}");
    Object.defineProperty(response.headers, "getSetCookie", { value: undefined });
    Object.defineProperty(response.headers, "getAll", { value: () => [
      "refresh=synthetic; Expires=Wed, 01 Jan 2031 00:00:00 GMT; HttpOnly; Secure",
      "csrf=synthetic; Secure",
    ] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const proxied = await onRequest({ request: new Request("https://app.example.test/api/v1/auth/session"), env });
    expect(proxied.headers.getSetCookie()).toHaveLength(2);
    expect(proxied.headers.getSetCookie()[0]).toContain("Expires=Wed, 01 Jan");
  });

  it("fails safely for insecure configuration and unavailable upstream", async () => {
    const upstream = vi.fn().mockRejectedValue(new Error("secret diagnostic"));
    vi.stubGlobal("fetch", upstream);
    const request = new Request("https://app.example.test/api/v1/health");
    const invalid = await onRequest({ request, env: { ...env, BACKEND_ORIGIN: "http://api.test" } });
    expect(invalid.status).toBe(502);
    expect(upstream).not.toHaveBeenCalled();
    const unavailable = await onRequest({ request, env });
    expect(unavailable.status).toBe(502);
    expect(await unavailable.text()).not.toContain("secret diagnostic");
  });
});
