import * as React from "react";
import { Check, Clock, Code2, Copy, FileEdit } from "lucide-react";

import { AuditEventCard } from "@/components/audit/AuditEventCard";
import { Button } from "@/components/ui/button";
import { ExtractedInfoForm } from "@/components/review/ExtractedInfoForm";
import { LineItemsEditor } from "@/components/review/LineItemsEditor";
import type {
  EditableLineItemDraft,
  InformationalMathFeedback,
  InvoiceReviewFormDraft,
  ReviewFormValidationResult,
} from "@/lib/invoiceReviewForm";
import { cn } from "@/lib/utils";
import type { InvoiceDetailResponse, ValidationIssueResponse } from "@/types/api";

export type WorkbenchSubTab = "fields" | "audit" | "raw_json";

export interface InvoiceAuditAndJsonTabsProps {
  activeTab: WorkbenchSubTab;
  onTabChange: (tab: WorkbenchSubTab) => void;
  invoice: InvoiceDetailResponse;
  draft: InvoiceReviewFormDraft;
  validationErrors: ReviewFormValidationResult;
  issuesByField: Record<string, ValidationIssueResponse[]>;
  mathFeedback: InformationalMathFeedback;
  isEditable: boolean;
  onFieldChange: <K extends keyof Omit<InvoiceReviewFormDraft, "line_items">>(
    field: K,
    value: string,
  ) => void;
  onAddRow: () => void;
  onRemoveRow: (clientKey: string) => void;
  onUpdateRow: (
    clientKey: string,
    field: keyof Omit<EditableLineItemDraft, "clientKey" | "id">,
    value: string,
  ) => void;
  onApplyLineSumToSubtotal: (lineSum: string) => void;
}

export function InvoiceAuditAndJsonTabs({
  activeTab,
  onTabChange,
  invoice,
  draft,
  validationErrors,
  issuesByField,
  mathFeedback,
  isEditable,
  onFieldChange,
  onAddRow,
  onRemoveRow,
  onUpdateRow,
  onApplyLineSumToSubtotal,
}: InvoiceAuditAndJsonTabsProps) {
  const [copiedJson, setCopiedJson] = React.useState(false);

  const rawJsonString = React.useMemo(() => {
    if (!invoice.raw_extraction_json) return null;
    try {
      return JSON.stringify(invoice.raw_extraction_json, null, 2);
    } catch {
      return null;
    }
  }, [invoice.raw_extraction_json]);

  const handleCopyJson = async () => {
    if (!rawJsonString || typeof navigator === "undefined" || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(rawJsonString);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard write unavailable in headless contexts.
    }
  };

  return (
    <div className="space-y-4">
      {/* Figma S-04 Segmented Tabs (Extracted Fields & Math | Audit Trail (N) | Raw AI JSON) */}
      <div
        role="tablist"
        aria-label="Invoice workbench inspection sections"
        className="inline-flex flex-wrap items-center gap-1.5 rounded-[var(--radius-sm)] bg-bg-muted p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "fields"}
          onClick={() => onTabChange("fields")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer",
            activeTab === "fields"
              ? "bg-bg-surface text-brand-primary shadow-[var(--shadow-subtle)]"
              : "text-text-secondary hover:text-text-primary",
          )}
        >
          <FileEdit className="size-3.5" aria-hidden="true" />
          <span>Extracted Fields &amp; Math</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "audit"}
          onClick={() => onTabChange("audit")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer",
            activeTab === "audit"
              ? "bg-bg-surface text-brand-primary shadow-[var(--shadow-subtle)]"
              : "text-text-secondary hover:text-text-primary",
          )}
        >
          <Clock className="size-3.5" aria-hidden="true" />
          <span>Audit Trail ({invoice.audit_events.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "raw_json"}
          onClick={() => onTabChange("raw_json")}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[var(--radius-xs)] px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer",
            activeTab === "raw_json"
              ? "bg-bg-surface text-brand-primary shadow-[var(--shadow-subtle)]"
              : "text-text-secondary hover:text-text-primary",
          )}
        >
          <Code2 className="size-3.5" aria-hidden="true" />
          <span>Raw AI JSON</span>
        </button>
      </div>

      {activeTab === "fields" && (
        <div role="tabpanel" aria-label="Extracted Fields & Math" className="space-y-4">
          <ExtractedInfoForm
            invoice={invoice}
            draft={draft}
            validationErrors={validationErrors}
            issuesByField={issuesByField}
            mathFeedback={mathFeedback}
            isEditable={isEditable}
            onFieldChange={onFieldChange}
          />
          <LineItemsEditor
            items={draft.line_items}
            currency={draft.currency.trim().toUpperCase() || invoice.currency}
            mathFeedback={mathFeedback}
            lineErrors={validationErrors.lineErrors}
            issuesByField={issuesByField}
            isEditable={isEditable}
            onAddRow={onAddRow}
            onRemoveRow={onRemoveRow}
            onUpdateRow={onUpdateRow}
            onApplyLineSumToSubtotal={onApplyLineSumToSubtotal}
          />
        </div>
      )}

      {activeTab === "audit" && (
        <div
          role="tabpanel"
          aria-label="Invoice Audit Trail"
          className="space-y-2.5"
          data-testid="invoice-audit-trail"
        >
          {invoice.audit_events.length === 0 ? (
            <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-4 text-[13px] text-text-secondary">
              No audit events recorded for this invoice yet.
            </div>
          ) : (
            invoice.audit_events.map((ev) => (
              <AuditEventCard key={ev.id} event={ev} showInvoiceLink={false} />
            ))
          )}
        </div>
      )}

      {activeTab === "raw_json" && (
        <div
          role="tabpanel"
          aria-label="Raw Extraction JSON"
          className="space-y-2.5"
          data-testid="invoice-raw-json"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[12px] text-text-secondary">
              Model:{" "}
              <span className="font-mono-tabular font-medium text-text-primary">
                {invoice.ai_model ?? "Not recorded"}
              </span>{" "}
              • Prompt version:{" "}
              <span className="font-mono-tabular font-medium text-text-primary">
                {invoice.ai_prompt_version ?? "N/A"}
              </span>
            </div>

            {rawJsonString && (
              <Button type="button" size="sm" variant="outline" onClick={() => void handleCopyJson()}>
                {copiedJson ? (
                  <>
                    <Check className="size-3.5 text-status-success-fg" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" aria-hidden="true" />
                    <span>Copy JSON</span>
                  </>
                )}
              </Button>
            )}
          </div>

          {rawJsonString ? (
            <pre className="font-mono-tabular max-h-[520px] overflow-auto rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-3.5 text-[12px] leading-[18px] text-text-primary">
              {rawJsonString}
            </pre>
          ) : (
            <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-4 text-[13px] text-text-secondary">
              No raw extraction JSON recorded for this invoice.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
