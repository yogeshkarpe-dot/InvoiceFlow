import * as React from "react";

import { useAuth } from "@/contexts/auth-context";
import { invalidateWorkspaceInvoiceCaches } from "@/hooks/useInvoicesList";
import { ApiClientError } from "@/lib/api";
import { recordDemoSandboxExtraction } from "@/lib/demoSandboxInvoices";
import { sessionFileCache } from "@/lib/sessionFileCache";
import {
  validateDroppedFileList,
  validateSelectedFile,
} from "@/lib/uploadValidation";
import { extractDemoSample, listDemoSamples } from "@/services/demoApi";
import { listInvoices, uploadInvoice } from "@/services/invoicesApi";
import type {
  DemoSampleSummary,
  DuplicateStatus,
  ExtractionResponse,
  InvoiceSummaryItem,
} from "@/types/api";

export type ExtractionWorkflowStage =
  | "idle"
  | "uploading"
  | "extracting"
  | "reconciling"
  | "succeeded"
  | "failed";

export interface ExtractionErrorInfo {
  code: string;
  message: string;
  details: unknown;
  isAuthExpired: boolean;
  isConflict: boolean;
  isRetryable: boolean;
  reconciliationNote: string | null;
}

export interface UseInvoiceExtractionResult {
  selectedFile: File | null;
  fileValidationError: string | null;
  stage: ExtractionWorkflowStage;
  uploadPercent: number | null;
  isSlowWake: boolean;
  isBusy: boolean;
  result: ExtractionResponse | null;
  effectiveDemoDuplicateStatus: DuplicateStatus | null;
  reconciledInvoice: InvoiceSummaryItem | null;
  errorInfo: ExtractionErrorInfo | null;
  demoSamples: DemoSampleSummary[];
  demoSamplesLoading: boolean;
  demoSamplesError: string | null;
  activeSampleKey: string | null;
  selectFile: (file: File | null) => void;
  handleDropFiles: (files: FileList | File[]) => void;
  clearFile: () => void;
  loadDemoSamples: () => void;
  submitLiveUpload: () => Promise<void>;
  submitDemoSample: (sampleKey: string) => Promise<void>;
  retryLastOperation: () => Promise<void>;
  resetWorkflow: (options?: { preserveFile?: boolean }) => void;
}

function isAmbiguousFailure(err: ApiClientError): boolean {
  return (
    err.status === 0 ||
    err.status === 408 ||
    err.status === 504 ||
    err.code === "NETWORK_ERROR" ||
    err.code === "REQUEST_TIMEOUT" ||
    err.code === "EXTRACTION_TIMEOUT"
  );
}

