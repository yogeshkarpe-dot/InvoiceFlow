import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProcessingAvailability } from "@/components/upload/ProcessingAvailability";
import { checkHealth, ApiClientError } from "@/lib/api";
import { validationMessage } from "@/lib/productMessages";
import { parseInvoiceListParams, toInvoiceListQuery } from "@/lib/invoiceListParams";
import type { HealthResponse, ValidationIssueResponse } from "@/types/api";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), checkHealth: vi.fn() }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe("Product capability and financial presentation", () => {
  it.each([true, false])("reflects the authoritative live capability: %s", async (enabled) => {
    vi.mocked(checkHealth).mockResolvedValue({ live_extraction_enabled: enabled } as HealthResponse);
    render(<ProcessingAvailability />);
    expect(await screen.findByText(enabled ? /Upload an invoice to extract/ : /Live invoice processing is intentionally disabled/)).toBeInTheDocument();
    expect(screen.queryByText(/Gemini|queue|PyJWT|Argon2id/)).not.toBeInTheDocument();
  });
  it.each(["invalid", "failed"])("fails safely when capabilities are %s", async (state) => {
    if (state === "failed") vi.mocked(checkHealth).mockRejectedValue(new Error("private diagnostics"));
    else vi.mocked(checkHealth).mockResolvedValue({} as HealthResponse);
    render(<ProcessingAvailability />);
    expect(await screen.findByText(/availability could not be checked/)).toBeInTheDocument();
    expect(screen.queryByText(/Upload an invoice to extract|private diagnostics/)).not.toBeInTheDocument();
  });
  it("announces capability loading without promising processing", () => {
    vi.mocked(checkHealth).mockReturnValue(new Promise(() => {}));
    render(<ProcessingAvailability />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking invoice processing availability");
    expect(screen.queryByText(/Upload an invoice to extract/)).not.toBeInTheDocument();
  });
  it("preserves authoritative decimal discrepancy values without exposing raw codes", () => {
    const issue: ValidationIssueResponse = { code: "TOTAL_MISMATCH", severity: "error", field: "total_amount", message: "INTERNAL SQL ERROR", expected: "1300.00", actual: "1390.00", difference: "90.00" };
    const text = validationMessage(issue, "USD");
    expect(text).toContain("Calculated: $1,300.00 USD");
    expect(text).toContain("Entered: $1,390.00 USD");
    expect(text).toContain("Difference: $90.00 USD");
    expect(text).not.toMatch(/TOTAL_MISMATCH|INTERNAL SQL/);
    expect(validationMessage({ ...issue, code: "TAX_MISMATCH", field: "tax_amount" }, "USD")).toContain("sum of line-item taxes");
    expect(validationMessage({ ...issue, code: "NEW_INTERNAL_CODE", field: "private_field" })).not.toMatch(/private_field|NEW_INTERNAL_CODE/);
  });
  it("retains structured diagnostics internally but offers safe provider failure guidance", () => {
    const error = new ApiClientError(503, "AI_PROVIDER_FAILURE", "secret provider exception");
    expect(error.message).toBe("This service is temporarily unavailable. Try again shortly.");
    expect(error.diagnosticMessage).toBe("secret provider exception");
    expect(error.code).toBe("AI_PROVIDER_FAILURE");
    const networkError = new ApiClientError(0, "NETWORK_ERROR", "private connection diagnostics");
    expect(networkError.message).toBe("Connection lost. Check your connection and try again.");
    expect(networkError.message).not.toContain("private connection diagnostics");
  });
  it("carries attention and dashboard scope through URL parsing", () => {
    const filters = parseInvoiceListParams(new URLSearchParams("flagged=true&date_from=2026-01-01&date_to=2026-12-31&currency=EUR&page=2"));
    expect(toInvoiceListQuery(filters)).toMatchObject({ flagged: true, currency: "EUR", date_from: "2026-01-01", date_to: "2026-12-31", page: 2 });
  });
});
