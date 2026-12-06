const AUTH_GUEST_ONLY_PATHS = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

/** Restricts ?next redirects strictly to internal non-auth app routes to prevent open-redirect vectors. */
export function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext) {
    return "/";
  }
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return "/";
  }
  try {
    const parsed = new URL(trimmed, "http://localhost");
    if (parsed.origin !== "http://localhost" || AUTH_GUEST_ONLY_PATHS.has(parsed.pathname)) {
      return "/";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/";
  }
}
