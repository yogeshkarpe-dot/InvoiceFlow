import io
import struct
from pathlib import Path

import pytest
from pypdf import PdfWriter

from app.core.errors import AppError
from app.demo.fixtures import resolve_samples_dir
from app.services.file_validation import read_upload_bytes, validate_upload_bytes


def _make_blank_pdf(pages: int) -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=612, height=792)
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def _make_png(width: int = 16, height: int = 16) -> bytes:
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", 13)
        + b"IHDR"
        + ihdr_data
        + b"\x00\x00\x00\x00"
    )


def _make_jpeg() -> bytes:
    return b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"


def test_valid_synthetic_pdf_png_jpeg_and_sha256() -> None:
    pdf_path = resolve_samples_dir() / "northstar_clean.pdf"
    pdf_bytes = pdf_path.read_bytes()
    validated_pdf = validate_upload_bytes(
        pdf_bytes,
        filename="northstar_clean.pdf",
        declared_content_type="application/pdf",
    )
    assert validated_pdf.mime_type == "application/pdf"
    assert validated_pdf.page_count == 1
    assert len(validated_pdf.file_sha256) == 64

    validated_png = validate_upload_bytes(
        _make_png(),
        filename="receipt.png",
        declared_content_type="image/png",
    )
    assert validated_png.mime_type == "image/png"
    assert validated_png.page_count is None

    validated_jpg = validate_upload_bytes(
        _make_jpeg(),
        filename="scan.jpg",
        declared_content_type="image/jpeg",
    )
    assert validated_jpg.mime_type == "image/jpeg"
    assert validated_jpg.page_count is None


def test_rejects_oversized_and_empty_files() -> None:
    with pytest.raises(AppError) as empty_err:
        validate_upload_bytes(b"", filename="empty.pdf")
    assert empty_err.value.status_code == 422

    oversized = b"%PDF-1.4\n" + b"0" * (5_242_881 - len(b"%PDF-1.4\n"))
    with pytest.raises(AppError) as big_err:
        validate_upload_bytes(oversized, filename="huge.pdf")
    assert big_err.value.status_code == 413
    assert big_err.value.code == "PAYLOAD_TOO_LARGE"


@pytest.mark.anyio
async def test_streaming_upload_reader_enforces_size_limit() -> None:
    class FakeUploadFile:
        def __init__(self, data: bytes) -> None:
            self._buf = io.BytesIO(data)

        async def read(self, size: int = -1) -> bytes:
            return self._buf.read(size)

    too_big = FakeUploadFile(b"x" * 1025)
    with pytest.raises(AppError) as err:
        await read_upload_bytes(too_big, max_bytes=1024)  # type: ignore[arg-type]
    assert err.value.status_code == 413


def test_rejects_spoofed_extensions_svg_and_corrupt_files() -> None:
    # Executable / text masquerading as PDF
    with pytest.raises(AppError) as err_exe:
        validate_upload_bytes(b"MZ\x90\x00not-a-pdf", filename="fake.pdf")
    assert err_exe.value.status_code == 415

    # PNG magic bytes with .pdf extension mismatch
    with pytest.raises(AppError) as err_ext:
        validate_upload_bytes(_make_png(), filename="spoofed.pdf")
    assert err_ext.value.status_code == 415

    # SVG XSS vector rejected
    with pytest.raises(AppError) as err_svg:
        validate_upload_bytes(b"<svg onload=alert(1)></svg>", filename="evil.svg")
    assert err_svg.value.status_code == 415

    # Corrupt PDF header
    with pytest.raises(AppError) as err_bad_pdf:
        validate_upload_bytes(b"%PDF-1.4\ncorrupted-garbage", filename="broken.pdf")
    assert err_bad_pdf.value.status_code == 415


def test_pdf_page_limit_enforced_at_5_pages() -> None:
    five_pages = _make_blank_pdf(5)
    ok = validate_upload_bytes(five_pages, filename="five.pdf")
    assert ok.page_count == 5

    six_pages = _make_blank_pdf(6)
    with pytest.raises(AppError) as err_pages:
        validate_upload_bytes(six_pages, filename="six.pdf")
    assert err_pages.value.status_code == 422
    assert err_pages.value.code == "PDF_PAGE_LIMIT_EXCEEDED"


def test_encrypted_pdf_rejected() -> None:
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    writer.encrypt("secret")
    buf = io.BytesIO()
    writer.write(buf)

    with pytest.raises(AppError) as err_enc:
        validate_upload_bytes(buf.getvalue(), filename="locked.pdf")
    assert err_enc.value.status_code == 422
    assert err_enc.value.code == "PDF_ENCRYPTED"


def test_all_sample_pdfs_in_repo_are_valid() -> None:
    samples = sorted(Path(resolve_samples_dir()).glob("*.pdf"))
    assert len(samples) >= 3
    for pdf_path in samples:
        validated = validate_upload_bytes(pdf_path.read_bytes(), filename=pdf_path.name)
        assert validated.mime_type == "application/pdf"
        assert 1 <= (validated.page_count or 0) <= 5
