import { ArrowRight, Cpu, FileCheck2, RefreshCw, ShieldAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { DemoSampleSummary, WorkspaceMode } from "@/types/api";

interface SampleVisualSpec {
  subtitle: string;
  subtitleClass: string;
  caption: string;
}

const SAMPLE_VISUAL_SPECS: Record<string, SampleVisualSpec> = {
  "northstar-clean": {
    subtitle: "Clean USD Invoice • All math valid",
    subtitleClass: "text-[#047857]",
    caption: "INV-2026-1042  •  $1,540.00  •  PDF",
  },
  "cascade-supply-eur": {
    subtitle: "EUR invoice • Payment due date missing",
    subtitleClass: "text-[#B45309]",
    caption: "INV-EU-2026-219  •  €1,011.50  •  PDF",
  },
  "metro-multipage": {
    subtitle: "Multi-page PDF (2 pages) • Subtotal match",
    subtitleClass: "text-[#1D4ED8]",
    caption: "INV-MES-2026-410  •  $2,014.00  •  PDF",
  },
  "apex-missing-tax": {
    subtitle: "Invoice total needs review",
    subtitleClass: "text-[#B91C1C]",
    caption: "INV-2026-884  •  Extracted $1,390.00  •  PDF",
  },
};

export interface DemoSampleFixtureListProps {
  mode: WorkspaceMode;
  samples: DemoSampleSummary[];
  loading: boolean;
  error: string | null;
  isBusy: boolean;
  activeSampleKey: string | null;
  onRetrySamples: () => void;
  onSelectSample: (sampleKey: string) => void;
}

export function DemoSampleFixtureList({
  mode,
  samples,
  loading,
  error,
  isBusy,
  activeSampleKey,
  onRetrySamples,
  onSelectSample,
}: DemoSampleFixtureListProps) {
  if (mode === "user") {
    return (
      <div className="flex h-full flex-col justify-between gap-3.5">
        <div className="space-y-1">
          <h3 className="text-[15px] leading-[22px] font-semibold text-text-primary">
            How invoice processing works
          </h3>
          <p className="text-[13px] leading-[18px] text-text-secondary">
            Read invoice details and check the amounts before making a decision.
          </p>
        </div>

        <div className="space-y-2.5">
          <div className="rounded-[var(--radius-md)] border border-border-default bg-bg-subtle/70 p-3.5">
            <div className="flex items-start gap-2.5">
              <FileCheck2
                className="mt-0.5 size-4 shrink-0 text-brand-primary"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="text-[13px] font-semibold text-text-primary">
                  1. Check the file
                </p>
                <p className="text-[12px] leading-[17px] text-text-secondary">
                  Choose a PDF, JPG or PNG up to 5 MB and 5 PDF pages.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] border border-border-default bg-bg-subtle/70 p-3.5">
            <div className="flex items-start gap-2.5">
              <Cpu className="mt-0.5 size-4 shrink-0 text-brand-primary" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="text-[13px] font-semibold text-text-primary">
                  2. Read invoice details
                </p>
                <p className="text-[12px] leading-[17px] text-text-secondary">
                  Reads supplier details, line items and invoice amounts. Review any missing information.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[var(--radius-md)] border border-border-default bg-bg-subtle/70 p-3.5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert
                className="mt-0.5 size-4 shrink-0 text-status-warning-fg"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="text-[13px] font-semibold text-text-primary">
                  3. Check amounts and possible duplicates
                </p>
                <p className="text-[12px] leading-[17px] text-text-secondary">
                  Review calculated amounts and possible duplicates before approving or rejecting.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="sample-invoice-list" tabIndex={-1} className="flex h-full flex-col gap-3">
      <div className="space-y-0.5">
        <h3 className="text-[15px] leading-[22px] font-semibold text-text-primary">
          Try a sample invoice
        </h3>
        <p className="text-[12px] leading-[17px] text-text-secondary">
          Explore fictional invoices. Changes stay in this tab—no live AI processing
          and no changes to other users' invoices.
        </p>
      </div>

      {loading && (
        <div className="space-y-2.5" aria-label="Loading sample invoices">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="rounded-[var(--radius-md)] border border-border-default bg-bg-surface px-4 py-3.5"
            >
              <Skeleton className="h-4 w-44" />
              <Skeleton className="mt-2 h-3.5 w-52" />
              <Skeleton className="mt-2 h-3 w-40" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <Alert variant="destructive">
          <AlertTitle>Sample library unavailable</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={onRetrySamples}>
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Try again</span>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {!loading && !error && (
        <div className="space-y-2.5">
          {samples.map((sample) => {
            const spec = SAMPLE_VISUAL_SPECS[sample.sample_key];
            const isSelected = activeSampleKey === sample.sample_key;
            return (
              <button
                key={sample.sample_key}
                type="button"
                disabled={isBusy}
                onClick={() => onSelectSample(sample.sample_key)}
                className={cn(
                  "group flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border bg-bg-surface px-4 py-3 text-left transition-colors cursor-pointer",
                  "border-border-default hover:border-brand-primary/55 hover:bg-bg-subtle",
                  "focus-visible:outline-none focus-visible:shadow-[var(--shadow-focus-cobalt)]",
                  "disabled:pointer-events-none disabled:opacity-60",
                  isSelected && "border-brand-primary bg-brand-soft-bg/40",
                )}
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[14px] leading-[19px] font-semibold text-text-primary">
                    {sample.title}
                  </p>
                  <p
                    className={cn(
                      "text-[12px] leading-[17px] font-medium",
                      spec?.subtitleClass ?? "text-brand-primary",
                    )}
                  >
                    {spec?.subtitle ?? sample.description}
                  </p>
                  <p className="font-mono-tabular truncate text-[12px] leading-[17px] text-text-secondary">
                    {spec?.caption ?? sample.filename}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-brand-primary">
                  <span>Run</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
