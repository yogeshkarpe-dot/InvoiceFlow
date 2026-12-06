import * as React from "react";

export const DEMO_SANDBOX_STORAGE_KEY = "invoiceflow_demo_sandbox_v1";

export interface DemoSandboxContextValue {
  /** Monotonic counter incremented on reset so demo views can re-hydrate cleanly. */
  resetVersion: number;
  /** Clears only visitor-scoped sessionStorage demo sandbox mutations and demo:* cache entries. */
  resetDemoSandbox: () => void;
}

export const DemoSandboxContext = React.createContext<DemoSandboxContextValue | null>(null);

export function useDemoSandbox(): DemoSandboxContextValue {
  const ctx = React.useContext(DemoSandboxContext);
  if (!ctx) {
    throw new Error("useDemoSandbox must be used within a DemoSandboxProvider.");
  }
  return ctx;
}
