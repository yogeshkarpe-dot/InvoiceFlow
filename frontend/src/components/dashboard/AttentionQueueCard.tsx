import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCurrency } from "@/lib/decimal";
import { formatIsoDateDisplay } from "@/lib/demoSandboxDashboard";
import { cn } from "@/lib/utils";
import { buildQueryString } from "@/lib/api";
import type { AttentionInvoiceItem } from "@/types/api";

function describeAttentionCondition(item: AttentionInvoiceItem): {
  summary: string;
  isUrgent: boolean;
} {
  if (item.status === "failed") {
    return {
      summary: "Extraction failed — review extracted fields or retry intake",
      isUrgent: true,
    };
  }
  if (item.validation_status === "failed" && item.duplicate_status === "potential_duplicate") {
    return {
      summary: "Math validation failure and potential duplicate warning detected",
      isUrgent: true,
    };
  }
  if (item.validation_status === "failed") {
    return {
      summary: "Review the highlighted amount or missing information",
      isUrgent: true,
    };
  }
  if (item.duplicate_status === "potential_duplicate") {
    return {
      summary: "Potential duplicate flagged — requires explicit override or rejection",
      isUrgent: false,
    };
  }
  if (item.validation_status === "warning") {
    return {
      summary: "Pending review · Non-blocking validation warning present",
      isUrgent: false,
    };
  }
  return {
    summary: `Checks passed · Ready for human review (${formatIsoDateDisplay(item.invoice_date)})`,
    isUrgent: false,
  };
}

export interface AttentionQueueCardProps {
  items: AttentionInvoiceItem[];
  needsReviewCount: number;
  activeCurrency: string;
  dateFrom?: string | null;
  dateTo?: string | null;
}

/**
 * Attention Required section matching Figma S-01 (node 7:111).
 * Surfaces only backend-flagged review, extraction-failure, validation, and duplicate items.
 */
export function AttentionQueueCard({
  items,
  needsReviewCount,
  activeCurrency,
  dateFrom,
  dateTo,
}: AttentionQueueCardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <CardTitle as="h2">
          Review next ({needsReviewCount} pending)
        </CardTitle>
        <Button asChild variant="ghost" size="sm" className="text-text-secondary hover:text-text-primary">
          <Link to={"/invoices" + buildQueryString({status:"needs_review",date_from:dateFrom || undefined,date_to:dateTo || undefined})}>
            <span>View pending invoices</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="space-y-2.5">
        {items.length === 0 ? (
          <div className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-status-success-border bg-status-success-bg/50 px-4 py-3 text-[13px] text-status-success-fg">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>No invoices require immediate validation or duplicate review in this period.</span>
          </div>
        ) : (
          items.map((item) => {
            const { summary, isUrgent } = describeAttentionCondition(item);
            const displayAmount =
              item.total_amount !== null
                ? formatCurrency(item.total_amount, item.currency ?? activeCurrency)
                : "Not detected";

            return (
              <div
                key={item.id}
                className={cn(
                  "flex flex-col gap-3 rounded-[var(--radius-sm)] border p-3 sm:flex-row sm:items-center sm:justify-between",
                  isUrgent
                    ? "border-border-warm bg-bg-advisory-warm"
                    : "border-border-default bg-bg-subtle",
                )}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-[14px] leading-[20px] font-medium text-text-primary">
                    {item.invoice_number ?? "Unnumbered Invoice"} —{" "}
                    {item.vendor_name ?? "Unknown Vendor"}
                  </p>
                  <p
                    className={cn(
                      "text-[12px] leading-[16px]",
                      isUrgent ? "text-status-danger-fg" : "text-text-secondary",
                    )}
                  >
                    {summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end sm:gap-3">
                  <span className="font-mono-tabular text-[13px] font-medium text-text-primary">
                    {displayAmount}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.status === "failed" && <StatusBadge domain="invoice" value="failed" />}
                    <StatusBadge domain="validation" value={item.validation_status} />
                    {item.duplicate_status === "potential_duplicate" && (
                      <StatusBadge domain="duplicate" value={item.duplicate_status} />
                    )}
                  </div>

                  <Button asChild size="sm" variant="secondary">
                    <Link to={`/invoices/${item.id}`}>Review</Link>
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
