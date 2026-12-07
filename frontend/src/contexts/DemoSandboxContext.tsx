import * as React from "react";
import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast-context";
import {
  DEMO_SANDBOX_STORAGE_KEY,
  DemoSandboxContext,
  type DemoSandboxContextValue,
} from "@/contexts/demo-sandbox-context";
import {
  getDemoSandboxChangeSummary,
  type DemoSandboxChangeSummary,
} from "@/lib/demoSandboxDashboard";
import { workspaceCache } from "@/lib/workspaceCache";

function formatSandboxChangesList(summary: DemoSandboxChangeSummary): string[] {
  const parts: string[] = [];
  if (summary.editedCount > 0) {
    parts.push(`${summary.editedCount} edited ${summary.editedCount === 1 ? "invoice" : "invoices"}`);
  }
  if (summary.addedCount > 0) {
    parts.push(
      `${summary.addedCount} processed sample ${summary.addedCount === 1 ? "invoice" : "invoices"}`,
    );
  }
  if (summary.deletedCount > 0) {
    parts.push(
      `${summary.deletedCount} removed draft ${summary.deletedCount === 1 ? "invoice" : "invoices"}`,
    );
  }
  if (parts.length === 0 && summary.auditEventCount > 0) {
    parts.push(
      `${summary.auditEventCount} sandbox audit ${summary.auditEventCount === 1 ? "entry" : "entries"}`,
    );
  }
  return parts;
}

export function DemoSandboxProvider({ children }: { children: React.ReactNode }) {
  const [resetVersion, setResetVersion] = React.useState(0);
  const [pendingConfirmSummary, setPendingConfirmSummary] =
    React.useState<DemoSandboxChangeSummary | null>(null);
  const { toast } = useToast();

  const performReset = React.useCallback(() => {
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.removeItem(DEMO_SANDBOX_STORAGE_KEY);
      }
    } catch {
      // Ignore storage access restrictions gracefully.
    }
    workspaceCache.invalidatePrefix("demo:");
    setPendingConfirmSummary(null);
    setResetVersion((prev) => prev + 1);
    toast({
      tone: "info",
      title: "Demo sandbox reset",
      description: "Synthetic demo workspace restored to initial state.",
    });
  }, [toast]);

  const resetDemoSandbox = React.useCallback(() => {
    const summary = getDemoSandboxChangeSummary();
    if (summary.hasChanges) {
      setPendingConfirmSummary(summary);
      return;
    }
    performReset();
  }, [performReset]);

  const value = React.useMemo<DemoSandboxContextValue>(
    () => ({ resetVersion, resetDemoSandbox }),
    [resetVersion, resetDemoSandbox],
  );

  const changeItems = pendingConfirmSummary
    ? formatSandboxChangesList(pendingConfirmSummary)
    : [];

  return (
    <DemoSandboxContext.Provider value={value}>
      {children}

      <Dialog
        open={Boolean(pendingConfirmSummary)}
        onOpenChange={(open) => {
          if (!open) {
            setPendingConfirmSummary(null);
          }
        }}
      >
        <DialogContent aria-describedby="reset-demo-description" className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[17px]">
              <RotateCcw className="size-4 text-status-warning-fg" aria-hidden="true" />
              <span>Reset Demo Sandbox?</span>
            </DialogTitle>
            <DialogDescription id="reset-demo-description" className="pt-1 text-[13px] leading-[19px]">
              This will clear your temporary browser sandbox changes and restore the synthetic demo
              dataset to its clean baseline.
            </DialogDescription>
          </DialogHeader>

          {changeItems.length > 0 && (
            <div className="rounded-[var(--radius-sm)] border border-status-warning-border bg-status-warning-bg/70 px-3.5 py-2.5 text-[12px] leading-[18px] text-status-warning-fg">
              <p className="font-semibold">Unsaved browser sandbox changes to discard:</p>
              <ul className="mt-1 list-disc pl-4">
                {changeItems.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[12px] leading-[17px] text-text-secondary">
            Only local <code className="font-mono text-[11px]">sessionStorage</code> sandbox state in
            this browser tab is cleared. Shared synthetic seed data and registered private accounts
            are untouched.
          </p>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingConfirmSummary(null)}
            >
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={performReset}>
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Confirm Reset Demo</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DemoSandboxContext.Provider>
  );
}
