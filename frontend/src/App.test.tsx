import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "./App";
import * as api from "./lib/api";

describe("App health check", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders loading state and then connected status on success", async () => {
    let resolveHealth!: (value: Awaited<ReturnType<typeof api.checkHealth>>) => void;
    vi.spyOn(api, "checkHealth").mockReturnValueOnce(
      new Promise((resolve) => {
        resolveHealth = resolve;
      }),
    );

    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking backend health...");

    resolveHealth({
      status: "ok",
      database: "ok",
      demo_seeded: false,
      gemini_configured: true,
      timestamp: "2026-12-05T12:00:00Z",
    });

    await waitFor(() => {
      expect(screen.getByText(/Connected to FastAPI backend/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Configured")).toBeInTheDocument();
  });

  it("renders error state with retry action when health request fails", async () => {
    vi.spyOn(api, "checkHealth").mockRejectedValueOnce(
      new api.ApiClientError(0, "NETWORK_ERROR", "Connection refused"),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Backend unreachable (NETWORK_ERROR)");
    });
    expect(screen.getByRole("button", { name: "Retry Connection" })).toBeInTheDocument();
  });
});