function mapUploadError(err: unknown, reconciliationNote: string | null = null): ExtractionErrorInfo {
  if (!(err instanceof ApiClientError)) {
    return {
      code: "EXTRACTION_FAILED",
      message: "Unexpected error while uploading or extracting invoice data. Please try again.",
      details: null,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: true,
      reconciliationNote,
    };
  }

  const code = err.code;
  const detailsObj =
    err.details && typeof err.details === "object" && !Array.isArray(err.details)
      ? (err.details as Record<string, unknown>)
      : null;

  if (code === "LIVE_EXTRACTION_DISABLED") {
    return {
      code,
      message: "Live AI extraction is intentionally disabled in this hosted portfolio. Choose a synthetic sample without Gemini processing.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (
    err.status === 401 ||
    code === "AUTH_REQUIRED" ||
    code === "AUTH_TOKEN_INVALID" ||
    code === "AUTH_TOKEN_EXPIRED"
  ) {
    return {
      code,
      message:
        "Your authenticated session expired before processing finished. Sign in again to upload this invoice.",
      details: err.details,
      isAuthExpired: true,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (err.status === 409 || code === "CONFLICT") {
    const invNum =
      typeof detailsObj?.invoice_number === "string" && detailsObj.invoice_number
        ? ` (${detailsObj.invoice_number})`
        : "";
    return {
      code,
      message: `An active invoice with this vendor and invoice number${invNum} already exists in your workspace.`,
      details: err.details,
      isAuthExpired: false,
      isConflict: true,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (err.status === 413 || code === "PAYLOAD_TOO_LARGE") {
    return {
      code,
      message: "Uploaded file exceeds the 5 MB limit.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (err.status === 415 || code === "UNSUPPORTED_MEDIA_TYPE") {
    return {
      code,
      message:
        err.message ||
        "Invalid or mismatched file format. Only readable PDF, PNG, and JPEG files are accepted.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (code === "PDF_ENCRYPTED") {
    return {
      code,
      message:
        "Encrypted or password-protected PDFs are not supported. Remove password protection or export an unencrypted copy.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (code === "PDF_PAGE_LIMIT_EXCEEDED") {
    const count =
      typeof detailsObj?.page_count === "number" ? ` (${detailsObj.page_count} pages)` : "";
    return {
      code,
      message: `PDF exceeds the maximum 5-page limit${count}. Split the document or select the relevant pages.`,
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (err.status === 429 || code === "RATE_LIMITED") {
    return {
      code,
      message:
        "Rate limit reached while extracting invoices. Wait a few seconds before retrying.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: true,
      reconciliationNote: null,
    };
  }

  if (
    err.status === 503 ||
    code === "AI_NOT_CONFIGURED" ||
    code === "AI_CONFIGURATION_ERROR"
  ) {
    return {
      code,
      message:
        "Google Gemini extraction service is unavailable or not configured on the server right now.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: false,
      reconciliationNote: null,
    };
  }

  if (isAmbiguousFailure(err)) {
    return {
      code,
      message:
        code === "REQUEST_TIMEOUT" || code === "EXTRACTION_TIMEOUT"
          ? "AI extraction timed out while awaiting a response from the server."
          : "Network connection was interrupted during upload or extraction.",
      details: err.details,
      isAuthExpired: false,
      isConflict: false,
      isRetryable: true,
      reconciliationNote,
    };
  }

  return {
    code,
    message:
      err.message ||
      "Unable to extract structured invoice data from this document. You can keep this file selected and retry.",
    details: err.details,
    isAuthExpired: false,
    isConflict: false,
    isRetryable: true,
    reconciliationNote,
  };
}

/**
 * Coordinates S-03 & S-03b file validation, multipart upload progress, synchronous Gemini extraction,
 * ambiguous timeout reconciliation, Public Demo synthetic replay, and query cache invalidation.
 */
export function useInvoiceExtraction(isOpen: boolean): UseInvoiceExtractionResult {
  const { mode, user } = useAuth();

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [fileValidationError, setFileValidationError] = React.useState<string | null>(null);
  const [stage, setStage] = React.useState<ExtractionWorkflowStage>("idle");
  const [uploadPercent, setUploadPercent] = React.useState<number | null>(null);
  const [isSlowWake, setIsSlowWake] = React.useState(false);
  const [result, setResult] = React.useState<ExtractionResponse | null>(null);
  const [effectiveDemoDuplicateStatus, setEffectiveDemoDuplicateStatus] =
    React.useState<DuplicateStatus | null>(null);
  const [reconciledInvoice, setReconciledInvoice] =
    React.useState<InvoiceSummaryItem | null>(null);
  const [errorInfo, setErrorInfo] = React.useState<ExtractionErrorInfo | null>(null);

  const [demoSamples, setDemoSamples] = React.useState<DemoSampleSummary[]>([]);
  const [demoSampleAttempt, setDemoSampleAttempt] = React.useState(0);
  const [demoSamplesError, setDemoSamplesError] = React.useState<string | null>(null);
  const [activeSampleKey, setActiveSampleKey] = React.useState<string | null>(null);

  const inFlightRef = React.useRef(false);
  const activeAbortRef = React.useRef<AbortController | null>(null);
  const mountedRef = React.useRef(true);
  const lastOpRef = React.useRef<{ type: "live" } | { type: "demo"; sampleKey: string } | null>(
    null,
  );

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeAbortRef.current?.abort();
    };
  }, []);

  const isBusy =
    stage === "uploading" || stage === "extracting" || stage === "reconciling";

  const resetWorkflow = React.useCallback((options?: { preserveFile?: boolean }) => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    inFlightRef.current = false;
    setStage("idle");
    setUploadPercent(null);
    setIsSlowWake(false);
    setResult(null);
    setEffectiveDemoDuplicateStatus(null);
    setReconciledInvoice(null);
    setErrorInfo(null);
    setActiveSampleKey(null);
    if (!options?.preserveFile) {
      setSelectedFile(null);
      setFileValidationError(null);
    }
  }, []);

  const loadDemoSamples = React.useCallback(() => {
    setDemoSamplesError(null);
    setDemoSampleAttempt((prev) => prev + 1);
  }, []);

  const demoSamplesLoading =
    isOpen && mode === "demo" && demoSamples.length === 0 && !demoSamplesError;

  React.useEffect(() => {
    if (!isOpen || mode !== "demo" || demoSamples.length > 0 || demoSamplesError) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    void listDemoSamples({ signal: controller.signal })
      .then((resp) => {
        if (cancelled || !mountedRef.current) return;
        setDemoSamples(resp.items);
      })
      .catch((err: unknown) => {
        if (cancelled || !mountedRef.current) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") return;
        setDemoSamplesError(
          err instanceof Error
            ? err.message
            : "Could not load synthetic demo sample fixtures.",
        );
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [demoSampleAttempt, demoSamples.length, demoSamplesError, isOpen, mode]);

  // Clear temporary workflow state cleanly whenever mode or authenticated user changes.
  const identityKey = `${mode}:${user?.id ?? "anon"}`;
  const [prevIdentityKey, setPrevIdentityKey] = React.useState(identityKey);
  if (identityKey !== prevIdentityKey) {
    setPrevIdentityKey(identityKey);
    setSelectedFile(null);
    setFileValidationError(null);
    setStage("idle");
    setUploadPercent(null);
    setIsSlowWake(false);
    setResult(null);
    setEffectiveDemoDuplicateStatus(null);
    setReconciledInvoice(null);
    setErrorInfo(null);
    setActiveSampleKey(null);
  }

  React.useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
      inFlightRef.current = false;
    };
  }, [identityKey]);

  const selectFile = React.useCallback((file: File | null) => {
    if (inFlightRef.current) return;
    setErrorInfo(null);
    setResult(null);
    setReconciledInvoice(null);
    setStage("idle");
    if (!file) {
      setSelectedFile(null);
      setFileValidationError(null);
      return;
    }
    const check = validateSelectedFile(file);
    if (!check.valid) {
      setSelectedFile(null);
      setFileValidationError(check.error);
      return;
    }
    setSelectedFile(file);
    setFileValidationError(null);
  }, []);

  const handleDropFiles = React.useCallback((files: FileList | File[]) => {
    if (inFlightRef.current) return;
    setErrorInfo(null);
    setResult(null);
    setReconciledInvoice(null);
    setStage("idle");
    const dropCheck = validateDroppedFileList(files);
    if (!dropCheck.validation.valid) {
      setSelectedFile(null);
      setFileValidationError(dropCheck.validation.error);
      return;
    }
    setSelectedFile(dropCheck.file);
    setFileValidationError(null);
  }, []);

  const clearFile = React.useCallback(() => {
    if (inFlightRef.current) return;
    setSelectedFile(null);
    setFileValidationError(null);
    setErrorInfo(null);
    setReconciledInvoice(null);
    setStage("idle");
  }, []);

  const reconcileAfterAmbiguousError = React.useCallback(
    async (
      uploadStartedMs: number,
      fileForCache: File,
      userId: string | null,
    ): Promise<{ matched: InvoiceSummaryItem | null; note: string }> => {
      try {
        const latest = await listInvoices("user", {
          page: 1,
          page_size: 10,
          sort_by: "created_at",
          sort_dir: "desc",
        });
        const match = latest.items.find((item) => {
          const createdMs = Date.parse(item.created_at);
          return Number.isFinite(createdMs) && createdMs >= uploadStartedMs - 5_000;
        });
        if (match) {
          sessionFileCache.set(match.id, fileForCache);
          invalidateWorkspaceInvoiceCaches("user", userId);
          return {
            matched: match,
            note: "Workspace check found a newly persisted invoice from this upload attempt — open Review directly instead of re-uploading.",
          };
        }
        return {
          matched: null,
          note: "Verified workspace ledger: no new invoice was created from this interrupted request. Safe to retry.",
        };
      } catch {
        return {
          matched: null,
          note: "Could not confirm whether the server completed persistence before timeout. Check Invoices before retrying if unsure.",
        };
      }
    },
    [],
  );

  const submitLiveUpload = React.useCallback(async () => {
    if (inFlightRef.current) return;
    if (mode !== "user" || !user) {
      setErrorInfo({
        code: "AUTH_REQUIRED",
        message: "Sign in to upload documents to your private workspace.",
        details: null,
        isAuthExpired: true,
        isConflict: false,
        isRetryable: false,
        reconciliationNote: null,
      });
      setStage("failed");
      return;
    }

    const validation = validateSelectedFile(selectedFile);
    if (!selectedFile || !validation.valid) {
      setFileValidationError(validation.error);
      return;
    }

    lastOpRef.current = { type: "live" };
    inFlightRef.current = true;
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const uploadStartedMs = Date.now();

    setErrorInfo(null);
    setResult(null);
    setReconciledInvoice(null);
    setIsSlowWake(false);
    setUploadPercent(0);
    setStage("uploading");

    try {
      const response = await uploadInvoice(selectedFile, {
        signal: controller.signal,
        onUploadProgress: (pct) => {
          if (!mountedRef.current) return;
          setUploadPercent(pct);
        },
        onUploadComplete: () => {
          if (!mountedRef.current) return;
          setUploadPercent(100);
          setStage("extracting");
        },
        onSlowRequest: () => {
          if (!mountedRef.current) return;
          setIsSlowWake(true);
        },
      });

      if (!mountedRef.current) return;
      sessionFileCache.set(response.invoice_id, selectedFile);
      invalidateWorkspaceInvoiceCaches("user", user.id);
      setResult(response);
      setStage("succeeded");
      setIsSlowWake(false);
    } catch (err: unknown) {
      if (!mountedRef.current) return;
      if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") {
        setStage("idle");
        return;
      }

      setIsSlowWake(false);
      if (err instanceof ApiClientError && isAmbiguousFailure(err)) {
        setStage("reconciling");
        const recon = await reconcileAfterAmbiguousError(
          uploadStartedMs,
          selectedFile,
          user.id,
        );
        if (!mountedRef.current) return;
        if (recon.matched) {
          setReconciledInvoice(recon.matched);
          setErrorInfo(mapUploadError(err, recon.note));
          setStage("failed");
          return;
        }
        setErrorInfo(mapUploadError(err, recon.note));
        setStage("failed");
        return;
      }

      if (err instanceof ApiClientError && (err.status === 409 || err.code === "CONFLICT")) {
        invalidateWorkspaceInvoiceCaches("user", user.id);
      }

      setErrorInfo(mapUploadError(err));
      setStage("failed");
    } finally {
      inFlightRef.current = false;
      if (activeAbortRef.current === controller) {
        activeAbortRef.current = null;
      }
    }
  }, [mode, reconcileAfterAmbiguousError, selectedFile, user]);

  const submitDemoSample = React.useCallback(
    async (sampleKey: string) => {
      if (inFlightRef.current) return;
      lastOpRef.current = { type: "demo", sampleKey };
      inFlightRef.current = true;
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setActiveSampleKey(sampleKey);
      setErrorInfo(null);
      setResult(null);
      setEffectiveDemoDuplicateStatus(null);
      setReconciledInvoice(null);
      setIsSlowWake(false);
      setUploadPercent(null);
      setStage("extracting");

      try {
        const response = await extractDemoSample(sampleKey, {
          signal: controller.signal,
          onSlowRequest: () => {
            if (mountedRef.current) setIsSlowWake(true);
          },
        });
        if (!mountedRef.current) return;

        // Ensure Public Demo sample never hits private workspace caches and persists only in sessionStorage.
        const addedSummary = recordDemoSandboxExtraction(response);
        setEffectiveDemoDuplicateStatus(addedSummary.duplicate_status);
        setResult(response);
        setStage("succeeded");
        setIsSlowWake(false);
      } catch (err: unknown) {
        if (!mountedRef.current) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") {
          setStage("idle");
          return;
        }
        setIsSlowWake(false);
        setErrorInfo(mapUploadError(err));
        setStage("failed");
      } finally {
        inFlightRef.current = false;
        if (activeAbortRef.current === controller) {
          activeAbortRef.current = null;
        }
      }
    },
    [],
  );

  const retryLastOperation = React.useCallback(async () => {
    const last = lastOpRef.current;
    if (!last || inFlightRef.current) return;
    if (last.type === "demo") {
      await submitDemoSample(last.sampleKey);
      return;
    }
    await submitLiveUpload();
  }, [submitDemoSample, submitLiveUpload]);

  return {
    selectedFile,
    fileValidationError,
    stage,
    uploadPercent,
    isSlowWake,
    isBusy,
    result,
    effectiveDemoDuplicateStatus,
    reconciledInvoice,
    errorInfo,
    demoSamples,
    demoSamplesLoading,
    demoSamplesError,
    activeSampleKey,
    selectFile,
    handleDropFiles,
    clearFile,
    loadDemoSamples,
    submitLiveUpload,
    submitDemoSample,
    retryLastOperation,
    resetWorkflow,
  };
}
