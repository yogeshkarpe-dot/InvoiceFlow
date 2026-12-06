import { BarChart3, Building2, PieChart as PieChartIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/decimal";
import { formatMonthShort, toNumericChartValue } from "@/lib/demoSandboxDashboard";
import type { MonthlySpendItem, StatusBreakdownItem, TopVendorItem } from "@/types/api";

interface MonthlyChartDatum {
  month: string;
  shortLabel: string;
  approvedAmount: string;
  invoiceCount: number;
  numericAmount: number;
  isPeak: boolean;
}

interface VendorChartDatum {
  vendorName: string;
  shortVendorName: string;
  approvedAmount: string;
  invoiceCount: number;
  numericAmount: number;
}

interface StatusChartDatum {
  status: string;
  label: string;
  count: number;
  color: string;
  percentage: number;
}

const ANIMATE_CHARTS = import.meta.env.MODE !== "test";

const STATUS_STYLE_MAP: Record<string, { label: string; color: string }> = {
  approved: { label: "Approved", color: "#047857" },
  needs_review: { label: "Pending Review", color: "#1D4ED8" },
  rejected: { label: "Rejected", color: "#B91C1C" },
  failed: { label: "Failed", color: "#DC2626" },
  extracting: { label: "Extracting", color: "#0284C7" },
  uploaded: { label: "Uploaded", color: "#64748B" },
};

function formatCompactAxisTick(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return "0";
  }
  if (Math.abs(value) >= 1000) {
    const k = value / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${Math.round(value)}`;
}

function MonthlySpendTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: MonthlyChartDatum }>;
  currency: string;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-surface px-3 py-2 shadow-[var(--shadow-floating)]">
      <p className="text-[12px] font-semibold text-text-primary">{item.month}</p>
      <p className="font-mono-tabular mt-0.5 text-[13px] font-semibold text-brand-primary">
        {formatCurrency(item.approvedAmount, currency)}
      </p>
      <p className="text-[11px] text-text-secondary">
        {item.invoiceCount} approved invoice{item.invoiceCount === 1 ? "" : "s"}
      </p>
    </div>
  );
}

function TopVendorTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: VendorChartDatum }>;
  currency: string;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-surface px-3 py-2 shadow-[var(--shadow-floating)]">
      <p className="text-[12px] font-semibold text-text-primary">{item.vendorName}</p>
      <p className="font-mono-tabular mt-0.5 text-[13px] font-semibold text-brand-primary">
        {formatCurrency(item.approvedAmount, currency)}
      </p>
      <p className="text-[11px] text-text-secondary">
        {item.invoiceCount} approved invoice{item.invoiceCount === 1 ? "" : "s"}
      </p>
    </div>
  );
}

function StatusTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: StatusChartDatum }>;
}) {
  if (!active || !payload?.length || !payload[0]?.payload) {
    return null;
  }
  const item = payload[0].payload;
  return (
    <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-surface px-3 py-2 shadow-[var(--shadow-floating)]">
      <p className="text-[12px] font-semibold text-text-primary">{item.label}</p>
      <p className="font-mono-tabular mt-0.5 text-[13px] font-semibold text-text-primary">
        {item.count} ({item.percentage}%)
      </p>
    </div>
  );
}

function ChartEmptyBox({
  icon: Icon,
  message,
}: {
  icon: React.ComponentType<{ className?: string }>;
  message: string;
}) {
  return (
    <div className="flex h-[200px] flex-col items-center justify-center rounded-[var(--radius-sm)] border border-dashed border-border-default bg-bg-subtle/60 px-4 text-center">
      <Icon className="mb-2 size-5 text-text-muted" aria-hidden="true" />
      <p className="text-[12px] leading-[17px] text-text-secondary">{message}</p>
    </div>
  );
}

export interface SpendChartsProps {
  activeCurrency: string;
  monthlySpend: MonthlySpendItem[];
  topVendors: TopVendorItem[];
  statusBreakdown: StatusBreakdownItem[];
  totalInvoices: number;
}

export function SpendCharts({
  activeCurrency,
  monthlySpend,
  topVendors,
  statusBreakdown,
  totalInvoices,
}: SpendChartsProps) {
  const maxMonthlyNumeric = monthlySpend.reduce((maxVal, item) => {
    const val = toNumericChartValue(item.approved_amount);
    return val > maxVal ? val : maxVal;
  }, 0);

  const monthlyData: MonthlyChartDatum[] = monthlySpend.map((item) => {
    const num = toNumericChartValue(item.approved_amount);
    return {
      month: item.month,
      shortLabel: formatMonthShort(item.month),
      approvedAmount: item.approved_amount,
      invoiceCount: item.invoice_count,
      numericAmount: num,
      isPeak: maxMonthlyNumeric > 0 && num === maxMonthlyNumeric,
    };
  });

  const vendorData: VendorChartDatum[] = topVendors.map((v) => ({
    vendorName: v.vendor_name,
    shortVendorName:
      v.vendor_name.length > 18 ? `${v.vendor_name.slice(0, 17).trimEnd()}…` : v.vendor_name,
    approvedAmount: v.approved_amount,
    invoiceCount: v.invoice_count,
    numericAmount: toNumericChartValue(v.approved_amount),
  }));

  const statusData: StatusChartDatum[] = statusBreakdown
    .filter((item) => item.count > 0)
    .map((item) => {
      const style = STATUS_STYLE_MAP[item.status] ?? {
        label: item.status,
        color: "#64748B",
      };
      const pct = totalInvoices > 0 ? Math.round((item.count / totalInvoices) * 100) : 0;
      return {
        status: item.status,
        label: style.label,
        count: item.count,
        color: style.color,
        percentage: pct,
      };
    });

  return (
    <section
      aria-label="Financial and status visualizations"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12"
    >
      {/* 1. Monthly Approved Spend Trend */}
      <Card className="flex flex-col xl:col-span-5">
        <CardHeader className="pb-2">
          <CardTitle>Monthly Approved Spend ({activeCurrency})</CardTitle>
        </CardHeader>
        <CardContent className="flex-1">
          {monthlyData.length === 0 ? (
            <ChartEmptyBox
              icon={BarChart3}
              message={`No approved ${activeCurrency} invoices recorded for this period.`}
            />
          ) : (
            <>
              <div
                className="h-[205px] w-full"
                role="img"
                aria-label={`Monthly approved spend bar chart in ${activeCurrency}`}
              >
                <ResponsiveContainer
                  width="100%"
                  height={205}
                  minWidth={180}
                  initialDimension={{ width: 420, height: 205 }}
                >
                  <BarChart
                    data={monthlyData}
                    margin={{ top: 10, right: 8, left: -12, bottom: 2 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="shortLabel"
                      tickLine={false}
                      axisLine={{ stroke: "#E2E8F0" }}
                      tick={{ fill: "#475569", fontSize: 11 }}
                    />
                    <YAxis
                      domain={[0, "auto"]}
                      tickFormatter={formatCompactAxisTick}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#64748B", fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: "#F1F5F9" }}
                      content={<MonthlySpendTooltip currency={activeCurrency} />}
                    />
                    <Bar
                      dataKey="numericAmount"
                      maxBarSize={40}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={ANIMATE_CHARTS}
                    >
                      {monthlyData.map((entry) => (
                        <Cell
                          key={entry.month}
                          fill={entry.isPeak ? "#1D4ED8" : "#BFDBFE"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="sr-only">
                {monthlyData.map((item) => (
                  <li key={item.month}>
                    {item.month}: {formatCurrency(item.approvedAmount, activeCurrency)} across{" "}
                    {item.invoiceCount} approved invoices.
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* 2. Top Vendors by Approved Volume */}
      <Card className="flex flex-col xl:col-span-4">
        <CardHeader className="pb-2">
          <CardTitle>Top Vendors by Volume ({activeCurrency})</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-2">
          {vendorData.length === 0 ? (
            <ChartEmptyBox
              icon={Building2}
              message={`No vendor spend recorded in ${activeCurrency}.`}
            />
          ) : (
            <>
              <div
                className="h-[155px] w-full"
                role="img"
                aria-label={`Top vendors bar chart in ${activeCurrency}`}
              >
                <ResponsiveContainer
                  width="100%"
                  height={155}
                  minWidth={180}
                  initialDimension={{ width: 340, height: 155 }}
                >
                  <BarChart
                    data={vendorData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 0 }}
                  >
                    <XAxis type="number" domain={[0, "auto"]} hide />
                    <YAxis
                      type="category"
                      dataKey="shortVendorName"
                      width={120}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#0F172A", fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: "#F8FAFC" }}
                      content={<TopVendorTooltip currency={activeCurrency} />}
                    />
                    <Bar
                      dataKey="numericAmount"
                      barSize={12}
                      radius={[0, 4, 4, 0]}
                      fill="#1D4ED8"
                      background={{ fill: "#F1F5F9", radius: 4 }}
                      isAnimationActive={ANIMATE_CHARTS}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-1 border-t border-border-default pt-2 text-[12px]">
                {vendorData.slice(0, 3).map((v) => (
                  <li key={v.vendorName} className="flex items-center justify-between gap-2">
                    <span className="truncate text-text-secondary">{v.vendorName}</span>
                    <span className="font-mono-tabular shrink-0 font-medium text-text-primary">
                      {formatCurrency(v.approvedAmount, activeCurrency)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {/* 3. Invoice Status Distribution */}
      <Card className="flex flex-col md:col-span-2 xl:col-span-3">
        <CardHeader className="pb-2">
          <CardTitle>Status Distribution</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col justify-between gap-2">
          {statusData.length === 0 ? (
            <ChartEmptyBox
              icon={PieChartIcon}
              message="No invoice statuses recorded in this date range."
            />
          ) : (
            <>
              <div
                className="relative h-[135px] w-full"
                role="img"
                aria-label={`Invoice status distribution across ${totalInvoices} invoices`}
              >
                <ResponsiveContainer
                  width="100%"
                  height={135}
                  minWidth={150}
                  initialDimension={{ width: 240, height: 135 }}
                >
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={34}
                      outerRadius={54}
                      paddingAngle={2}
                      stroke="none"
                      isAnimationActive={ANIMATE_CHARTS}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<StatusTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-tabular text-[16px] leading-tight font-bold text-text-primary">
                    {totalInvoices}
                  </span>
                  <span className="text-[10px] text-text-muted">total</span>
                </div>
              </div>

              <ul className="space-y-1 border-t border-border-default pt-2 text-[12px]">
                {statusData.map((entry) => (
                  <li key={entry.status} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-text-secondary">
                      <span
                        aria-hidden="true"
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="truncate">{entry.label}</span>
                    </span>
                    <span className="font-mono-tabular shrink-0 font-medium text-text-primary">
                      {entry.count}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
