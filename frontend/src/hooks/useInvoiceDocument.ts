import * as React from "react";

import { useObjectUrl } from "@/hooks/useObjectUrl";
import { ApiClientError } from "@/lib/api";
import { sessionFileCache } from "@/lib/sessionFileCache";
import { validateSelectedFile } from "@/lib/uploadValidation";
import { getDemoAssetBlob, getInvoiceDocumentBlob } from "@/services/invoicesApi";
import type { InvoiceDetailResponse, WorkspaceMode } from "@/types/api";

export type DocumentSourceKind =
  | "loading"
  | "pdf"
  | "image"
  | "metadata_only_privacy_card"
  | "demo_facsimile"
  | "error";

export interface UseInvoiceDocumentResult {
  sourceKind: DocumentSourceKind;
  objectUrl: string | null;
  binaryFileOrBlob: File | Blob | null;
  effectiveMimeType: string | null;
  effectiveFilename: string;
  isLocalReference: boolean;
  isInSessionUpload: boolean;
  errorMessage: string | null;
  localAttachError: string | null;
  zoomPercent: number;
  zoomMode: "fit" | "custom";
  currentPage: number;
  numPages: number;
  zoomIn: () => void;
  zoomOut: () => void;
  fitToWidth: () => void;
  setPage: (page: number) => void;
  setNumPages: (pages: number) => void;
  attachLocalFile: (file: File | null) => void;
  clearLocalAttachedFile: () => void;
  retryDocumentLoad: () => void;
  reportRenderFailure: (message: string) => void;
}

const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
]);

function resolveMimeType(
  rawMime: string | null | undefined,
  fallbackMime: string | null | undefined,
): string | null {
  const clean = (rawMime ?? "").split(";")[0]?.trim().toLowerCase();
  if (clean && ALLOWED_DOCUMENT_MIMES.has(clean)) {
    return clean === "image/jpg" ? "image/jpeg" : clean;
  }
  const fb = (fallbackMime ?? "").split(";")[0]?.trim().toLowerCase();
  if (fb && ALLOWED_DOCUMENT_MIMES.has(fb)) {
    return fb === "image/jpg" ? "image/jpeg" : fb;
  }
  return null;
}

