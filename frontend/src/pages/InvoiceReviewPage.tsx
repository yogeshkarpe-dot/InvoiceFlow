import * as React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { FeatureErrorBoundary } from "@/components/feedback/ErrorBoundary";
import { useShellHeader } from "@/components/layout/shell-context";
import {
  InvoiceAuditAndJsonTabs,
  type WorkbenchSubTab,
} from "@/components/review/InvoiceAuditAndJsonTabs";
import { InvoiceDocumentViewer } from "@/components/review/InvoiceDocumentViewer";
import { ReviewStepHeader } from "@/components/review/ReviewStepHeader";
import { ValidationIssuesPanel } from "@/components/review/ValidationIssuesPanel";
import {
  ApproveInvoiceDialog,
  DuplicateOverrideDialog,
  RejectInvoiceDialog,
} from "@/components/review/WorkflowDecisionModals";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useInvoiceDocument } from "@/hooks/useInvoiceDocument";
import { useInvoiceReview } from "@/hooks/useInvoiceReview";
import { useUnsavedNavigationGuard } from "@/hooks/useUnsavedNavigationGuard";
import { ApiClientError } from "@/lib/api";
import { formatCurrency } from "@/lib/decimal";
import {
  computeInformationalMath,
  createStableLineKey,
  groupBackendIssuesByField,
  type EditableLineItemDraft,
  type InvoiceReviewFormDraft,
} from "@/lib/invoiceReviewForm";
import {
  evaluateApprovalEligibility,
  resolveValidationFieldTarget,
} from "@/lib/invoiceWorkflow";
import { cn } from "@/lib/utils";

type MobileViewMode = WorkbenchSubTab | "document";

