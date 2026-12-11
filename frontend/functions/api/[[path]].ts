interface Env {
  BACKEND_ORIGIN?: string;
  PROXY_SHARED_SECRET?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const HOP_BY_HOP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "keep-alive",
  "transfer-encoding",
  "upgrade",
  "cf-connecting-ip",
  "cf-ray",
  "cf-visitor",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "forwarded",
  "x-invoiceflow-proxy-secret",
]);

/**
 * Same-origin Cloudflare Pages Functions proxy for `/api/*`.
 * Forwards requests to Render (`BACKEND_ORIGIN`) and preserves multi-value `Set-Cookie`
 * headers so `HttpOnly; SameSite=Lax; Secure` refresh cookies work without custom domains.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  const backendOrigin = (context.env.BACKEND_ORIGIN ?? "").trim().replace(/\/+$/, "");
  let validOrigin = false;
  try {
    const parsed = new URL(backendOrigin);
    validOrigin = parsed.protocol === "https:" && parsed.pathname === "/" &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash;
  } catch { /* Return the safe configuration envelope below. */ }
  const proxySecret = context.env.PROXY_SHARED_SECRET ?? "";
  if (!validOrigin || proxySecret.length < 32) {
    return new Response(
      JSON.stringify({
        error: {
          code: "PROXY_MISCONFIGURED",
          message: "The application API proxy is not configured correctly.",
          details: null,
        },
      }),
      {
        status: 502,
        headers: { "Content-Type": "application/json" },
      },
    );
  }

  const incomingUrl = new URL(context.request.url);
  const targetUrl = `${backendOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const upstreamHeaders = new Headers();
  context.request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase())) {
      upstreamHeaders.set(key, value);
    }
  });
  upstreamHeaders.set("x-forwarded-host", incomingUrl.host);
  upstreamHeaders.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));
  upstreamHeaders.set("x-forwarded-for", context.request.headers.get("cf-connecting-ip") || "unknown");
  upstreamHeaders.set("x-invoiceflow-proxy-secret", proxySecret);

  const method = context.request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(targetUrl, {
    method,
    headers: upstreamHeaders,
    body: hasBody ? context.request.body : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(65000),
    });
  } catch {
    return new Response(JSON.stringify({ error: { code: "BACKEND_UNAVAILABLE",
      message: "The backend is unavailable. Please retry shortly.", details: null } }),
      { status: 502, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  const responseHeaders = new Headers();
  upstreamResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie") {
      responseHeaders.set(key, value);
    }
  });

  const headersWithGetSetCookie = upstreamResponse.headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof headersWithGetSetCookie.getSetCookie === "function") {
    for (const cookie of headersWithGetSetCookie.getSetCookie()) {
      responseHeaders.append("Set-Cookie", cookie);
    }
  } else {
    const singleCookie = upstreamResponse.headers.get("set-cookie");
    if (singleCookie) {
      responseHeaders.append("Set-Cookie", singleCookie);
    }
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
