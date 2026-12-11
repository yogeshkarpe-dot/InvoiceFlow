import hashlib
import io
import re
import struct
import zlib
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


def _image_error():
    return AppError(status_code=415, code="UNSUPPORTED_MEDIA_TYPE",
                    message="Invalid, truncated or oversized image container.")


def _check_dimensions(width: int, height: int):
    if (not width or not height or width > 10000 or height > 10000
            or width * height > 25_000_000):
        raise _image_error()


def _validate_png(data: bytes):
    cursor = 8
    chunks = 0
    has_data = False
    while cursor + 12 <= len(data):
        length = struct.unpack(">I", data[cursor:cursor + 4])[0]
        kind = data[cursor + 4:cursor + 8]
        end = cursor + 8 + length
        if end + 4 > len(data) or chunks > 4096:
            raise _image_error()
        if zlib.crc32(data[cursor + 4:end]) & 0xFFFFFFFF != struct.unpack(
                ">I", data[end:end + 4])[0]:
            raise _image_error()
        if chunks == 0:
            if kind != b"IHDR" or length != 13:
                raise _image_error()
            _check_dimensions(*struct.unpack(">II", data[cursor + 8:cursor + 16]))
        has_data = has_data or kind == b"IDAT"
        if kind == b"IEND":
            if length != 0 or not has_data or end + 4 != len(data):
                raise _image_error()
            return
        cursor = end + 4
        chunks += 1
    raise _image_error()


def _validate_jpeg(data: bytes):
    cursor = 2
    has_frame = False
    while cursor + 4 <= len(data):
        if data[cursor] != 0xFF:
            raise _image_error()
        while cursor < len(data) and data[cursor] == 0xFF:
            cursor += 1
        if cursor + 3 > len(data):
            raise _image_error()
        marker = data[cursor]
        cursor += 1
        length = struct.unpack(">H", data[cursor:cursor + 2])[0]
        if length < 2 or cursor + length > len(data):
            raise _image_error()
        if marker in {0xC0, 0xC1, 0xC2}:
            if length < 8:
                raise _image_error()
            height, width = struct.unpack(">HH", data[cursor + 3:cursor + 7])
            _check_dimensions(width, height)
            has_frame = True
        if marker == 0xDA:
            if has_frame and data.endswith(b"\xff\xd9") and cursor + length < len(data) - 2:
                return
            raise _image_error()
        cursor += length
    raise _image_error()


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
    raw_name = (filename or "invoice").replace("\\", "/").rsplit("/", 1)[-1]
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
        _validate_png(file_bytes)
        return "image/png"
    if len(file_bytes) >= 12 and file_bytes.startswith(b"\xff\xd8\xff") and file_bytes[3] >= 0xC0:
        _validate_jpeg(file_bytes)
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
