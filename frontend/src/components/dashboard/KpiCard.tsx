import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2, Clock, FileText } from "lucide-react";

import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/decimal";
import { cn } from "@/lib/utils";
import type { DashboardSummaryResponse } from "@/types/api";

export interface KpiCardProps {
  metric: string;
  value: string;
  subtext: string;
  to?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: "default" | "info" | "success" | "danger";
  className?: string;
}

const TONE_ICON_STYLE: Record<NonNullable<KpiCardProps["tone"]>, string> = {
  default: "text-text-secondary bg-bg-subtle border-border-default",
  info: "text-brand-primary bg-brand-soft-bg border-brand-soft-border",
  success: "text-status-success-fg bg-status-success-bg border-status-success-border",
  danger: "text-status-danger-fg bg-status-danger-bg border-status-danger-border",
};

/**
 * Reusable Dashboard KPI card matching Figma KpiCard (node 5:40).
 * Preserves JetBrains Mono tabular numerals and zero-fabricated-trends discipline.
 */
export function KpiCard({
  metric,
  value,
  subtext,
  to,
  icon: Icon,
  tone = "default",
  className,
}: KpiCardProps) {
  const cardBody = (
    <Card
      className={cn(
        "flex h-full flex-col justify-between gap-2 px-[18px] py-4 shadow-[var(--shadow-subtle)] transition-colors",
        to && "hover:border-border-strong hover:bg-bg-subtle/40",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[12px] leading-[16px] font-medium tracking-[0.02em] text-text-secondary">
          {metric}
        </p>
        {Icon && (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex size-6 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border",
              TONE_ICON_STYLE[tone],
            )}
          >
            <Icon className="size-3.5" />
          </span>
        )}
      </div>

      <p className="font-mono-tabular truncate text-[21px] leading-[30px] font-bold tracking-[-0.02em] text-text-primary sm:text-[24px] sm:leading-[32px]">
        {value}
      </p>

      <p className="text-[11px] leading-[15px] tracking-[0.01em] text-text-muted">
        {subtext}
      </p>
    </Card>
  );

  if (!to) {
    return cardBody;
  }

  return (
    <Link
      to={to}
      className="block h-full rounded-[var(--radius-md)] focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]"
    >
      {cardBody}
    </Link>
  );
}

export interface KpiCardsGridProps {
  summary: DashboardSummaryResponse;
}

export function KpiCardsGrid({ summary }: KpiCardsGridProps) {
  const { kpis, active_currency, available_currencies, mode } = summary;
  const currencyListLabel =
    available_currencies.length > 1
      ? available_currencies.join(" · ")
      : `${active_currency} scope`;

  const workspaceSuffix = mode === "demo" ? "Synthetic demo" : "Private ledger";
  const flaggedParts: string[] = [];
  if (kpis.failed_count > 0) {
    flaggedParts.push(`${kpis.failed_count} failed`);
  }
  if (kpis.rejected_count > 0) {
    flaggedParts.push(`${kpis.rejected_count} rejected`);
  }
  const flaggedSubtext =
    flaggedParts.length > 0
      ? `Math/dup alerts · ${flaggedParts.join(" · ")}`
      : "Validation errors & duplicate alerts";

  const approvedZeroSpend =
    kpis.approved_spend_amount === "0.00" || kpis.approved_spend_amount === "0";
  const currencyApprovedCount = summary.monthly_spend.reduce(
    (sum, item) => sum + item.invoice_count,
    0,
  );
  let approvedSpendSubtext: string;
  if (kpis.approved_count === 0) {
    approvedSpendSubtext = `0 approved invoices in ${active_currency}`;
  } else if (approvedZeroSpend) {
    approvedSpendSubtext = `0 in ${active_currency} · ${kpis.approved_count} total approved`;
  } else if (available_currencies.length > 1 && currencyApprovedCount > 0) {
    approvedSpendSubtext = `${currencyApprovedCount} approved invoice${currencyApprovedCount === 1 ? "" : "s"} in ${active_currency}`;
  } else {
    approvedSpendSubtext = `${kpis.approved_count} approved invoice${kpis.approved_count === 1 ? "" : "s"} in ${active_currency}`;
  }

  return (
    <section aria-label="Workspace key metrics" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        metric="Total Invoices"
        value={kpis.total_invoices.toLocaleString()}
        subtext={`${currencyListLabel} · ${workspaceSuffix}`}
        to="/invoices"
        icon={FileText}
        tone="default"
      />
      <KpiCard
        metric="Pending Review"
        value={kpis.needs_review_count.toLocaleString()}
        subtext={`${formatCurrency(kpis.needs_review_amount, active_currency)} ${active_currency} awaiting decision`}
        to="/invoices?status=needs_review"
        icon={Clock}
        tone="info"
      />
      <KpiCard
        metric={`Approved Spend (${active_currency})`}
        value={formatCurrency(kpis.approved_spend_amount, active_currency)}
        subtext={approvedSpendSubtext}
        to={`/invoices?status=approved&currency=${encodeURIComponent(active_currency)}`}
        icon={CheckCircle2}
        tone="success"
      />
      <KpiCard
        metric="Flagged Issues"
        value={kpis.flagged_issues_count.toLocaleString()}
        subtext={flaggedSubtext}
        to="/invoices?validation_status=failed"
        icon={AlertTriangle}
        tone={kpis.flagged_issues_count > 0 ? "danger" : "default"}
      />
    </section>
  );
}
