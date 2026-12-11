import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequest } from "../../functions/api/[[path]]";

const env = { BACKEND_ORIGIN: "https://api.example.test", PROXY_SHARED_SECRET: "s".repeat(40) };
afterEach(() => vi.unstubAllGlobals());

describe("production same-origin proxy security", () => {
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
