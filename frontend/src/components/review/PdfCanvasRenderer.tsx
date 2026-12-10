import * as React from "react";

export interface PdfCanvasRendererProps {
  fileOrBlob: File | Blob;
  currentPage: number;
  zoomMode: "fit" | "custom";
  zoomPercent: number;
  onNumPagesChange: (pages: number) => void;
  onRenderError: (message: string) => void;
}

interface PdfPageLike {
  getViewport: (params: { scale: number }) => { width: number; height: number };
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
    transform?: number[];
  }) => { promise: Promise<void>; cancel: () => void };
}

interface PdfDocLike {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfPageLike>;
  cleanup?: (keepLoadedFonts?: boolean) => Promise<unknown> | void;
  destroy?: () => Promise<void> | void;
}

interface PdfLoadingTaskLike {
  promise: Promise<unknown>;
  destroy?: () => Promise<void> | void;
}

export const PdfCanvasRenderer = React.memo(function PdfCanvasRenderer({
  fileOrBlob,
  currentPage,
  zoomMode,
  zoomPercent,
  onNumPagesChange,
  onRenderError,
}: PdfCanvasRendererProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const [containerWidth, setContainerWidth] = React.useState(560);
  const [loadedDocEntry, setLoadedDocEntry] = React.useState<{
    source: File | Blob;
    doc: PdfDocLike;
  } | null>(null);
  const [rendering, setRendering] = React.useState(false);

  const pdfDoc = loadedDocEntry?.source === fileOrBlob ? loadedDocEntry.doc : null;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }
    const updateWidth = () => {
      if (el.clientWidth > 120) {
        setContainerWidth(el.clientWidth);
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    let activeLoadingTask: PdfLoadingTaskLike | null = null;
    let loadedDoc: PdfDocLike | null = null;

    function releaseResources() {
      if (loadedDoc) {
        if (typeof loadedDoc.destroy === "function") {
          try {
            void Promise.resolve(loadedDoc.destroy()).catch(() => {});
          } catch {
            // Ignore cleanup errors on already-torn-down worker tasks.
          }
        } else if (typeof loadedDoc.cleanup === "function") {
          try {
            void Promise.resolve(loadedDoc.cleanup()).catch(() => {});
          } catch {
            // Ignore cleanup errors on already-torn-down worker tasks.
          }
        }
        loadedDoc = null;
      }
      if (activeLoadingTask && typeof activeLoadingTask.destroy === "function") {
        try {
          void Promise.resolve(activeLoadingTask.destroy()).catch(() => {});
        } catch {
          // Ignore cancellation errors if already destroyed.
        }
        activeLoadingTask = null;
      }
    }

    async function loadDocument() {
      try {
        const [pdfjs, workerModule] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);

        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

        const buffer = await fileOrBlob.arrayBuffer();
        if (cancelled) return;

        const loadingTask = pdfjs.getDocument({
          data: new Uint8Array(buffer),
          enableXfa: false,
          disableAutoFetch: true,
          useWorkerFetch: false,
        }) as unknown as PdfLoadingTaskLike;
        activeLoadingTask = loadingTask;

        const doc = (await loadingTask.promise) as PdfDocLike;
        if (cancelled) {
          loadedDoc = doc;
          releaseResources();
          return;
        }
        loadedDoc = doc;
        setLoadedDocEntry({ source: fileOrBlob, doc });
        onNumPagesChange(Math.max(1, doc.numPages));
      } catch {
        if (!cancelled) {
          onRenderError(
            "Unable to render PDF document. The file may be corrupted or encrypted.",
          );
        }
      }
    }

    void loadDocument();

    return () => {
      cancelled = true;
      releaseResources();
    };
  }, [fileOrBlob, onNumPagesChange, onRenderError]);

  React.useEffect(() => {
    if (!pdfDoc) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      // Headless environments without 2D canvas fall back safely without throwing.
      return;
    }

    let cancelled = false;
    let activeRenderTask: { promise: Promise<void>; cancel: () => void } | null = null;

    async function renderCurrentPage() {
      if (!pdfDoc || !canvas || !ctx) return;
      setRendering(true);
      try {
        const safePage = Math.min(Math.max(1, currentPage), Math.max(1, pdfDoc.numPages));
        const page = await pdfDoc.getPage(safePage);
        if (cancelled) return;

        const unscaled = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(240, containerWidth - 24);
        const fitScale = unscaled.width > 0 ? availableWidth / unscaled.width : 1;
        const effectiveScale =
          zoomMode === "fit" ? fitScale : fitScale * (zoomPercent / 100);

        const viewport = page.getViewport({ scale: Math.max(0.25, effectiveScale) });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);

        canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
        canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform =
          outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

        activeRenderTask = page.render({
          canvasContext: ctx,
          viewport,
          transform,
        });
        await activeRenderTask.promise;
      } catch (err: unknown) {
        if (!cancelled) {
          const name = err instanceof Error ? err.name : "";
          if (name !== "RenderingCancelledException") {
            onRenderError("Failed to render the requested PDF page.");
          }
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    void renderCurrentPage();

    return () => {
      cancelled = true;
      activeRenderTask?.cancel();
    };
  }, [containerWidth, currentPage, onRenderError, pdfDoc, zoomMode, zoomPercent]);

  return (
    <div
      ref={containerRef}
      data-testid="pdf-canvas-stage"
      className="flex min-h-[340px] w-full flex-col items-center justify-start overflow-auto rounded-[var(--radius-sm)] border border-border-default bg-bg-subtle p-3"
    >
      {rendering && (
        <p className="mb-2 text-[11px] font-medium text-text-secondary">
          Rendering page {currentPage}...
        </p>
      )}
      <canvas
        ref={canvasRef}
        aria-label={`Invoice PDF page ${currentPage}`}
        className="rounded-[var(--radius-xs)] bg-white shadow-[var(--shadow-card)]"
      />
    </div>
  );
});
