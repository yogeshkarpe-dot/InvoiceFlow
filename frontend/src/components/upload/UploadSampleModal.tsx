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
import { checkHealth } from "@/lib/api";

export interface UploadSampleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function UploadSampleModal({ open, onOpenChange }: UploadSampleModalProps) {
  const { mode, logout } = useAuth();
  const navigate = useNavigate();
  const workflow = useInvoiceExtraction(open);
  const [liveCapability, setLiveCapability] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    if (!open) return;
    let active = true;
    void checkHealth().then((health) => {
      if (active) setLiveCapability(typeof health.live_extraction_enabled === "boolean" ? health.live_extraction_enabled : null);
    }).catch(() => { if (active) setLiveCapability(null); });
    return () => { active = false; };
  }, [open]);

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
        setLiveCapability(null);
        workflow.resetWorkflow();
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, workflow],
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
    setLiveCapability(null);
    workflow.resetWorkflow();
    onOpenChange(false);
  }, [onOpenChange, workflow]);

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
                Process Invoice — AI Structured Extraction
              </DialogTitle>
              <Badge variant={mode === "user" ? "info" : "secondary"}>
                {mode === "user" ? "Private Workspace" : "Public Demo"}
              </Badge>
            </div>
            <DialogDescription>
              {mode === "user" && liveCapability === true
                ? "Upload a single PDF, PNG, or JPEG invoice (max 5 MB, max 5 pages) for schema-locked Gemini extraction and deterministic accounting validation."
                : "Inspect local file format validation or replay a synthetic demo invoice into your browser session without calling Google Gemini."}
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
                    ? "Live AI extraction is intentionally disabled in this hosted portfolio. Choose a synthetic sample to explore extraction and review without Gemini processing."
                    : "Live extraction availability could not be confirmed. Synthetic samples remain available without Gemini processing. Close and reopen to check again."}
                </p>
                <Button onClick={() => void logout().then(() => workflow.resetWorkflow())}>Sign out and try synthetic samples</Button>
                </div>
              ) : (
              <FileDropzoneCard
                mode={mode}
                selectedFile={workflow.selectedFile}
                validationError={workflow.fileValidationError}
                isBusy={workflow.isBusy}
                onSelectFile={workflow.selectFile}
                onDropFiles={workflow.handleDropFiles}
                onClearFile={workflow.clearFile}
                onSubmitLiveUpload={() => void workflow.submitLiveUpload()}
                onCloseModal={handleCloseImmediate}
              />
              )}
            </div>

            <div className="md:col-span-6">
              {mode === "user" && liveCapability !== true ? (
                <p className="text-sm text-text-secondary">Synthetic samples replay documented invoice fixtures in the public demo. Changes stay in your browser session and do not create private invoices.</p>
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
