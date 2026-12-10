import { Clock, RotateCcw, UploadCloud } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { WorkspaceMode } from "@/types/api";

export function ColdStartWakeNotice() {
  return (
    <Alert variant="advisory">
      <AlertTitle className="flex items-center gap-2">
        <Clock className="size-4 text-status-warning-fg" aria-hidden="true" />
        <span>Waking backend service...</span>
      </AlertTitle>
      <AlertDescription>
        The free-tier API or serverless database is resuming after idle sleep. Your dashboard will
        populate automatically in a few seconds.
      </AlertDescription>
    </Alert>
  );
}

/**
 * Matching skeleton reserved specifically for lazy-loaded SpendCharts to avoid layout shifts (CLS).
 */
export function DashboardChartsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading financial visualizations"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12"
    >
      <Card className="p-4 xl:col-span-5">
        <Skeleton className="mb-3 h-5 w-48" />
        <Skeleton className="h-[205px] w-full" />
      </Card>
      <Card className="p-4 xl:col-span-4">
        <Skeleton className="mb-3 h-5 w-44" />
        <Skeleton className="h-[205px] w-full" />
      </Card>
      <Card className="p-4 md:col-span-2 xl:col-span-3">
        <Skeleton className="mb-3 h-5 w-32" />
        <Skeleton className="h-[205px] w-full" />
      </Card>
    </div>
  );
}

/**
 * Dashboard skeleton matching S-01 layout (4 KPI cards, 3 chart containers, queue rows).
 */
export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading dashboard metrics" className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx} className="space-y-2.5 p-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-3.5 w-36" />
          </Card>
        ))}
      </div>

      <DashboardChartsSkeleton />

      <Card>
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-60" />
        </CardHeader>
        <CardContent className="space-y-2.5">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

export interface DashboardEmptyStateProps {
  mode: WorkspaceMode;
  hasDateFilter: boolean;
  onResetDates: () => void;
  onOpenUpload?: () => void;
}

export function DashboardEmptyState({
  mode,
  hasDateFilter,
  onResetDates,
  onOpenUpload,
}: DashboardEmptyStateProps) {
  if (hasDateFilter) {
    return (
      <EmptyState
        title="No invoices match the selected date range"
        description="No invoices in this workspace have an invoice date inside the active bounds. Clear the date range to view all workspace invoices."
        action={
          <Button type="button" variant="default" onClick={onResetDates}>
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Reset Date Filter</span>
          </Button>
        }
        secondaryAction={
          <Button asChild variant="outline">
            <Link to="/invoices">Open Invoice History</Link>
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
          : "Public Demo workspace is currently empty"
      }
      description={
        mode === "user"
          ? "Upload your first PDF or image invoice to run Gemini structured extraction, deterministic Decimal validation, duplicate detection, and audit logging."
          : "Try a synthetic invoice sample or reset the Public Demo sandbox to explore seeded accounting analytics."
      }
      action={
        onOpenUpload ? (
          <Button type="button" variant="default" onClick={onOpenUpload}>
            <UploadCloud className="size-4" aria-hidden="true" />
            <span>{mode === "user" ? "Upload Invoice" : "Try Sample Invoice"}</span>
          </Button>
        ) : (
          <Button asChild variant="default">
            <Link to="/invoices">Open Invoices</Link>
          </Button>
        )
      }
      secondaryAction={
        <Button asChild variant="outline">
          <Link to="/invoices">Browse Invoices</Link>
        </Button>
      }
    />
  );
}
