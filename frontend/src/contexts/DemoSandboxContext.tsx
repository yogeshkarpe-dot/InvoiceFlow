import * as React from "react";

import { useToast } from "@/components/ui/toast-context";
import {
  DEMO_SANDBOX_STORAGE_KEY,
  DemoSandboxContext,
  type DemoSandboxContextValue,
} from "@/contexts/demo-sandbox-context";
import { workspaceCache } from "@/lib/workspaceCache";

export function DemoSandboxProvider({ children }: { children: React.ReactNode }) {
  const [resetVersion, setResetVersion] = React.useState(0);
  const { toast } = useToast();

  const resetDemoSandbox = React.useCallback(() => {
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.removeItem(DEMO_SANDBOX_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access restrictions gracefully.
    }
    workspaceCache.invalidatePrefix("demo:");
    setResetVersion((prev) => prev + 1);
    toast({
      tone: "info",
      title: "Demo sandbox reset",
      description: "Synthetic demo workspace restored to initial state.",
    });
  }, [toast]);

  const value = React.useMemo<DemoSandboxContextValue>(
    () => ({ resetVersion, resetDemoSandbox }),
    [resetVersion, resetDemoSandbox],
  );

  return <DemoSandboxContext.Provider value={value}>{children}</DemoSandboxContext.Provider>;
}
