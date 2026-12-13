import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ApiClientError,
  apiUpload,
  registerApiAuthBridge,
} from "@/lib/api";
import { sessionFileCache } from "@/lib/sessionFileCache";
import {
  detectFriendlyFileType,
  formatFileSize,
  MAX_UPLOAD_BYTES,
  validateDroppedFileList,
  validateSelectedFile,
} from "@/lib/uploadValidation";

function makeFile(
  name: string,
  sizeBytes: number,
  type: string,
): File {
  const bytes = new Uint8Array(Math.min(sizeBytes, 32));
  const file = new File([bytes], name, { type });
  if (sizeBytes !== bytes.length) {
    Object.defineProperty(file, "size", { value: sizeBytes, configurable: true });
  }
  return file;
}

describe("uploadValidation, sessionFileCache, and XHR multipart progress transport", () => {
  afterEach(() => {
    registerApiAuthBridge(null);
    sessionFileCache.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("accepts valid PDF, PNG, JPEG files up to 5 MB and rejects empty, oversized, spoofed, or multi-file selections", () => {
    expect(validateSelectedFile(makeFile("inv.pdf", 1024, "application/pdf")).valid).toBe(true);
    expect(validateSelectedFile(makeFile("inv.png", 1024, "image/png")).valid).toBe(true);
    expect(validateSelectedFile(makeFile("inv.jpg", 1024, "image/jpeg")).valid).toBe(true);
    expect(validateSelectedFile(makeFile("max.pdf", MAX_UPLOAD_BYTES, "application/pdf")).valid).toBe(true);

    const empty = validateSelectedFile(makeFile("empty.pdf", 0, "application/pdf"));
    expect(empty.valid).toBe(false);
    expect(empty.error).toMatch(/empty/i);

    const oversized = validateSelectedFile(
      makeFile("huge.pdf", MAX_UPLOAD_BYTES + 1, "application/pdf"),
    );
    expect(oversized.valid).toBe(false);
    expect(oversized.error).toMatch(/5 MB/i);

    const svg = validateSelectedFile(makeFile("xss.svg", 256, "image/svg+xml"));
    expect(svg.valid).toBe(false);
    expect(svg.error).toMatch(/PDF, PNG, and JPEG/i);

    const mismatch = validateSelectedFile(makeFile("spoofed.pdf", 256, "image/png"));
    expect(mismatch.valid).toBe(false);
    expect(mismatch.error).toMatch(/does not match/i);

    const multiDrop = validateDroppedFileList([
      makeFile("a.pdf", 100, "application/pdf"),
      makeFile("b.pdf", 100, "application/pdf"),
    ]);
    expect(multiDrop.validation.valid).toBe(false);
    expect(multiDrop.validation.error).toMatch(/Only one invoice file can be uploaded at a time/i);

    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(240_000)).toBe("234 KB");
    expect(formatFileSize(2_097_152)).toBe("2.00 MB");
    expect(detectFriendlyFileType(makeFile("scan.jpeg", 10, "image/jpeg"))).toBe("JPEG Image");
  });

  it("evicts oldest entries in sessionFileCache beyond cap and clears completely on demand", () => {
    for (let i = 0; i < 12; i += 1) {
      sessionFileCache.set(`inv-${i}`, makeFile(`f-${i}.pdf`, 10, "application/pdf"));
    }
    expect(sessionFileCache.size).toBe(10);
    expect(sessionFileCache.get("inv-0")).toBeNull();
    expect(sessionFileCache.get("inv-11")?.name).toBe("f-11.pdf");

    sessionFileCache.clear();
    expect(sessionFileCache.size).toBe(0);
  });

  it("executes multipart upload via XMLHttpRequest without manual Content-Type, reports % progress, and parses JSON error envelopes", async () => {
    registerApiAuthBridge({
      getAccessToken: () => "jwt-xhr-1",
      ensureFreshAccessToken: async () => "jwt-xhr-1",
      refreshAfterUnauthorized: async () => null,
    });
    const createdInstances: MockXhr[] = [];

    class MockXhr {
      method = "";
      url = "";
      withCredentials = false;
      timeout = 0;
      headers: Record<string, string> = {};
      status = 201;
      responseText = "";
      body: unknown = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      onabort: (() => void) | null = null;

      upload: {
        onprogress: ((evt: { lengthComputable: boolean; loaded: number; total: number }) => void) | null;
        onload: (() => void) | null;
      } = {
        onprogress: null,
        onload: null,
      };

      constructor() {
        createdInstances.push(this);
      }

      open(method: string, url: string) {
        this.method = method;
        this.url = url;
      }

      setRequestHeader(key: string, val: string) {
        this.headers[key] = val;
      }

      send(body: unknown) {
        this.body = body;
      }

      abort() {
        this.onabort?.();
      }
    }

    vi.stubGlobal("XMLHttpRequest", MockXhr);

    const formData = new FormData();
    formData.append("file", makeFile("sample.pdf", 200, "application/pdf"));

    const seenPct: Array<number | null> = [];
    let completed = false;

    const promise = apiUpload<{ ok: boolean }>("/invoices/upload", formData, {
      timeoutMs: 65_000,
      headers: { "Content-Type": "application/json" },
      onUploadProgress: (pct) => seenPct.push(pct),
      onUploadComplete: () => {
        completed = true;
      },
    });

    await vi.waitFor(() => expect(createdInstances).toHaveLength(1));
    const xhr = createdInstances[0]!;
    expect(xhr.method).toBe("POST");
    expect(xhr.url).toMatch(/\/api\/v1\/invoices\/upload$/);
    expect(xhr.timeout).toBe(65_000);
    expect(xhr.headers.authorization).toBe("Bearer jwt-xhr-1");
    // Browser must auto-assign multipart boundary rather than manual Content-Type
    expect(Object.keys(xhr.headers).map((k) => k.toLowerCase())).not.toContain("content-type");

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 50, total: 0 });
    xhr.upload.onload?.();

    expect(seenPct).toEqual([50, null]);
    expect(completed).toBe(true);

    xhr.status = 422;
    xhr.responseText = JSON.stringify({
      error: {
        code: "PDF_ENCRYPTED",
        message: "Encrypted PDF rejected",
        details: null,
      },
    });
    xhr.onload?.();

    await expect(promise).rejects.toMatchObject({
      status: 422,
      code: "PDF_ENCRYPTED",
      diagnosticMessage: "Encrypted PDF rejected",
      message: "Choose a PDF that is not password protected.",
    });
    await expect(promise).rejects.toBeInstanceOf(ApiClientError);
  });
});
