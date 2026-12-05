import hashlib
import io
import re
import struct
from dataclasses import dataclass
from pathlib import Path

from fastapi import UploadFile, status
from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PdfReadError

from app.core.errors import AppError

ALLOWED_MIME_TYPES = frozenset({"application/pdf", "image/png", "image/jpeg"})
_EXTENSION_TO_MIME: dict[str, str] = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}
_READ_CHUNK_BYTES = 65_536
_FILENAME_CLEAN_RE = re.compile(r"[^A-Za-z0-9._ -]+")


@dataclass(frozen=True, slots=True)
class ValidatedUpload:
    """Validated in-memory upload artifact ready for extraction; bytes are never persisted."""

    original_filename: str
    mime_type: str
    file_size_bytes: int
    file_sha256: str
    page_count: int | None
    file_bytes: bytes


def sanitize_filename(filename: str | None) -> str:
    """Sanitize untrusted upload filename without leaking path segments or control chars."""
    raw_name = Path(filename or "invoice").name
    cleaned = _FILENAME_CLEAN_RE.sub("_", raw_name).strip(" .")
    if not cleaned:
        cleaned = "invoice"
    return cleaned[:255]


def _detect_mime_from_bytes(file_bytes: bytes) -> str:
    if file_bytes.startswith(b"%PDF-"):
        return "application/pdf"
    if len(file_bytes) >= 24 and file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        if file_bytes[12:16] != b"IHDR":
            raise AppError(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                code="UNSUPPORTED_MEDIA_TYPE",
                message="Invalid PNG image header.",
            )
        width, height = struct.unpack(">II", file_bytes[16:24])
        if width == 0 or height == 0:
            raise AppError(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                code="UNSUPPORTED_MEDIA_TYPE",
                message="Invalid PNG dimensions.",
            )
        return "image/png"
    if len(file_bytes) >= 12 and file_bytes.startswith(b"\xff\xd8\xff") and file_bytes[3] >= 0xC0:
        return "image/jpeg"

    raise AppError(
        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
        code="UNSUPPORTED_MEDIA_TYPE",
        message="Unsupported or invalid file format. Accepted formats: PDF, PNG, JPEG.",
    )


def _validate_pdf_structure(file_bytes: bytes, *, max_pdf_pages: int) -> int:
    try:
        reader = PdfReader(io.BytesIO(file_bytes), strict=False)
    except (PdfReadError, ValueError, TypeError, OSError) as exc:
        raise AppError(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            code="UNSUPPORTED_MEDIA_TYPE",
            message="Uploaded file is not a valid readable PDF.",
        ) from exc

    if reader.is_encrypted:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="PDF_ENCRYPTED",
            message="Encrypted or password-protected PDFs are not supported.",
        )

    try:
        page_count = len(reader.pages)
    except (PdfReadError, FileNotDecryptedError, ValueError, TypeError) as exc:
        raise AppError(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            code="UNSUPPORTED_MEDIA_TYPE",
            message="Unable to parse PDF page structure.",
        ) from exc

    if page_count < 1:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="Uploaded PDF contains no pages.",
        )
    if page_count > max_pdf_pages:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="PDF_PAGE_LIMIT_EXCEEDED",
            message=f"PDF exceeds the maximum allowed {max_pdf_pages} pages.",
            details={"page_count": page_count, "max_pages": max_pdf_pages},
        )
    return page_count


async def read_upload_bytes(upload: UploadFile, *, max_bytes: int) -> bytes:
    """Read upload stream with bounded memory enforcement (rejects > max_bytes immediately)."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(_READ_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            raise AppError(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                code="PAYLOAD_TOO_LARGE",
                message=f"Uploaded file exceeds maximum allowed size of {max_bytes} bytes (5 MB).",
                details={"max_bytes": max_bytes},
            )
        chunks.append(chunk)

    if total == 0:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="Uploaded file is empty.",
        )
    return b"".join(chunks)


def validate_upload_bytes(
    file_bytes: bytes,
    *,
    filename: str | None = None,
    declared_content_type: str | None = None,
    max_bytes: int = 5_242_880,
    max_pdf_pages: int = 5,
) -> ValidatedUpload:
    """Validate file size, magic bytes, extension consistency, PDF page limit, and SHA-256."""
    size = len(file_bytes)
    if size == 0:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="Uploaded file is empty.",
        )
    if size > max_bytes:
        raise AppError(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            code="PAYLOAD_TOO_LARGE",
            message=f"Uploaded file exceeds maximum allowed size of {max_bytes} bytes (5 MB).",
            details={"max_bytes": max_bytes},
        )

    detected_mime = _detect_mime_from_bytes(file_bytes)
    safe_name = sanitize_filename(filename)

    ext = Path(safe_name).suffix.lower()
    if ext:
        expected_mime = _EXTENSION_TO_MIME.get(ext)
        if expected_mime is None or expected_mime != detected_mime:
            raise AppError(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                code="UNSUPPORTED_MEDIA_TYPE",
                message=(
                    f"File extension '{ext}' does not match actual content format "
                    f"({detected_mime})."
                ),
            )

    if declared_content_type:
        normalized_declared = declared_content_type.split(";")[0].strip().lower()
        if normalized_declared == "image/jpg":
            normalized_declared = "image/jpeg"
        if (
            normalized_declared
            and normalized_declared != "application/octet-stream"
            and normalized_declared != detected_mime
        ):
            raise AppError(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                code="UNSUPPORTED_MEDIA_TYPE",
                message="Declared Content-Type does not match actual file format.",
            )

    page_count: int | None = None
    if detected_mime == "application/pdf":
        page_count = _validate_pdf_structure(file_bytes, max_pdf_pages=max_pdf_pages)

    file_sha256 = hashlib.sha256(file_bytes).hexdigest()
    return ValidatedUpload(
        original_filename=safe_name,
        mime_type=detected_mime,
        file_size_bytes=size,
        file_sha256=file_sha256,
        page_count=page_count,
        file_bytes=file_bytes,
    )