export function useInvoiceDocument(
  invoice: InvoiceDetailResponse | null,
  mode: WorkspaceMode,
  userId: string | null,
): UseInvoiceDocumentResult {
  const invoiceId = invoice?.id ?? null;
  const demoAssetKey = invoice?.demo_asset_key ?? null;
  const invoiceMime = invoice?.mime_type ?? null;
  const identityKey = `${mode}:${userId ?? "anon"}:${invoiceId ?? "none"}`;

  const sessionCachedFile = invoiceId ? sessionFileCache.get(invoiceId) : null;

  const [localAttachedEntry, setLocalAttachedEntry] = React.useState<{
    identityKey: string;
    file: File;
  } | null>(null);

  const [remoteState, setRemoteState] = React.useState<{
    identityKey: string;
    status: "resolved" | "privacy_disabled" | "demo_facsimile" | "error";
    blob: Blob | null;
    mimeType: string | null;
    errorMessage: string | null;
  } | null>(null);

  const [renderErrorState, setRenderErrorState] = React.useState<{
    identityKey: string;
    message: string;
  } | null>(null);

  const [localAttachError, setLocalAttachError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);

  const [viewerState, setViewerState] = React.useState<{
    identityKey: string;
    zoomMode: "fit" | "custom";
    zoomPercent: number;
    currentPage: number;
    numPages: number;
  }>({
    identityKey,
    zoomMode: "fit",
    zoomPercent: 100,
    currentPage: 1,
    numPages: 1,
  });

  const activeViewer =
    viewerState.identityKey === identityKey
      ? viewerState
      : {
          identityKey,
          zoomMode: "fit" as const,
          zoomPercent: 100,
          currentPage: 1,
          numPages: 1,
        };

  const activeLocalFile =
    localAttachedEntry?.identityKey === identityKey ? localAttachedEntry.file : null;
  const inMemoryFile = activeLocalFile ?? sessionCachedFile;

  const shouldFetchRemote =
    Boolean(invoiceId) &&
    !inMemoryFile &&
    (mode === "user" || Boolean(demoAssetKey));

  const activeRemote =
    remoteState?.identityKey === identityKey ? remoteState : null;

  React.useEffect(() => {
    if (!shouldFetchRemote || !invoiceId) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    const promise =
      mode === "demo" && demoAssetKey
        ? getDemoAssetBlob(demoAssetKey, { signal: controller.signal })
        : getInvoiceDocumentBlob(invoiceId, { signal: controller.signal });

    void promise
      .then((res) => {
        if (cancelled) return;
        const mime = resolveMimeType(res.contentType, invoiceMime);
        if (!mime) {
          setRemoteState({
            identityKey,
            status: "error",
            blob: null,
            mimeType: null,
            errorMessage: "Received an unsupported or invalid document media type.",
          });
          return;
        }
        setRemoteState({
          identityKey,
          status: "resolved",
          blob: res.blob,
          mimeType: mime,
          errorMessage: null,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiClientError && err.code === "REQUEST_ABORTED") return;
        if (
          err instanceof ApiClientError &&
          (err.status === 501 || err.code === "DOCUMENT_PERSISTENCE_DISABLED")
        ) {
          setRemoteState({
            identityKey,
            status: "privacy_disabled",
            blob: null,
            mimeType: null,
            errorMessage: null,
          });
          return;
        }
        if (mode === "demo" && err instanceof ApiClientError && err.status === 404) {
          setRemoteState({
            identityKey,
            status: "demo_facsimile",
            blob: null,
            mimeType: null,
            errorMessage: null,
          });
          return;
        }
        setRemoteState({
          identityKey,
          status: "error",
          blob: null,
          mimeType: null,
          errorMessage:
              err instanceof ApiClientError
              ? err.message
              : "Unable to load source invoice document.",
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [demoAssetKey, identityKey, invoiceId, invoiceMime, mode, reloadNonce, shouldFetchRemote]);

  const binaryFileOrBlob: File | Blob | null =
    inMemoryFile ?? (activeRemote?.status === "resolved" ? activeRemote.blob : null);

  const objectUrl = useObjectUrl(binaryFileOrBlob);

  const effectiveMimeType = inMemoryFile
    ? resolveMimeType(inMemoryFile.type, invoiceMime)
    : activeRemote?.mimeType ?? null;

  const activeRenderErr =
    renderErrorState?.identityKey === identityKey ? renderErrorState.message : null;

  let sourceKind: DocumentSourceKind = "loading";
  let errorMessage: string | null = null;

  if (!invoice) {
    sourceKind = "loading";
  } else if (activeRenderErr) {
    sourceKind = "error";
    errorMessage = activeRenderErr;
  } else if (inMemoryFile || activeRemote?.status === "resolved") {
    sourceKind = effectiveMimeType === "application/pdf" ? "pdf" : "image";
  } else if (mode === "demo" && !demoAssetKey) {
    sourceKind = "demo_facsimile";
  } else if (shouldFetchRemote && !activeRemote) {
    sourceKind = "loading";
  } else if (activeRemote?.status === "privacy_disabled") {
    sourceKind = "metadata_only_privacy_card";
  } else if (activeRemote?.status === "demo_facsimile") {
    sourceKind = "demo_facsimile";
  } else if (activeRemote?.status === "error") {
    sourceKind = "error";
    errorMessage = activeRemote.errorMessage;
  } else if (mode === "user") {
    sourceKind = "metadata_only_privacy_card";
  }

  const updateViewer = React.useCallback(
    (updater: (prev: typeof activeViewer) => typeof activeViewer) => {
      setViewerState((prev) => {
        const base =
          prev.identityKey === identityKey
            ? prev
            : {
                identityKey,
                zoomMode: "fit" as const,
                zoomPercent: 100,
                currentPage: 1,
                numPages: 1,
              };
        return updater(base);
      });
    },
    [identityKey],
  );

  const zoomIn = React.useCallback(() => {
    updateViewer((prev) => ({
      ...prev,
      zoomMode: "custom",
      zoomPercent: Math.min(200, prev.zoomPercent + 25),
    }));
  }, [updateViewer]);

  const zoomOut = React.useCallback(() => {
    updateViewer((prev) => ({
      ...prev,
      zoomMode: "custom",
      zoomPercent: Math.max(50, prev.zoomPercent - 25),
    }));
  }, [updateViewer]);

  const fitToWidth = React.useCallback(() => {
    updateViewer((prev) => ({
      ...prev,
      zoomMode: "fit",
      zoomPercent: 100,
    }));
  }, [updateViewer]);

  const setPage = React.useCallback(
    (page: number) => {
      updateViewer((prev) => ({
        ...prev,
        currentPage: Math.min(Math.max(1, page), Math.max(1, prev.numPages)),
      }));
    },
    [updateViewer],
  );

  const setNumPages = React.useCallback(
    (pages: number) => {
      updateViewer((prev) => ({
        ...prev,
        numPages: Math.max(1, pages),
        currentPage: Math.min(prev.currentPage, Math.max(1, pages)),
      }));
    },
    [updateViewer],
  );

  const attachLocalFile = React.useCallback(
    (file: File | null) => {
      if (!file) {
        setLocalAttachError(null);
        return;
      }
      const check = validateSelectedFile(file);
      if (!check.valid) {
        setLocalAttachError(check.error);
        return;
      }
      setLocalAttachError(null);
      setRenderErrorState(null);
      setLocalAttachedEntry({ identityKey, file });
      updateViewer((prev) => ({ ...prev, currentPage: 1, numPages: 1 }));
    },
    [identityKey, updateViewer],
  );

  const clearLocalAttachedFile = React.useCallback(() => {
    setLocalAttachedEntry(null);
    setLocalAttachError(null);
    setRenderErrorState(null);
  }, []);

  const retryDocumentLoad = React.useCallback(() => {
    setRenderErrorState(null);
    setRemoteState(null);
    setReloadNonce((n) => n + 1);
  }, []);

  const reportRenderFailure = React.useCallback(
    (message: string) => {
      setRenderErrorState({ identityKey, message });
    },
    [identityKey],
  );

  return {
    sourceKind,
    objectUrl,
    binaryFileOrBlob,
    effectiveMimeType,
    effectiveFilename: activeLocalFile?.name ?? invoice?.original_filename ?? "document",
    isLocalReference: Boolean(activeLocalFile),
    isInSessionUpload: Boolean(!activeLocalFile && sessionCachedFile),
    errorMessage,
    localAttachError,
    zoomPercent: activeViewer.zoomPercent,
    zoomMode: activeViewer.zoomMode,
    currentPage: activeViewer.currentPage,
    numPages: activeViewer.numPages,
    zoomIn,
    zoomOut,
    fitToWidth,
    setPage,
    setNumPages,
    attachLocalFile,
    clearLocalAttachedFile,
    retryDocumentLoad,
    reportRenderFailure,
  };
}
