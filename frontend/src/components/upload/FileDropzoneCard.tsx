import * as React from "react";
import {
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import {
  detectFriendlyFileType,
  FILE_INPUT_ACCEPT,
  formatFileSize,
  getFileExtension,
} from "@/lib/uploadValidation";
import { cn } from "@/lib/utils";
import type { WorkspaceMode } from "@/types/api";

export interface FileDropzoneCardProps {
  mode: WorkspaceMode;
  selectedFile: File | null;
  validationError: string | null;
  isBusy: boolean;
  onSelectFile: (file: File | null) => void;
  onDropFiles: (files: FileList | File[]) => void;
  onClearFile: () => void;
  onSubmitLiveUpload: () => void;
  onCloseModal: () => void;
}

function isImagePreviewCandidate(file: File): boolean {
  const mime = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime === "image/png" || mime === "image/jpeg" || mime === "image/jpg") {
    return true;
  }
  const ext = getFileExtension(file.name);
  return ext === ".png" || ext === ".jpg" || ext === ".jpeg";
}

export function FileDropzoneCard({
  mode,
  selectedFile,
  validationError,
  isBusy,
  onSelectFile,
  onDropFiles,
  onClearFile,
  onSubmitLiveUpload,
  onCloseModal,
}: FileDropzoneCardProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const dragDepthRef = React.useRef(0);
  const [isDragActive, setIsDragActive] = React.useState(false);

  const objectUrl = useObjectUrl(selectedFile);
  const isImage = selectedFile ? isImagePreviewCandidate(selectedFile) : false;

  const openFilePicker = () => {
    if (isBusy) return;
    inputRef.current?.click();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file) {
      onSelectFile(file);
    }
    // Reset input value so picking the same file again after clearing fires onChange cleanly.
    event.currentTarget.value = "";
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isBusy) return;
    dragDepthRef.current += 1;
    setIsDragActive(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isBusy) return;
    event.dataTransfer.dropEffect = "copy";
    if (!isDragActive) {
      setIsDragActive(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragActive(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragActive(false);
    if (isBusy) return;
    if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
      onDropFiles(event.dataTransfer.files);
    }
  };

  return (
    <div
      data-testid="invoice-dropzone"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "flex h-full flex-col justify-between gap-4 rounded-[var(--radius-md)] border-[1.5px] border-dashed p-5 transition-colors",
        isDragActive
          ? "border-brand-primary bg-brand-soft-bg/50"
          : validationError
            ? "border-status-danger-border bg-bg-subtle"
            : "border-brand-soft-border bg-bg-subtle",
      )}
    >
      <div className="space-y-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-brand-soft-bg text-brand-primary">
              <UploadCloud className="size-4" aria-hidden="true" />
            </div>
            <h3 className="text-[15px] leading-[22px] font-semibold text-text-primary">
              Live AI Upload (Authenticated User Workspace)
            </h3>
          </div>
          <p className="text-[13px] leading-[19px] text-text-secondary">
            Drop PDF, PNG, or JPEG invoice here (max 5 MB, max 5 PDF pages). Validated via
            magic bytes &amp; <span className="font-mono-tabular">pypdf</span>
            {mode === "demo" ? " (Sign in required)." : "."}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept={FILE_INPUT_ACCEPT}
          onChange={handleInputChange}
          aria-label="Choose invoice file (PDF, PNG, or JPEG)"
          className="sr-only"
          disabled={isBusy}
        />

        {!selectedFile ? (
          <div className="flex flex-col items-start gap-2.5 rounded-[var(--radius-sm)] border border-border-default bg-bg-surface/90 p-3.5">
            <p className="text-[12px] leading-[18px] text-text-secondary">
              {isDragActive
                ? "Drop invoice file now to validate format and size."
                : "Drag and drop a single PDF, PNG, or JPEG file here, or select one from your computer."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={openFilePicker}
            >
              Choose Invoice File
            </Button>
          </div>
        ) : (
          <div className="rounded-[var(--radius-sm)] border border-border-default bg-bg-surface p-3.5 shadow-[var(--shadow-subtle)]">
            <div className="flex items-start gap-3">
              <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-xs)] border border-border-default bg-bg-subtle">
                {isImage && objectUrl ? (
                  <img
                    src={objectUrl}
                    alt={`Preview of ${selectedFile.name}`}
                    className="size-full object-cover"
                  />
                ) : isImage ? (
                  <ImageIcon className="size-6 text-brand-primary" aria-hidden="true" />
                ) : (
                  <FileText className="size-6 text-brand-primary" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <p
                  className="truncate text-[13px] font-semibold text-text-primary"
                  title={selectedFile.name}
                >
                  {selectedFile.name}
                </p>
                <div className="font-mono-tabular flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-text-secondary">
                  <span>{detectFriendlyFileType(selectedFile)}</span>
                  <span aria-hidden="true">•</span>
                  <span>{formatFileSize(selectedFile.size)}</span>
                </div>
                {objectUrl && !isImage && (
                  <a
                    href={objectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[12px] font-medium text-brand-primary hover:underline"
                  >
                    Preview local PDF in tab
                  </a>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-default pt-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={openFilePicker}
              >
                Replace File
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={onClearFile}
                className="text-text-secondary hover:text-status-danger-fg"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                <span>Remove File</span>
              </Button>
            </div>
          </div>
        )}

        {validationError && (
          <Alert variant="destructive">
            <AlertTitle>File not accepted</AlertTitle>
            <AlertDescription>{validationError}</AlertDescription>
          </Alert>
        )}

        <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-border-warm bg-bg-advisory-warm px-3.5 py-2.5 text-[12px] leading-[17px] text-text-primary">
          <ShieldCheck
            className="mt-0.5 size-4 shrink-0 text-status-warning-fg"
            aria-hidden="true"
          />
          <p>
            <span className="font-semibold">Document handling:</span>{" "}
            {mode === "user"
              ? "Use synthetic or non-confidential documents only. Files are sent to Google Gemini's free tier, which may use inputs and outputs to improve its products. Original files are not stored by InvoiceFlow; extracted fields remain in your workspace."
              : "Public Demo uses synthetic documents. Local files are never sent to Google Gemini in Demo mode."}
          </p>
        </div>

        {mode === "demo" && selectedFile && (
          <Alert variant="info">
            <AlertTitle>Demo Mode Safeguard</AlertTitle>
            <AlertDescription>
              Local files are validated only inside your browser and are never uploaded or sent
              to Gemini from Public Demo mode. Sign in to run live AI extraction, or choose a
              synthetic fixture on the right.
            </AlertDescription>
          </Alert>
        )}
      </div>

      <div className="pt-1">
        {mode === "user" ? (
          <Button
            type="button"
            variant="default"
            disabled={!selectedFile || isBusy}
            onClick={onSubmitLiveUpload}
            className="w-full sm:w-auto"
          >
            Run Live Extraction →
          </Button>
        ) : (
          <Button asChild variant="default" className="w-full sm:w-auto">
            <Link to="/login" onClick={onCloseModal}>
              Sign In to Upload Live →
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
