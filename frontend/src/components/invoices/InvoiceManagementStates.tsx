import { RotateCcw, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { WorkspaceMode } from "@/types/api";

/**
 * Loading skeleton for S-02 desktop rows & R-03 mobile stacked cards (Figma 9:309).
 */
export function InvoiceTableSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Loading invoices" className="overflow-hidden">
      <div className="hidden divide-y divide-border-default lg:block">
        <div className="flex items-center justify-between bg-bg-muted px-4 py-3">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3.5 w-20" />
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-3.5 w-20" />
        </div>
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-8 w-20" />
          </div>
        ))}
      </div>

      <div className="divide-y divide-border-default lg:hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-2.5 p-3.5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-3.5 w-48" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export interface InvoiceEmptyResultsProps {
  mode: WorkspaceMode;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onOpenUpload?: () => void;
}

/**
 * Distinct empty state differentiating an empty workspace from zero filtered matches (Step 7.5 §12).
 */
export function InvoiceEmptyResults({
  mode,
  hasActiveFilters,
  onClearFilters,
  onOpenUpload,
}: InvoiceEmptyResultsProps) {
  if (hasActiveFilters) {
    return (
      <EmptyState
        title="No invoices match your active filters"
        description="Try broadening your search terms, clearing status or validation filters, or widening the date and amount bounds."
        action={
          <Button type="button" variant="default" onClick={onClearFilters}>
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Reset Filters</span>
          </Button>
        }
      />
    );
  }

  return (
    <EmptyState
      title={
        mode === "user"
          ? "No invoices in your private workspace yet"
          : "No synthetic demo invoices available"
      }
      description={
        mode === "user"
          ? "Upload your first PDF or image invoice to populate your private ledger with structured Gemini extraction, validation alerts, and audit history."
          : "All synthetic sandbox records have been cleared or removed. Reset the Public Demo sandbox to restore the initial dataset."
      }
      action={
        onOpenUpload ? (
          <Button type="button" variant="default" onClick={onOpenUpload}>
            <UploadCloud className="size-4" aria-hidden="true" />
            <span>{mode === "user" ? "Upload Invoice" : "Try Sample Invoice"}</span>
          </Button>
        ) : undefined
      }
    />
  );
}
