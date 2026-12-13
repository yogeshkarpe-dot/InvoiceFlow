import { validationMessage } from "@/lib/productMessages";
import { AlertCircle, Calculator, CheckCircle2, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { compactDecimalDisplay, formatCurrency } from "@/lib/decimal";
import type {
  EditableLineItemDraft,
  InformationalMathFeedback,
  LineItemFieldErrors,
} from "@/lib/invoiceReviewForm";
import { cn } from "@/lib/utils";
import type { ValidationIssueResponse } from "@/types/api";

export interface LineItemsEditorProps {
  items: EditableLineItemDraft[];
  currency: string | null;
  mathFeedback: InformationalMathFeedback;
  lineErrors: Record<string, LineItemFieldErrors>;
  issuesByField: Record<string, ValidationIssueResponse[]>;
  isEditable: boolean;
  onAddRow: () => void;
  onRemoveRow: (clientKey: string) => void;
  onUpdateRow: (
    clientKey: string,
    field: keyof Omit<EditableLineItemDraft, "clientKey" | "id">,
    value: string,
  ) => void;
  onApplyLineSumToSubtotal: (lineSum: string) => void;
}

function collectRowBackendIssues(
  idx: number,
  issuesByField: Record<string, ValidationIssueResponse[]>,
): ValidationIssueResponse[] {
  const keys = [
    `line_items[${idx}].description`,
    `line_items[${idx}].quantity`,
    `line_items[${idx}].unit_price`,
    `line_items[${idx}].tax_amount`,
    `line_items[${idx}].line_total`,
  ];
  return keys.flatMap((k) => issuesByField[k] ?? []);
}

export function LineItemsEditor({
  items,
  currency,
  mathFeedback,
  lineErrors,
  issuesByField,
  isEditable,
  onAddRow,
  onRemoveRow,
  onUpdateRow,
  onApplyLineSumToSubtotal,
}: LineItemsEditorProps) {
  const sumDisplay = mathFeedback.lineItemsSum
    ? formatCurrency(mathFeedback.lineItemsSum, currency)
    : "Incomplete";

  return (
    <div id="line-items-section" className="space-y-3 border-t border-border-default pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-[13px] font-semibold tracking-tight text-text-primary">
            Extracted Line Items ({items.length})
          </h3>
          <p className="text-[11px] text-text-secondary">
            Informational line total sum:{" "}
            <span className="font-mono-tabular font-medium text-text-primary">
              {sumDisplay}
            </span>
          </p>
        </div>

        {isEditable && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!mathFeedback.lineItemsSum}
              onClick={() => {
                if (mathFeedback.lineItemsSum) {
                  onApplyLineSumToSubtotal(mathFeedback.lineItemsSum);
                }
              }}
              className="h-8 px-2.5 text-[12px] text-brand-primary"
            >
              <Calculator className="size-3.5" aria-hidden="true" />
              <span>Auto-Sum Lines</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onAddRow}
              className="h-8 px-2.5 text-[12px]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add Row</span>
            </Button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-[var(--radius-sm)] border border-dashed border-border-strong bg-bg-subtle p-5 text-center space-y-2">
          <p className="text-[13px] font-medium text-text-primary">
            No extracted line items on this invoice
          </p>
          <p className="text-[12px] text-text-secondary">
            {isEditable
              ? "Add line items matching the source document or leave empty if header-only."
              : "This record has zero line items."}
          </p>
          {isEditable && (
            <Button type="button" size="sm" variant="outline" onClick={onAddRow}>
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add First Line Item</span>
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5" data-testid="line-items-list">
          {items.map((row, idx) => {
            const rowErr = lineErrors[row.clientKey] ?? {};
            const rowMath = mathFeedback.lineFeedbackByKey[row.clientKey];
            const rowBackend = collectRowBackendIssues(idx, issuesByField);

            const hasRowIssue =
              Object.keys(rowErr).length > 0 ||
              Boolean(rowMath?.hasMismatch) ||
              rowBackend.length > 0;

            return (
              <div
                key={row.clientKey}
                data-testid={`line-item-row-${idx}`}
                className={cn(
                  "rounded-[var(--radius-sm)] border p-3 space-y-2.5 transition-colors",
                  hasRowIssue
                    ? "border-status-danger-border bg-status-danger-bg/25"
                    : "border-border-default bg-bg-surface",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-text-secondary">
                      Line #{idx + 1}
                    </span>

                    {rowMath?.hasMismatch ? (
                      <Badge variant="destructive" className="gap-1 text-[10px]">
                        <AlertCircle className="size-3" aria-hidden="true" />
                        <span>Math Mismatch</span>
                      </Badge>
                    ) : !row.line_total.trim() ? (
                      <Badge variant="warning" className="text-[10px]">
                        Total missing
                      </Badge>
                    ) : rowMath?.expectedLineTotal ? (
                      <Badge variant="success" className="gap-1 text-[10px]">
                        <CheckCircle2 className="size-3" aria-hidden="true" />
                        <span>Match</span>
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-[10px]">
                        Entered
                      </Badge>
                    )}

                    {rowMath?.expectedLineTotal && rowMath.hasMismatch && (
                      <span className="font-mono-tabular text-[11px] text-text-secondary">
                        Qty × Rate = {formatCurrency(rowMath.expectedLineTotal, currency)}
                      </span>
                    )}
                  </div>

                  {isEditable && (
                    <IconButton
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove line item ${idx + 1}`}
                      onClick={() => onRemoveRow(row.clientKey)}
                      className="text-text-secondary hover:text-status-danger-fg"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </IconButton>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                  <div className="sm:col-span-12">
                    <Label
                      htmlFor={`line-${row.clientKey}-desc`}
                      className="text-[11px] text-text-secondary"
                    >
                      Description
                    </Label>
                    <Input
                      id={`line-${row.clientKey}-desc`}
                      data-validation-field={`line_items[${idx}].description`}
                      value={row.description}
                      readOnly={!isEditable}
                      disabled={!isEditable}
                      maxLength={2000}
                      placeholder="Line item description"
                      aria-invalid={rowErr.description ? "true" : undefined}
                      onChange={(e) =>
                        onUpdateRow(row.clientKey, "description", e.target.value)
                      }
                      className={cn(
                        "mt-1 h-8 text-[13px]",
                        rowErr.description && "border-status-danger-fg",
                        !isEditable && "bg-bg-muted/80 text-text-secondary",
                      )}
                    />
                    {rowErr.description && (
                      <p className="mt-1 text-[11px] text-status-danger-fg">
                        {rowErr.description}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <Label
                      htmlFor={`line-${row.clientKey}-qty`}
                      className="text-[11px] text-text-secondary"
                    >
                      Qty
                    </Label>
                    <Input
                      id={`line-${row.clientKey}-qty`}
                      data-validation-field={`line_items[${idx}].quantity`}
                      value={isEditable ? row.quantity : compactDecimalDisplay(row.quantity)}
                      readOnly={!isEditable}
                      disabled={!isEditable}
                      placeholder="Not provided"
                      aria-invalid={rowErr.quantity ? "true" : undefined}
                      onChange={(e) =>
                        onUpdateRow(row.clientKey, "quantity", e.target.value)
                      }
                      className={cn(
                        "font-mono-tabular mt-1 h-8 text-[12px]",
                        !row.quantity.trim() &&
                          isEditable &&
                          "border-dashed border-status-warning-border bg-status-warning-bg/40",
                        rowErr.quantity && "border-status-danger-fg",
                        !isEditable && "bg-bg-muted/80 text-text-secondary",
                      )}
                    />
                    {rowErr.quantity && (
                      <p className="mt-1 text-[11px] text-status-danger-fg">
                        {rowErr.quantity}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <Label
                      htmlFor={`line-${row.clientKey}-price`}
                      className="text-[11px] text-text-secondary"
                    >
                      Unit Price
                    </Label>
                    <Input
                      id={`line-${row.clientKey}-price`}
                      data-validation-field={`line_items[${idx}].unit_price`}
                      value={isEditable ? row.unit_price : compactDecimalDisplay(row.unit_price)}
                      readOnly={!isEditable}
                      disabled={!isEditable}
                      placeholder="Not provided"
                      aria-invalid={rowErr.unit_price ? "true" : undefined}
                      onChange={(e) =>
                        onUpdateRow(row.clientKey, "unit_price", e.target.value)
                      }
                      className={cn(
                        "font-mono-tabular mt-1 h-8 text-[12px]",
                        !row.unit_price.trim() &&
                          isEditable &&
                          "border-dashed border-status-warning-border bg-status-warning-bg/40",
                        rowErr.unit_price && "border-status-danger-fg",
                        !isEditable && "bg-bg-muted/80 text-text-secondary",
                      )}
                    />
                    {rowErr.unit_price && (
                      <p className="mt-1 text-[11px] text-status-danger-fg">
                        {rowErr.unit_price}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <Label
                      htmlFor={`line-${row.clientKey}-tax`}
                      className="text-[11px] text-text-secondary"
                    >
                      Line Tax
                    </Label>
                    <Input
                      id={`line-${row.clientKey}-tax`}
                      data-validation-field={`line_items[${idx}].tax_amount`}
                      value={row.tax_amount}
                      readOnly={!isEditable}
                      disabled={!isEditable}
                      placeholder="Not provided"
                      aria-invalid={rowErr.tax_amount ? "true" : undefined}
                      onChange={(e) =>
                        onUpdateRow(row.clientKey, "tax_amount", e.target.value)
                      }
                      className={cn(
                        "font-mono-tabular mt-1 h-8 text-[12px]",
                        !row.tax_amount.trim() &&
                          isEditable &&
                          "border-dashed border-status-warning-border bg-status-warning-bg/40",
                        rowErr.tax_amount && "border-status-danger-fg",
                        !isEditable && "bg-bg-muted/80 text-text-secondary",
                      )}
                    />
                    {rowErr.tax_amount && (
                      <p className="mt-1 text-[11px] text-status-danger-fg">
                        {rowErr.tax_amount}
                      </p>
                    )}
                  </div>

                  <div className="sm:col-span-3">
                    <Label
                      htmlFor={`line-${row.clientKey}-total`}
                      className="text-[11px] text-text-secondary"
                    >
                      Line Total
                    </Label>
                    <Input
                      id={`line-${row.clientKey}-total`}
                      data-validation-field={`line_items[${idx}].line_total`}
                      value={row.line_total}
                      readOnly={!isEditable}
                      disabled={!isEditable}
                      placeholder="Not provided"
                      aria-invalid={rowErr.line_total ? "true" : undefined}
                      onChange={(e) =>
                        onUpdateRow(row.clientKey, "line_total", e.target.value)
                      }
                      className={cn(
                        "font-mono-tabular mt-1 h-8 text-[12px]",
                        !row.line_total.trim() &&
                          isEditable &&
                          "border-dashed border-status-warning-border bg-status-warning-bg/40",
                        (rowErr.line_total || rowMath?.hasMismatch) && "border-status-danger-fg",
                        !isEditable && "bg-bg-muted/80 text-text-secondary",
                      )}
                    />
                    {rowErr.line_total && (
                      <p className="mt-1 text-[11px] text-status-danger-fg">
                        {rowErr.line_total}
                      </p>
                    )}
                  </div>
                </div>

                {rowBackend.length > 0 && (
                  <div className="space-y-0.5 text-[11px] text-status-danger-fg">
                    {rowBackend.map((issue, bIdx) => (
                      <p key={`${issue.code}-${bIdx}`}>

                        {validationMessage(issue)}

                      </p>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
