/** Restricts ?next redirects strictly to internal app routes to prevent open-redirect vectors. */
export function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return "/";
  }
  return rawNext;
}
