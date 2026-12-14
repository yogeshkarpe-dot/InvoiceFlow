import * as React from "react";
import { Check, Copy } from "lucide-react";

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
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import type { InvoiceDetailResponse, ValidationIssueResponse } from "@/types/api";

export type WorkbenchSubTab = "fields" | "audit" | "raw_json";

export interface InvoiceAuditAndJsonTabsProps {
  showTabs?: boolean;
  panelIdPrefix?: string;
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
  showTabs = true,
  panelIdPrefix,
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
  const generatedId = React.useId();
  const tabsId = panelIdPrefix ?? generatedId;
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
      {showTabs && <SegmentedTabs id={tabsId} label="Invoice workbench inspection sections" value={activeTab}
        items={[{value:"fields",label:"Invoice details"},{value:"audit",label:`Audit Trail (${invoice.audit_events.length})`}]}
        onChange={onTabChange} />}

        <div role="tabpanel" hidden={activeTab !== "fields"} id={`${tabsId}-panel-fields`} aria-labelledby={`${tabsId}-tab-fields`} tabIndex={0} className="space-y-4">
        {activeTab === "fields" && <>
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
        </>}
        </div>

        <div
          role="tabpanel"
          hidden={activeTab !== "audit"}
          id={`${tabsId}-panel-audit`}
          aria-labelledby={`${tabsId}-tab-audit`}
          tabIndex={0}
          className="space-y-2.5"
          data-testid="invoice-audit-trail"
        >
          {activeTab === "audit" && (invoice.audit_events.length === 0 ? (
            <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-4 text-[13px] text-text-secondary">
              No audit events recorded for this invoice yet.
            </div>
          ) : (
            invoice.audit_events.map((ev) => (
              <AuditEventCard key={ev.id} event={ev} showInvoiceLink={false} />
            ))
          ))}
        </div>

      <details className="space-y-2 rounded-[var(--radius-sm)] border border-border-default p-3">
        <summary className="cursor-pointer text-sm text-text-secondary">Technical extraction details</summary>
        <p className="text-xs text-text-secondary">Troubleshooting information. Any extraction score is an estimate or sample value, not measured accuracy.</p>
        <div
          aria-label="Technical extraction details"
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
                    <span>Copy details</span>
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
              No technical extraction details are available for this invoice.
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