export function InvoiceReviewPage() {
  const { id } = useParams<{ id: string }>();
  const { setHeaderMeta } = useShellHeader();

  const review = useInvoiceReview(id);
  const docState = useInvoiceDocument(review.invoice, review.mode, review.userId);
  const navGuard = useUnsavedNavigationGuard(
    review.isDirty && !review.isSaving && !review.isSubmittingDecision,
  );

  const [desktopTab, setDesktopTab] = React.useState<WorkbenchSubTab>("fields");
  const [mobileView, setMobileView] = React.useState<MobileViewMode>("fields");
  const [tabletDocExpanded, setTabletDocExpanded] = React.useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = React.useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = React.useState(false);
  const [duplicateOverrideDialogOpen, setDuplicateOverrideDialogOpen] = React.useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = React.useState(false);

  const invoice = review.invoice;
  const draft = review.draft;

  const approvalEligibility = React.useMemo(
    () =>
      invoice
        ? evaluateApprovalEligibility({
            invoice,
            isDirty: review.isDirty,
            mode: review.mode,
            hasUser: Boolean(review.userId),
          })
        : {
            canApprove: false,
            canReject: false,
            requiresDuplicateOverride: false,
            blockCode: null,
            blockReason: null,
          },
    [invoice, review.isDirty, review.mode, review.userId],
  );

  const handleJumpToField = React.useCallback((field: string) => {
    setDesktopTab("fields");
    setMobileView("fields");
    const target = resolveValidationFieldTarget(field);
    window.requestAnimationFrame(() => {
      const element = target.domId
        ? document.getElementById(target.domId)
        : target.dataAttrField
          ? document.querySelector<HTMLElement>(
              `[data-validation-field="${target.dataAttrField}"]`,
            )
          : null;
      if (element) {
        element.scrollIntoView?.({ behavior: "smooth", block: "center" });
        if (typeof element.focus === "function") {
          element.focus();
        }
      }
    });
  }, []);

  const handleOpenApproveFlow = React.useCallback(() => {
    if (!approvalEligibility.canApprove) return;
    review.clearDecisionError();
    if (approvalEligibility.requiresDuplicateOverride) {
      setDuplicateOverrideDialogOpen(true);
    } else {
      setApproveDialogOpen(true);
    }
  }, [approvalEligibility.canApprove, approvalEligibility.requiresDuplicateOverride, review]);

  const handleOpenRejectFlow = React.useCallback(() => {
    if (!approvalEligibility.canReject) return;
    review.clearDecisionError();
    setRejectDialogOpen(true);
  }, [approvalEligibility.canReject, review]);

  // Keep shell header synchronized cleanly with active invoice without clobbering edits
  React.useEffect(() => {
    const vendorLabel =
      invoice?.vendor_name_extracted ?? invoice?.vendor?.name ?? null;
    const invNumber = invoice?.invoice_number ?? null;

    setHeaderMeta({
      title: invNumber
        ? `${invNumber}${vendorLabel ? ` — ${vendorLabel}` : ""}`
        : "Invoice Review Workbench",
      breadcrumbs: [
        { label: "Invoices", to: "/invoices" },
        { label: invNumber ?? id ?? "Review" },
      ],
      actionSlot: invoice ? (
        <div className="hidden sm:flex flex-wrap items-center gap-1.5">
          <StatusBadge domain="invoice" value={invoice.status} />
          <StatusBadge domain="validation" value={invoice.validation_status} />
          {review.isDirty && (
            <Badge variant="warning" className="text-[11px]">
              Unsaved Changes
            </Badge>
          )}
        </div>
      ) : undefined,
    });
  }, [id, invoice, review.isDirty, setHeaderMeta]);

  const issuesByField = React.useMemo(
    () => groupBackendIssuesByField(invoice?.validation_issues ?? []),
    [invoice?.validation_issues],
  );

  const mathFeedback = React.useMemo(
    () =>
      draft
        ? computeInformationalMath(draft)
        : {
            lineFeedbackByKey: {},
            lineItemsSum: null,
            lineTaxSum: null,
            expectedTotal: null,
            extractedTotal: null,
            totalDeltaSigned: null,
            hasTotalMismatch: false,
          },
    [draft],
  );

  const handleFieldChange = React.useCallback(
    <K extends keyof Omit<InvoiceReviewFormDraft, "line_items">>(
      field: K,
      value: string,
    ) => {
      review.setDraft((prev) => (prev ? { ...prev, [field]: value } : prev));
    },
    [review],
  );

  const handleAddRow = React.useCallback(() => {
    review.setDraft((prev) =>
      prev
        ? {
            ...prev,
            line_items: [
              ...prev.line_items,
              {
                clientKey: createStableLineKey(),
                id: null,
                description: "",
                quantity: "",
                unit_price: "",
                tax_amount: "",
                line_total: "",
              },
            ],
          }
        : prev,
    );
  }, [review]);

  const handleRemoveRow = React.useCallback(
    (clientKey: string) => {
      review.setDraft((prev) =>
        prev
          ? {
              ...prev,
              line_items: prev.line_items.filter((row) => row.clientKey !== clientKey),
            }
          : prev,
      );
    },
    [review],
  );

  const handleUpdateRow = React.useCallback(
    (
      clientKey: string,
      field: keyof Omit<EditableLineItemDraft, "clientKey" | "id">,
      value: string,
    ) => {
      review.setDraft((prev) =>
        prev
          ? {
              ...prev,
              line_items: prev.line_items.map((row) =>
                row.clientKey === clientKey ? { ...row, [field]: value } : row,
              ),
            }
          : prev,
      );
    },
    [review],
  );

  const handleApplyLineSumToSubtotal = React.useCallback(
    (lineSum: string) => {
      review.setDraft((prev) =>
        prev ? { ...prev, subtotal_amount: lineSum } : prev,
      );
    },
    [review],
  );

  const handleConfirmDiscard = () => {
    setDiscardDialogOpen(false);
    review.discardChanges();
  };

  // Loading Skeleton State
  if (review.isLoading) {
    return (
      <div className="space-y-4" aria-label="Loading invoice workbench">
        {review.isSlowWake && (
          <Alert variant="info" hideIcon>
            <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <AlertTitle>Waking backend service...</AlertTitle>
            <AlertDescription>
              The backend may take 15–30 seconds on cold start before loading invoice details.
            </AlertDescription>
          </Alert>
        )}
        <Skeleton className="h-14 w-full rounded-[var(--radius-md)]" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-[540px] lg:col-span-6 rounded-[var(--radius-md)]" />
          <Skeleton className="h-[540px] lg:col-span-6 rounded-[var(--radius-md)]" />
        </div>
      </div>
    );
  }

  // Error / Missing / Unauthorized Invoice State
  if (review.loadError && !invoice) {
    const isNotFound =
      review.loadError instanceof ApiClientError && review.loadError.status === 404;
    const isAuthErr =
      review.loadError instanceof ApiClientError && review.loadError.status === 401;

    if (isNotFound) {
      return (
        <Card className="mx-auto max-w-[640px] p-6 space-y-4">
          <Alert variant="warning">
            <AlertTitle>Invoice Not Found</AlertTitle>
            <AlertDescription>
              This invoice does not exist in your active{" "}
              {review.mode === "demo" ? "Public Demo" : "Private Workspace"}, or it belongs
              to another user workspace.
            </AlertDescription>
          </Alert>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="default" size="sm">
              <Link to="/invoices">
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                <span>Back to Invoices</span>
              </Link>
            </Button>
          </div>
        </Card>
      );
    }

    return (
      <ErrorState
        title={isAuthErr ? "Authentication required" : "Could not load invoice"}
        message={review.loadError.message}
        onRetry={review.reloadFromServer}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isAuthErr && (
              <Button asChild variant="default" size="sm">
                <Link to="/login">Sign In →</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link to="/invoices">Back to Invoices</Link>
            </Button>
          </div>
        }
      />
    );
  }

  if (!invoice || !draft) {
    return null;
  }

  const effectiveCurrency = draft.currency.trim().toUpperCase() || invoice.currency;
  const vendorLabel = invoice.vendor_name_extracted ?? invoice.vendor?.name ?? null;
  const workbenchHeading = invoice.invoice_number
    ? `${invoice.invoice_number}${vendorLabel ? ` — ${vendorLabel}` : ""}`
    : "Invoice Review Workbench";

  return (
    <div className="space-y-4" data-testid="invoice-review-workbench">
      {/* Top navigation & Demo Sandbox notice */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="px-2 text-text-secondary">
          <Link to="/invoices">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Invoices</span>
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 sm:hidden">
            <StatusBadge domain="invoice" value={invoice.status} />
            <StatusBadge domain="validation" value={invoice.validation_status} />
          </span>
          {review.mode === "demo" && (
            <Badge variant="warning" className="text-[11px]">
              Public Demo Sandbox (Session-Only Edits)
            </Badge>
          )}
          <span className="font-mono-tabular text-[11px] text-text-secondary">
            ID: {invoice.id.slice(0, 8)}…
          </span>
        </div>
      </div>

      {/* Single semantic <h1> inside <main> (visible on tablet/mobile; visually unified with top bar on desktop) */}
      <h1 className="text-[18px] leading-[24px] font-semibold tracking-[-0.015em] text-text-primary lg:sr-only">
        {workbenchHeading}
      </h1>

      {/* Direction 3 Warm Advisory 3-Step Header */}
      <ReviewStepHeader
        invoice={invoice}
        isDirty={review.isDirty}
        canApprove={approvalEligibility.canApprove}
      />

      {review.isSlowWake && (
        <Alert variant="info" hideIcon>
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <AlertTitle>Waking backend service...</AlertTitle>
          <AlertDescription>
            Server response is taking slightly longer than usual. Your unsaved edits remain safe.
          </AlertDescription>
        </Alert>
      )}

      {/* Tablet (< 1024px, >= 768px) Collapsible Source Document Accordion (Figma R-01) */}
      <div className="hidden md:block lg:hidden">
        <Card className="p-3.5 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-medium text-text-primary">
              Source Document:{" "}
              <span className="font-mono-tabular">{invoice.original_filename}</span> •{" "}
              {formatCurrency(invoice.total_amount, effectiveCurrency)}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setTabletDocExpanded((prev) => !prev)}
            >
              {tabletDocExpanded ? (
                <>
                  <span>Hide Document</span>
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>Expand Document</span>
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </>
              )}
            </Button>
          </div>
          {tabletDocExpanded && (
            <FeatureErrorBoundary
              title="Document preview unavailable"
              message="The source preview encountered a rendering error. Form fields and review decisions remain usable."
              errorCode="DOCUMENT_VIEWER_ERROR"
              resetKey={invoice.id}
            >
              <InvoiceDocumentViewer
                invoice={invoice}
                mode={review.mode}
                docState={docState}
              />
            </FeatureErrorBoundary>
          )}
        </Card>
      </div>

      {/* Mobile (< 768px) Top Segmented Mode Tabs (Figma R-02: Fields & Math | Document | Audit | JSON) */}
      <div className="lg:hidden">
        <div
          role="tablist"
          aria-label="Mobile review view switcher"
          className="grid grid-cols-4 gap-1 rounded-[var(--radius-sm)] bg-bg-muted p-1"
        >
          {(
            [
              { id: "fields", label: "Fields" },
              { id: "document", label: "Document" },
              { id: "audit", label: `Audit (${invoice.audit_events.length})` },
              { id: "raw_json", label: "JSON" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mobileView === item.id}
              onClick={() => {
                setMobileView(item.id);
                if (item.id !== "document") {
                  setDesktopTab(item.id);
                }
              }}
              className={cn(
                "rounded-[var(--radius-xs)] px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer",
                mobileView === item.id
                  ? "bg-bg-surface text-brand-primary shadow-[var(--shadow-subtle)]"
                  : "text-text-secondary hover:text-text-primary",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split-Screen Desktop Workbench (12 cols: 6 Left Document / 6 Right Review Form) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Pane: Desktop always visible & sticky; Mobile visible when Document tab active */}
        <section
          aria-labelledby="workbench-doc-heading"
          className={cn(
            "lg:col-span-6 lg:block lg:sticky lg:top-[68px] lg:self-start",
            mobileView === "document" ? "block lg:hidden" : "hidden",
          )}
        >
          <h2 id="workbench-doc-heading" className="sr-only">
            Source Document Preview
          </h2>
          <FeatureErrorBoundary
            title="Document preview unavailable"
            message="The source preview encountered a rendering error. Form fields and review decisions remain usable."
            errorCode="DOCUMENT_VIEWER_ERROR"
            resetKey={invoice.id}
          >
            <InvoiceDocumentViewer
              invoice={invoice}
              mode={review.mode}
              docState={docState}
            />
          </FeatureErrorBoundary>
        </section>

        {/* Right Pane: Workbench Form, Validation Alerts, Line Items & Action Footer */}
        <section
          aria-labelledby="workbench-fields-heading"
          className={cn(
            "lg:col-span-6",
            mobileView === "document" ? "hidden lg:block" : "block",
          )}
        >
          <h2 id="workbench-fields-heading" className="sr-only">
            Validation and Extracted Fields
          </h2>
          <Card className="p-4 sm:p-5 space-y-4 shadow-[var(--shadow-card)]">
            <ValidationIssuesPanel
              invoice={invoice}
              mode={review.mode}
              isDirty={review.isDirty}
              isEditable={review.isEditable}
              approvalEligibility={approvalEligibility}
              onJumpToField={handleJumpToField}
              onOpenApprove={handleOpenApproveFlow}
              onOpenReject={handleOpenRejectFlow}
            />

            {/* Background newer server change notice while user has unsaved edits */}
            {review.staleServerUpdated && !review.concurrencyConflict && (
              <Alert variant="warning">
                <AlertTitle>Newer server revision detected</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    The server record updated while you have unsaved edits. Your form inputs were
                    preserved.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={review.reloadFromServer}
                  >
                    Reload Latest
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* Optimistic Concurrency Conflict Resolution (409 STALE_UPDATE) */}
            {review.concurrencyConflict && (
              <Alert variant="destructive" data-testid="concurrency-conflict-alert">
                <AlertTitle>Concurrent Update Conflict (STALE_UPDATE)</AlertTitle>
                <AlertDescription className="space-y-2.5">
                  <p>{review.concurrencyConflict.message}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void review.syncBaselineKeepEdits()}
                    >
                      Reload Baseline &amp; Keep My Edits
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={review.reloadFromServer}
                    >
                      Discard My Edits &amp; Reload Server Data
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* General Save / Revalidate Error Banner */}
            {review.saveError && !review.concurrencyConflict && (
              <Alert variant="destructive" data-testid="save-error-alert">
                <AlertTitle>Unable to save corrections</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>{review.saveError}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={review.clearSaveError}
                  >
                    Dismiss
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {/* Workbench Sub-Tabs (hidden tablist bar on <768px where mobile top switcher controls tab) */}
            <InvoiceAuditAndJsonTabs
              activeTab={desktopTab}
              onTabChange={(nextTab) => {
                setDesktopTab(nextTab);
                setMobileView(nextTab);
              }}
              invoice={invoice}
              draft={draft}
              validationErrors={review.validationErrors}
              issuesByField={issuesByField}
              mathFeedback={mathFeedback}
              isEditable={review.isEditable}
              onFieldChange={handleFieldChange}
              onAddRow={handleAddRow}
              onRemoveRow={handleRemoveRow}
              onUpdateRow={handleUpdateRow}
              onApplyLineSumToSubtotal={handleApplyLineSumToSubtotal}
            />

            {/* Action Footer Bar (inline on mobile to prevent occluding workbench cards; sticky on tablet md) */}
            <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-muted p-3 md:sticky md:bottom-0 md:z-10 lg:static">
              {review.isEditable ? (
                <div className="space-y-2.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        disabled={
                          review.isSaving ||
                          review.isRevalidating ||
                          review.isSubmittingDecision ||
                          !review.isDirty
                        }
                        onClick={() => void review.saveCorrections()}
                      >
                        <Save className="size-3.5" aria-hidden="true" />
                        <span>
                          {review.isSaving ? "Saving Corrections..." : "Save Changes"}
                        </span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          review.isSaving ||
                          review.isRevalidating ||
                          review.isSubmittingDecision
                        }
                        onClick={() => void review.revalidateNow()}
                      >
                        <RefreshCw
                          className={cn(
                            "size-3.5",
                            review.isRevalidating && "animate-spin",
                          )}
                          aria-hidden="true"
                        />
                        <span>
                          {review.isRevalidating ? "Validating..." : "Re-validate"}
                        </span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={
                          !review.isDirty ||
                          review.isSaving ||
                          review.isSubmittingDecision
                        }
                        onClick={() => setDiscardDialogOpen(true)}
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>Discard Changes</span>
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {approvalEligibility.canReject && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            review.isSaving ||
                            review.isRevalidating ||
                            review.isSubmittingDecision
                          }
                          onClick={handleOpenRejectFlow}
                          className="border-status-danger-border text-status-danger-fg hover:bg-status-danger-bg hover:text-status-danger-fg"
                        >
                          <XCircle className="size-3.5" aria-hidden="true" />
                          <span>Reject...</span>
                        </Button>
                      )}

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex">
                            <Button
                              type="button"
                              variant="success"
                              size="sm"
                              disabled={
                                !approvalEligibility.canApprove ||
                                review.isSaving ||
                                review.isRevalidating ||
                                review.isSubmittingDecision
                              }
                              onClick={handleOpenApproveFlow}
                            >
                              {approvalEligibility.requiresDuplicateOverride ? (
                                <ShieldAlert className="size-3.5" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {approvalEligibility.requiresDuplicateOverride
                                  ? "Approve with Override..."
                                  : "Approve Invoice"}
                              </span>
                            </Button>
                          </span>
                        </TooltipTrigger>
                        {!approvalEligibility.canApprove && approvalEligibility.blockReason && (
                          <TooltipContent className="max-w-[280px]">
                            {approvalEligibility.blockReason}
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </div>
                  </div>

                  <p
                    className="text-[11px] text-text-secondary"
                    data-testid="approval-eligibility-note"
                  >
                    {!approvalEligibility.canApprove && approvalEligibility.blockReason
                      ? approvalEligibility.blockReason
                      : approvalEligibility.requiresDuplicateOverride
                        ? "Accounting checks passed — duplicate override confirmation & justification required to approve."
                        : "Validated cleanly • Explicit confirmation required to approve (does not execute payment)."}
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-text-secondary">
                  <span className="inline-flex items-center gap-1.5 font-medium text-text-primary">
                    <ShieldCheck className="size-4 text-status-success-fg" aria-hidden="true" />
                    {review.isFinalized
                      ? `Finalized record (${invoice.status_label}) — read-only audit mode`
                      : `Status '${invoice.status_label}' is currently read-only`}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={review.reloadFromServer}
                  >
                    <RefreshCw className="size-3.5" aria-hidden="true" />
                    <span>Refresh</span>
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </section>
      </div>

      {/* Discard Local Edits Confirmation Dialog */}
      <Dialog open={discardDialogOpen} onOpenChange={setDiscardDialogOpen}>
        <DialogContent className="max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Discard unsaved corrections?</DialogTitle>
            <DialogDescription>
              All unsaved field and line-item edits on{" "}
              <span className="font-mono-tabular font-medium text-text-primary">
                {invoice.invoice_number ?? invoice.original_filename}
              </span>{" "}
              will revert to the last saved values.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDiscardDialogOpen(false)}
            >
              Keep Editing
            </Button>
            <Button type="button" variant="destructive" onClick={handleConfirmDiscard}>
              Discard Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unsaved Navigation Protection Confirmation Dialog */}
      <Dialog
        open={navGuard.dialogOpen}
        onOpenChange={(open) => {
          if (!open) navGuard.cancelLeave();
        }}
      >
        <DialogContent className="max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Leave without saving changes?</DialogTitle>
            <DialogDescription>
              You have unsaved invoice corrections on this workbench. Navigating away will
              discard your unpersisted changes.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={navGuard.cancelLeave}>
              Stay on Workbench
            </Button>
            <Button type="button" variant="destructive" onClick={navGuard.confirmLeave}>
              Discard &amp; Leave
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Standard Approval Confirmation Dialog (S-04e) */}
      <ApproveInvoiceDialog
        open={approveDialogOpen}
        invoice={invoice}
        mode={review.mode}
        isSubmitting={review.isSubmittingDecision}
        submitError={review.decisionError}
        onOpenChange={(next) => {
          if (!next) review.clearDecisionError();
          setApproveDialogOpen(next);
        }}
        onConfirm={async (notes) => {
          const ok = await review.approveInvoiceNow({ notes });
          if (ok) setApproveDialogOpen(false);
        }}
      />

      {/* Duplicate Override Approval Confirmation Dialog (M-02) */}
      <DuplicateOverrideDialog
        open={duplicateOverrideDialogOpen}
        invoice={invoice}
        mode={review.mode}
        isSubmitting={review.isSubmittingDecision}
        submitError={review.decisionError}
        onOpenChange={(next) => {
          if (!next) review.clearDecisionError();
          setDuplicateOverrideDialogOpen(next);
        }}
        onConfirmOverride={async ({ duplicate_override_reason, notes }) => {
          const ok = await review.approveInvoiceNow({
            confirm_duplicate_override: true,
            duplicate_override_reason,
            notes,
          });
          if (ok) setDuplicateOverrideDialogOpen(false);
        }}
      />

      {/* Permanent Rejection Dialog (M-03) */}
      <RejectInvoiceDialog
        open={rejectDialogOpen}
        invoice={invoice}
        mode={review.mode}
        isDirty={review.isDirty}
        isSubmitting={review.isSubmittingDecision}
        submitError={review.decisionError}
        onOpenChange={(next) => {
          if (!next) review.clearDecisionError();
          setRejectDialogOpen(next);
        }}
        onConfirmReject={async (rejectionReason) => {
          const ok = await review.rejectInvoiceNow(rejectionReason);
          if (ok) setRejectDialogOpen(false);
        }}
      />
    </div>
  );
}
