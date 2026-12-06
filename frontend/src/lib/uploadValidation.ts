export const MAX_UPLOAD_BYTES = 5_242_880; // 5 MB (matches backend MAX_UPLOAD_BYTES)
export const MAX_PDF_PAGES = 5; // Matches backend MAX_PDF_PAGES

export const ACCEPTED_UPLOAD_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg"] as const;
export const ACCEPTED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;

export const FILE_INPUT_ACCEPT =
  ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

const EXTENSION_TO_MIME: Record<string, (typeof ACCEPTED_UPLOAD_MIME_TYPES)[number]> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

export interface FileValidationResult {
  valid: boolean;
  error: string | null;
  normalizedMimeType: string | null;
  extension: string | null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function getFileExtension(filename: string): string | null {
  const cleanName = filename.trim().split(/[/\\]/).pop() ?? "";
  const dotIdx = cleanName.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === cleanName.length - 1) {
    return null;
  }
  return cleanName.slice(dotIdx).toLowerCase();
}

export function detectFriendlyFileType(file: File): string {
  const mime = normalizeMime(file.type);
  const ext = getFileExtension(file.name);
  const resolved = mime ?? (ext ? EXTENSION_TO_MIME[ext] : undefined);
  if (resolved === "application/pdf") return "PDF Document";
  if (resolved === "image/png") return "PNG Image";
  if (resolved === "image/jpeg") return "JPEG Image";
  return ext ? ext.toUpperCase().slice(1) : "Document";
}

function normalizeMime(rawMime: string | undefined | null): string | null {
  const cleaned = (rawMime ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!cleaned) return null;
  if (cleaned === "image/jpg") return "image/jpeg";
  return cleaned;
}

/**
 * Validates selected invoice file against the documented backend upload constraints
 * (`<= 5 MB`, non-empty, PDF/PNG/JPEG matching extension/MIME).
 * Backend independently enforces magic bytes, container structure, and `<= 5` PDF pages.
 */
export function validateSelectedFile(file: File | null | undefined): FileValidationResult {
  if (!file) {
    return {
      valid: false,
      error: "Select a PDF, PNG, or JPEG invoice file before uploading.",
      normalizedMimeType: null,
      extension: null,
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: "Selected file is empty (0 bytes). Choose a valid PDF, PNG, or JPEG invoice.",
      normalizedMimeType: null,
      extension: getFileExtension(file.name),
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 5 MB limit (${formatFileSize(file.size)} selected).`,
      normalizedMimeType: null,
      extension: getFileExtension(file.name),
    };
  }

  const ext = getFileExtension(file.name);
  const expectedFromExt = ext ? EXTENSION_TO_MIME[ext] : undefined;
  const declaredMime = normalizeMime(file.type);

  if (ext && !expectedFromExt) {
    return {
      valid: false,
      error: `Unsupported file format (${ext}). Accepted formats: PDF, PNG, and JPEG (max 5 MB).`,
      normalizedMimeType: declaredMime,
      extension: ext,
    };
  }

  if (
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    !ACCEPTED_UPLOAD_MIME_TYPES.includes(
      declaredMime as (typeof ACCEPTED_UPLOAD_MIME_TYPES)[number],
    )
  ) {
    return {
      valid: false,
      error: `Unsupported file format (${declaredMime}). Accepted formats: PDF, PNG, and JPEG (max 5 MB).`,
      normalizedMimeType: declaredMime,
      extension: ext,
    };
  }

  if (
    expectedFromExt &&
    declaredMime &&
    declaredMime !== "application/octet-stream" &&
    expectedFromExt !== declaredMime
  ) {
    return {
      valid: false,
      error: `File extension (${ext}) does not match declared file type (${declaredMime}).`,
      normalizedMimeType: declaredMime,
      extension: ext,
    };
  }

  const resolvedMime =
    expectedFromExt ??
    (declaredMime && declaredMime !== "application/octet-stream" ? declaredMime : null);

  if (!resolvedMime) {
    return {
      valid: false,
      error: "Unable to determine file format. Accepted formats: PDF, PNG, and JPEG (max 5 MB).",
      normalizedMimeType: null,
      extension: ext,
    };
  }

  return {
    valid: true,
    error: null,
    normalizedMimeType: resolvedMime,
    extension: ext,
  };
}

export interface DropValidationResult {
  file: File | null;
  validation: FileValidationResult;
}

export function validateDroppedFileList(
  files: FileList | File[] | null | undefined,
): DropValidationResult {
  const list = files ? Array.from(files) : [];
  if (list.length === 0) {
    return {
      file: null,
      validation: validateSelectedFile(null),
    };
  }
  if (list.length > 1) {
    return {
      file: null,
      validation: {
        valid: false,
        error: "Only one invoice file can be uploaded at a time. Drop or select a single PDF, PNG, or JPEG.",
        normalizedMimeType: null,
        extension: null,
      },
    };
  }
  const single = list[0];
  return {
    file: single,
    validation: validateSelectedFile(single),
  };
}
