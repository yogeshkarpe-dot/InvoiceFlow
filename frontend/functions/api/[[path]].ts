interface Env {
  BACKEND_ORIGIN?: string;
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
]);

/**
 * Same-origin Cloudflare Pages Functions proxy for `/api/*`.
 * Forwards requests to Render (`BACKEND_ORIGIN`) and preserves multi-value `Set-Cookie`
 * headers so `HttpOnly; SameSite=Lax; Secure` refresh cookies work without custom domains.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  const backendOrigin = (context.env.BACKEND_ORIGIN ?? "").trim().replace(/\/+$/, "");
  if (!backendOrigin) {
    return new Response(
      JSON.stringify({
        error: {
          code: "PROXY_MISCONFIGURED",
          message: "BACKEND_ORIGIN environment variable is not configured on Pages.",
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
  if (!upstreamHeaders.has("x-forwarded-host")) {
    upstreamHeaders.set("x-forwarded-host", incomingUrl.host);
  }
  if (!upstreamHeaders.has("x-forwarded-proto")) {
    upstreamHeaders.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));
  }

  const method = context.request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";

  const upstreamResponse = await fetch(targetUrl, {
    method,
    headers: upstreamHeaders,
    body: hasBody ? context.request.body : undefined,
    redirect: "manual",
  });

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
