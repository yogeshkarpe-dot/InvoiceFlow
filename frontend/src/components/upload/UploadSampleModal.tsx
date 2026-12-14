import * as React from "react";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DemoSampleFixtureList } from "@/components/upload/DemoSampleFixtureList";
import { ExtractionProgressPanel } from "@/components/upload/ExtractionProgressPanel";
import { FileDropzoneCard } from "@/components/upload/FileDropzoneCard";
import { useAuth } from "@/contexts/auth-context";
import { useInvoiceExtraction } from "@/hooks/useInvoiceExtraction";
import { cn } from "@/lib/utils";
import { useCapabilities } from "@/hooks/useCapabilities";
import { requestWorkspaceChange } from "@/hooks/useUnsavedNavigationGuard";

export interface UploadSampleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadSampleModal({ open, onOpenChange }: UploadSampleModalProps) {
  const { mode, logout } = useAuth();
  const switchingRef = React.useRef(false);
  const [switching, setSwitching] = React.useState(false);
  const navigate = useNavigate();
  const workflow = useInvoiceExtraction(open);
  const capability = useCapabilities(open);
  const liveCapability = capability.status === "ready" ? capability.liveExtraction : null;

  const activeSample = React.useMemo(
    () =>
      workflow.activeSampleKey
        ? workflow.demoSamples.find((s) => s.sample_key === workflow.activeSampleKey) ?? null
        : null,
    [workflow.activeSampleKey, workflow.demoSamples],
  );

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && workflow.isBusy) {
        return;
      }
      if (!nextOpen) {
        capability.reset();
        workflow.resetWorkflow();
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, workflow, capability],
  );

  const handleOpenReview = React.useCallback(
    (invoiceId: string) => {
      workflow.resetWorkflow();
      onOpenChange(false);
      navigate(`/invoices/${invoiceId}`);
    },
    [navigate, onOpenChange, workflow],
  );

  const handleCloseImmediate = React.useCallback(() => {
    if (workflow.isBusy) return;
    capability.reset();
    workflow.resetWorkflow();
    onOpenChange(false);
  }, [onOpenChange, workflow, capability]);

  const isSelectionView = workflow.stage === "idle";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        hideCloseButton
        onEscapeKeyDown={(event) => {
          if (workflow.isBusy) {
            event.preventDefault();
          }
        }}
        onInteractOutside={(event) => {
          if (workflow.isBusy) {
            event.preventDefault();
          }
        }}
        className={cn(
          "max-h-[90vh] overflow-y-auto p-6",
          isSelectionView ? "max-w-[860px]" : "max-w-[620px]",
        )}
      >
        <DialogHeader className="flex-row items-start justify-between gap-4 space-y-0">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-[18px] leading-[26px] font-semibold text-text-primary">
                {mode === "user" && liveCapability === true ? "Add invoice" : "Try a sample invoice"}
              </DialogTitle>
              <Badge variant={mode === "user" ? "info" : "secondary"}>
                {mode === "user" ? "Private Workspace" : "Demo mode"}
              </Badge>
            </div>
            <DialogDescription>
              {mode === "user" && liveCapability === true
                ? "Choose a PDF, JPG or PNG invoice up to 5 MB and 5 PDF pages. Review the extracted details before approving."
                : mode === "user" ? "Explore fictional invoices in demo mode. Your private invoices will not change."
                : "Choose a sample to explore invoice review. Sample invoices contain fictional business data."}
            </DialogDescription>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={workflow.isBusy}
            onClick={handleCloseImmediate}
            className="shrink-0 text-text-secondary hover:text-text-primary"
          >
            Close
          </Button>
        </DialogHeader>

        {isSelectionView ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
            <div className="md:col-span-6">
              {mode === "user" && liveCapability !== true ? (
                <div className="space-y-3">
                <p role="status" className="rounded-[var(--radius-sm)] border border-border-default bg-bg-muted p-4 text-sm text-text-secondary">
                  {liveCapability === false
                    ? "Live invoice processing is intentionally disabled in this hosted demo. Explore sample invoices in demo mode."
                    : capability.status === "loading" ? "Checking invoice processing availability..." : "Invoice processing availability could not be checked. Close and reopen to try again, or explore samples."}
                </p>
                <Button disabled={switching} aria-busy={switching} onClick={() => requestWorkspaceChange(() => {
                  if (switchingRef.current) return;
                  switchingRef.current = true; setSwitching(true);
                  void logout().then(() => {
                    workflow.resetWorkflow(); onOpenChange(false); navigate("/");
                    requestAnimationFrame(() => document.getElementById("main-content")?.focus());
                  }).finally(() => { switchingRef.current = false; setSwitching(false); });
                })}>{switching ? "Opening demo…" : "Sign out and open demo"}</Button>
                </div>
              ) : (
              mode === "user" ? <FileDropzoneCard
                mode={mode}
                selectedFile={workflow.selectedFile}
                validationError={workflow.fileValidationError}
                isBusy={workflow.isBusy}
                onSelectFile={workflow.selectFile}
                onDropFiles={workflow.handleDropFiles}
                onClearFile={workflow.clearFile}
                onSubmitLiveUpload={() => void workflow.submitLiveUpload()}
                onCloseModal={handleCloseImmediate}
              /> : <p className="text-sm text-text-secondary">Choose a sample invoice to review fictional business data. Your changes stay in this tab; reset demo to start again. No file upload or live AI processing is needed.</p>
              )}
            </div>

            <div className="md:col-span-6">
              {mode === "user" && liveCapability !== true ? (
                <p className="text-sm text-text-secondary">Opening demo signs you out. Samples use fictional data; changes stay in this tab and do not enter your private invoice list.</p>
              ) : (
              <DemoSampleFixtureList
                mode={mode}
                samples={workflow.demoSamples}
                loading={workflow.demoSamplesLoading}
                error={workflow.demoSamplesError}
                isBusy={workflow.isBusy}
                activeSampleKey={workflow.activeSampleKey}
                onRetrySamples={workflow.loadDemoSamples}
                onSelectSample={(sampleKey) => void workflow.submitDemoSample(sampleKey)}
              />
              )}
            </div>
          </div>
        ) : (
          <ExtractionProgressPanel
            mode={mode}
            stage={workflow.stage}
            selectedFile={workflow.selectedFile}
            activeSample={activeSample}
            uploadPercent={workflow.uploadPercent}
            isSlowWake={workflow.isSlowWake}
            isBusy={workflow.isBusy}
            result={workflow.result}
            effectiveDemoDuplicateStatus={workflow.effectiveDemoDuplicateStatus}
            reconciledInvoice={workflow.reconciledInvoice}
            errorInfo={workflow.errorInfo}
            onCancel={() => workflow.resetWorkflow({ preserveFile: true })}
            onRetry={() => void workflow.retryLastOperation()}
            onBackToDropzone={() => workflow.resetWorkflow({ preserveFile: true })}
            onProcessAnother={() => workflow.resetWorkflow({ preserveFile: false })}
            onOpenReview={handleOpenReview}
            onCloseModal={handleCloseImmediate}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
