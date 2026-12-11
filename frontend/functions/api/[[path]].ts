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
  "proxy-authorization",
  "proxy-authenticate",
  "te",
  "trailer",
]);

// Mirror implemented API routes only. Never forward arbitrary paths or destinations.
const ID = "[0-9a-fA-F-]{36}";
const ROUTES: [RegExp, string[]][] = [
  [/^\/api\/v1\/health$/, ["GET"]],
  [/^\/api\/v1\/auth\/(session|profile)$/, ["GET"]],
  [/^\/api\/v1\/auth\/profile$/, ["PATCH"]],
  [/^\/api\/v1\/auth\/(register|login|refresh|logout|change-password|forgot-password|reset-password)$/, ["POST"]],
  [/^\/api\/v1\/(dashboard\/summary|audit-events|invoices|invoices\/export\.csv)$/, ["GET"]],
  [/^\/api\/v1\/invoices\/upload$/, ["POST"]],
  [new RegExp(`^/api/v1/invoices/${ID}$`), ["GET", "PATCH", "DELETE"]],
  [new RegExp(`^/api/v1/invoices/${ID}/(document|audit-events)$`), ["GET"]],
  [new RegExp(`^/api/v1/invoices/${ID}/(validate|approve|reject)$`), ["POST"]],
  [/^\/api\/v1\/demo\/(samples|dashboard\/summary|invoices|audit-events)$/, ["GET"]],
  [new RegExp(`^/api/v1/demo/invoices/${ID}(/audit-events)?$`), ["GET"]],
  [/^\/api\/v1\/demo\/assets\/[a-zA-Z0-9_-]+$/, ["GET"]],
  [/^\/api\/v1\/demo\/(extract-sample|validate-sandbox)$/, ["POST"]],
];

function failure(status: number, code: string, message: string): Response {
  return new Response(JSON.stringify({ error: { code, message, details: null } }), {
    status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" },
  });
}

/**
 * Same-origin Cloudflare Pages Functions proxy for `/api/*`.
 * Forwards requests to Render (`BACKEND_ORIGIN`) and preserves multi-value `Set-Cookie`
 * headers so `HttpOnly; SameSite=Lax; Secure` refresh cookies work without custom domains.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  const incomingUrl = new URL(context.request.url);
  const method = context.request.method.toUpperCase();
  const routes = ROUTES.filter(([pattern]) => pattern.test(incomingUrl.pathname));
  if (!routes.length || /%|\\/.test(incomingUrl.pathname)) {
    return failure(404, "PROXY_ROUTE_NOT_FOUND", "API route not found.");
  }
  if (!routes.some(([, methods]) => methods.includes(method))) {
    return failure(405, "METHOD_NOT_ALLOWED", "Method not allowed.");
  }
  const backendOrigin = (context.env.BACKEND_ORIGIN ?? "").trim().replace(/\/+$/, "");
  let validOrigin = false;
  try {
    const parsed = new URL(backendOrigin);
    validOrigin = parsed.protocol === "https:" && parsed.pathname === "/" &&
      !parsed.username && !parsed.password && !parsed.search && !parsed.hash;
  } catch { /* Return the safe configuration envelope below. */ }
  const proxySecret = context.env.PROXY_SHARED_SECRET ?? "";
  if (!validOrigin || proxySecret.length < 32) {
    return failure(502, "PROXY_MISCONFIGURED", "The application API proxy is not configured correctly.");
  }

  const targetUrl = `${backendOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const upstreamHeaders = new Headers();
  const connectionHeaders = new Set((context.request.headers.get("connection") ?? "")
    .toLowerCase().split(",").map(value => value.trim()));
  context.request.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase()) &&
        !connectionHeaders.has(key.toLowerCase()) && !key.toLowerCase().startsWith("x-forwarded-")) {
      upstreamHeaders.set(key, value);
    }
  });
  upstreamHeaders.set("x-forwarded-host", incomingUrl.host);
  upstreamHeaders.set("x-forwarded-proto", incomingUrl.protocol.replace(":", ""));
  upstreamHeaders.set("x-forwarded-for", context.request.headers.get("cf-connecting-ip") || "unknown");
  upstreamHeaders.set("x-invoiceflow-proxy-secret", proxySecret);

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
    return failure(502, "BACKEND_UNAVAILABLE", "The backend is waking or unavailable. Please retry shortly.");
  }

  const responseHeaders = new Headers();
  const responseConnectionHeaders = new Set((upstreamResponse.headers.get("connection") ?? "")
    .toLowerCase().split(",").map(value => value.trim()));
  upstreamResponse.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "set-cookie" &&
        !HOP_BY_HOP_REQUEST_HEADERS.has(key.toLowerCase()) &&
        !responseConnectionHeaders.has(key.toLowerCase())) {
      responseHeaders.set(key, value);
    }
  });

  const headersWithGetSetCookie = upstreamResponse.headers as Headers & {
    getSetCookie?: () => string[];
    getAll?: (name: string) => string[];
  };
  if (typeof headersWithGetSetCookie.getSetCookie === "function") {
    for (const cookie of headersWithGetSetCookie.getSetCookie()) {
      responseHeaders.append("Set-Cookie", cookie);
    }
  } else if (typeof headersWithGetSetCookie.getAll === "function") {
    // Workers' legacy Headers API also preserves individual Set-Cookie fields.
    for (const cookie of headersWithGetSetCookie.getAll("Set-Cookie")) {
      responseHeaders.append("Set-Cookie", cookie);
    }
  } else {
    const singleCookie = upstreamResponse.headers.get("set-cookie");
    if (singleCookie) {
      responseHeaders.append("Set-Cookie", singleCookie);
    }
  }

  responseHeaders.set("Cache-Control", "private, no-store");
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  responseHeaders.set("Referrer-Policy", "no-referrer");
  responseHeaders.set("X-Frame-Options", "DENY");
  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
