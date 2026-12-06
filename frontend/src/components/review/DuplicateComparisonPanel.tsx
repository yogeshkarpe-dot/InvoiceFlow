import * as React from "react";
import { ArrowLeftRight, Copy, ExternalLink, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api";
import { formatCurrency } from "@/lib/decimal";
import {
  applyDemoSandboxToInvoiceDetail,
  getDemoSandboxExtractedDetail,
} from "@/lib/demoSandboxInvoices";
import { describeDuplicateSignal } from "@/lib/invoiceWorkflow";
import { getInvoiceDetail } from "@/services/invoicesApi";
import type {
  DuplicateMatchResponse,
  InvoiceDetailResponse,
  WorkspaceMode,
} from "@/types/api";

export interface DuplicateComparisonPanelProps {
  invoice: InvoiceDetailResponse;
  mode: WorkspaceMode;
  canApproveWithOverride: boolean;
  approveBlockedReason: string | null;
  canReject: boolean;
  onOpenOverrideApprove: () => void;
  onOpenConfirmDuplicateReject: () => void;
}

interface CandidateFetchState {
  status: "idle" | "loading" | "loaded" | "error";
  detail?: InvoiceDetailResponse;
  errorMessage?: string;
}

export function DuplicateComparisonPanel({
  invoice,
  mode,
  canApproveWithOverride,
  approveBlockedReason,
  canReject,
  onOpenOverrideApprove,
  onOpenConfirmDuplicateReject,
}: DuplicateComparisonPanelProps) {
  const [expandedMatchId, setExpandedMatchId] = React.useState<string | null>(null);
  const [candidatesById, setCandidatesById] = React.useState<
    Record<string, CandidateFetchState>
  >({});

  const matches: DuplicateMatchResponse[] = React.useMemo(() => {
    if (invoice.duplicate_details.length > 0) {
      return invoice.duplicate_details;
    }
    if (invoice.duplicate_status === "potential_duplicate" && invoice.duplicate_of_invoice_id) {
      return [
        {
          matched_invoice_id: invoice.duplicate_of_invoice_id,
          matched_invoice_number: null,
          matched_vendor_name: null,
          signal_type: "near_duplicate",
          severity: "medium",
          reason:
            "Flagged as a potential duplicate candidate in this workspace. Inspect or compare candidate details before deciding.",
        },
      ];
    }
    return [];
  }, [
    invoice.duplicate_details,
    invoice.duplicate_of_invoice_id,
    invoice.duplicate_status,
  ]);

  const handleToggleCompare = async (candidateId: string) => {
    if (expandedMatchId === candidateId) {
      setExpandedMatchId(null);
      return;
    }
    setExpandedMatchId(candidateId);

    if (candidatesById[candidateId]?.status === "loaded" || candidatesById[candidateId]?.status === "loading") {
      return;
    }

    setCandidatesById((prev) => ({
      ...prev,
      [candidateId]: { status: "loading" },
    }));

    try {
      if (mode === "demo") {
        const localDemo = getDemoSandboxExtractedDetail(candidateId);
        if (localDemo) {
          setCandidatesById((prev) => ({
            ...prev,
            [candidateId]: { status: "loaded", detail: localDemo },
          }));
          return;
        }
      }

      const raw = await getInvoiceDetail(mode, candidateId);
      const resolved =
        mode === "demo" ? applyDemoSandboxToInvoiceDetail(candidateId, raw) : raw;
      if (!resolved) {
        setCandidatesById((prev) => ({
          ...prev,
          [candidateId]: {
            status: "error",
            errorMessage: "Matched invoice was removed from this demo sandbox.",
          },
        }));
        return;
      }

      setCandidatesById((prev) => ({
        ...prev,
        [candidateId]: { status: "loaded", detail: resolved },
      }));
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError && err.status === 404
          ? "Matched candidate invoice is unavailable or belongs outside this workspace."
          : err instanceof Error
            ? err.message
            : "Unable to load matching candidate invoice.";
      setCandidatesById((prev) => ({
        ...prev,
        [candidateId]: { status: "error", errorMessage: msg },
      }));
    }
  };

  const hasExactSignal = matches.some((m) => describeDuplicateSignal(m.signal_type).isExactSignal);
  const currentVendor = invoice.vendor_name_extracted ?? invoice.vendor?.name ?? "Not detected";
  const currentAmount = formatCurrency(invoice.total_amount, invoice.currency);

  return (
    <Alert variant="warning" hideIcon data-testid="duplicate-detection-alert">
      <Copy className="mt-0.5 size-4 shrink-0 text-status-warning-fg" aria-hidden="true" />
      <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span>
            {hasExactSignal
              ? "Potential Exact Duplicate Match Detected"
              : "Potential Duplicate Candidate Flagged"}
          </span>
          <Badge variant="warning" className="text-[10px]">
            Not Confirmed Automatically
          </Badge>
        </span>
      </AlertTitle>

      <AlertDescription className="space-y-3">
        <p className="text-[12px] text-text-secondary">
          {hasExactSignal
            ? "Deterministic exact file hash or normalized vendor/invoice-number matching triggered. Review candidate records before overriding or rejecting."
            : "Heuristic near-duplicate signals triggered (±3 day window). Standard approval is paused until you inspect the candidate and either confirm an override justification or reject the duplicate."}
        </p>

        {matches.length > 0 && (
          <ul className="space-y-2.5">
            {matches.map((match, idx) => {
              const meta = describeDuplicateSignal(match.signal_type);
              const isExpanded = expandedMatchId === match.matched_invoice_id;
              const candidateState = candidatesById[match.matched_invoice_id];

              return (
                <li
                  key={`${match.matched_invoice_id}-${idx}`}
                  data-testid={`duplicate-candidate-card-${idx}`}
                  className="rounded-[var(--radius-xs)] border border-status-warning-border/80 bg-bg-surface p-3 text-[12px] space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={meta.isExactSignal ? "destructive" : "warning"}
                          className="text-[10px]"
                        >
                          {meta.badgeLabel}
                        </Badge>
                        <span className="font-mono-tabular text-[11px] font-semibold text-text-secondary">
                          {meta.severityLabel}
                        </span>
                      </div>
                      <p className="font-medium text-text-primary">{match.reason}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-text-secondary">
                        <span>
                          Candidate ID:{" "}
                          <code className="font-mono-tabular text-text-primary">
                            {match.matched_invoice_id.slice(0, 8)}…
                          </code>
                        </span>
                        {match.matched_invoice_number && (
                          <span>
                            Invoice #:{" "}
                            <strong className="font-mono-tabular text-text-primary">
                              {match.matched_invoice_number}
                            </strong>
                          </span>
                        )}
                        {match.matched_vendor_name && (
                          <span>Vendor: {match.matched_vendor_name}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleToggleCompare(match.matched_invoice_id)}
                        aria-expanded={isExpanded}
                        className="h-7 px-2 text-[11px]"
                      >
                        <ArrowLeftRight className="size-3" aria-hidden="true" />
                        <span>{isExpanded ? "Hide Comparison" : "Compare Side-by-Side"}</span>
                      </Button>

                      <Button
                        asChild
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px] text-brand-primary"
                      >
                        <Link to={`/invoices/${match.matched_invoice_id}`}>
                          <span>
                            Inspect Matched {match.matched_invoice_number ?? "Invoice"}
                          </span>
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div
                      className="rounded-[var(--radius-xs)] border border-border-default bg-bg-subtle p-2.5 space-y-2"
                      data-testid={`duplicate-comparison-panel-${idx}`}
                    >
                      {candidateState?.status === "loading" && (
                        <div className="flex items-center gap-2 text-[12px] text-text-secondary py-2">
                          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                          <span>Loading authorized candidate invoice snapshot...</span>
                        </div>
                      )}

                      {candidateState?.status === "error" && (
                        <p className="text-[12px] text-status-danger-fg">
                          {candidateState.errorMessage}
                        </p>
                      )}

                      {candidateState?.status === "loaded" && candidateState.detail && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead>
                              <tr className="border-b border-border-default text-text-secondary">
                                <th className="py-1 pr-2 font-medium">Attribute</th>
                                <th className="py-1 px-2 font-medium">Current Invoice</th>
                                <th className="py-1 pl-2 font-medium">Matched Candidate</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border-default/60">
                              <tr>
                                <td className="py-1.5 pr-2 font-medium text-text-secondary">Vendor</td>
                                <td className="py-1.5 px-2 text-text-primary">{currentVendor}</td>
                                <td className="py-1.5 pl-2 text-text-primary">
                                  {candidateState.detail.vendor_name_extracted ??
                                    candidateState.detail.vendor?.name ??
                                    "Not detected"}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5 pr-2 font-medium text-text-secondary">
                                  Invoice #
                                </td>
                                <td className="py-1.5 px-2 font-mono-tabular text-text-primary">
                                  {invoice.invoice_number ?? "null"}
                                </td>
                                <td className="py-1.5 pl-2 font-mono-tabular text-text-primary">
                                  {candidateState.detail.invoice_number ?? "null"}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5 pr-2 font-medium text-text-secondary">
                                  Invoice Date
                                </td>
                                <td className="py-1.5 px-2 font-mono-tabular text-text-primary">
                                  {invoice.invoice_date ?? "null"}
                                </td>
                                <td className="py-1.5 pl-2 font-mono-tabular text-text-primary">
                                  {candidateState.detail.invoice_date ?? "null"}
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5 pr-2 font-medium text-text-secondary">
                                  Grand Total
                                </td>
                                <td className="py-1.5 px-2 font-mono-tabular text-text-primary">
                                  {currentAmount} ({invoice.currency ?? "—"})
                                </td>
                                <td className="py-1.5 pl-2 font-mono-tabular text-text-primary">
                                  {formatCurrency(
                                    candidateState.detail.total_amount,
                                    candidateState.detail.currency,
                                  )}{" "}
                                  ({candidateState.detail.currency ?? "—"})
                                </td>
                              </tr>
                              <tr>
                                <td className="py-1.5 pr-2 font-medium text-text-secondary">Status</td>
                                <td className="py-1.5 px-2">
                                  <StatusBadge domain="invoice" value={invoice.status} />
                                </td>
                                <td className="py-1.5 pl-2">
                                  <StatusBadge
                                    domain="invoice"
                                    value={candidateState.detail.status}
                                  />
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {(invoice.status === "needs_review" || invoice.status === "failed") && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-status-warning-border/60 pt-2">
            <span className="text-[11px] text-text-secondary">
              {approveBlockedReason && !canApproveWithOverride
                ? approveBlockedReason
                : "Permitted actions: inspect candidate, correct fields to clear conflict, reject duplicate, or override with written justification."}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {canReject && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={onOpenConfirmDuplicateReject}
                  className="h-7 px-2.5 text-[11px]"
                >
                  <XCircle className="size-3.5" aria-hidden="true" />
                  <span>Confirm Duplicate &amp; Reject...</span>
                </Button>
              )}

              <Button
                type="button"
                size="sm"
                variant="success"
                disabled={!canApproveWithOverride}
                onClick={onOpenOverrideApprove}
                className="h-7 px-2.5 text-[11px]"
              >
                <ShieldAlert className="size-3.5" aria-hidden="true" />
                <span>Approve with Override...</span>
              </Button>
            </div>
          </div>
        )}
      </AlertDescription>
    </Alert>
  );
}
