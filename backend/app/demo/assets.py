"""Deterministic synthetic PDF & PNG asset renderer for seeded Public Demo invoices."""

import struct
import zlib
from collections.abc import Sequence

# Compact 5x7 uppercase/ASCII bitmap glyph rows (5 bits/row x 7 rows).
# Covers digits, punctuation, and ASCII uppercase/lowercase cleanly.
_GLYPHS_5X7: dict[str, tuple[int, ...]] = {
    " ": (0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00),
    "-": (0x00, 0x00, 0x00, 0x1F, 0x00, 0x00, 0x00),
    ".": (0x00, 0x00, 0x00, 0x00, 0x00, 0x06, 0x06),
    ",": (0x00, 0x00, 0x00, 0x00, 0x06, 0x06, 0x04),
    ":": (0x00, 0x06, 0x06, 0x00, 0x06, 0x06, 0x00),
    "/": (0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10),
    "$": (0x04, 0x0F, 0x14, 0x0E, 0x05, 0x1E, 0x04),
    "(": (0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02),
    ")": (0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08),
    "|": (0x04, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04),
    "#": (0x0A, 0x1F, 0x0A, 0x0A, 0x1F, 0x0A, 0x00),
    "0": (0x0E, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0E),
    "1": (0x04, 0x0C, 0x04, 0x04, 0x04, 0x04, 0x0E),
    "2": (0x0E, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1F),
    "3": (0x1E, 0x01, 0x01, 0x0E, 0x01, 0x01, 0x1E),
    "4": (0x02, 0x06, 0x0A, 0x12, 0x1F, 0x02, 0x02),
    "5": (0x1F, 0x10, 0x1E, 0x01, 0x01, 0x11, 0x0E),
    "6": (0x06, 0x08, 0x10, 0x1E, 0x11, 0x11, 0x0E),
    "7": (0x1F, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08),
    "8": (0x0E, 0x11, 0x11, 0x0E, 0x11, 0x11, 0x0E),
    "9": (0x0E, 0x11, 0x11, 0x0F, 0x01, 0x02, 0x0C),
    "A": (0x0E, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11),
    "B": (0x1E, 0x11, 0x11, 0x1E, 0x11, 0x11, 0x1E),
    "C": (0x0E, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0E),
    "D": (0x1C, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1C),
    "E": (0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x1F),
    "F": (0x1F, 0x10, 0x10, 0x1E, 0x10, 0x10, 0x10),
    "G": (0x0E, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0F),
    "H": (0x11, 0x11, 0x11, 0x1F, 0x11, 0x11, 0x11),
    "I": (0x0E, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0E),
    "J": (0x07, 0x02, 0x02, 0x02, 0x12, 0x12, 0x0C),
    "K": (0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11),
    "L": (0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1F),
    "M": (0x11, 0x1B, 0x15, 0x15, 0x11, 0x11, 0x11),
    "N": (0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11),
    "O": (0x0E, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E),
    "P": (0x1E, 0x11, 0x11, 0x1E, 0x10, 0x10, 0x10),
    "Q": (0x0E, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0D),
    "R": (0x1E, 0x11, 0x11, 0x1E, 0x14, 0x12, 0x11),
    "S": (0x0F, 0x10, 0x10, 0x0E, 0x01, 0x01, 0x1E),
    "T": (0x1F, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04),
    "U": (0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0E),
    "V": (0x11, 0x11, 0x11, 0x11, 0x11, 0x0A, 0x04),
    "W": (0x11, 0x11, 0x11, 0x15, 0x15, 0x1B, 0x11),
    "X": (0x11, 0x11, 0x0A, 0x04, 0x0A, 0x11, 0x11),
    "Y": (0x11, 0x11, 0x0A, 0x04, 0x04, 0x04, 0x04),
    "Z": (0x1F, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1F),
}


def _escape_pdf_text(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_synthetic_pdf_bytes(pages_lines: Sequence[Sequence[str]]) -> bytes:
    """Construct a valid minimal multi-page PDF 1.4 document using standard Helvetica font."""
    objects: list[bytes] = []
    page_count = len(pages_lines)
    first_page_obj_id = 4
    kids_refs = " ".join(f"{first_page_obj_id + i * 2} 0 R" for i in range(page_count))

    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objects.append(f"<< /Type /Pages /Kids [{kids_refs}] /Count {page_count} >>".encode("ascii"))
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")

    for idx, lines in enumerate(pages_lines):
        page_obj_id = first_page_obj_id + idx * 2
        content_obj_id = page_obj_id + 1
        stream_commands = ["BT", "/F1 11 Tf", "50 760 Td", "16 TL"]
        for line in lines:
            stream_commands.append(f"({_escape_pdf_text(line)}) Tj T*")
        stream_commands.append("ET")
        stream_bytes = ("\n".join(stream_commands)).encode("latin-1", errors="replace")

        page_dict = (
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 3 0 R >> >> /Contents {content_obj_id} 0 R >>"
        ).encode("ascii")
        content_obj = (
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        )
        objects.append(page_dict)
        objects.append(content_obj)

    buf = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: list[int] = [0]
    for obj_id, obj_body in enumerate(objects, start=1):
        offsets.append(len(buf))
        buf.extend(f"{obj_id} 0 obj\n".encode("ascii"))
        buf.extend(obj_body)
        buf.extend(b"\nendobj\n")

    xref_offset = len(buf)
    buf.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    buf.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        buf.extend(f"{offset:010d} 00000 n \n".encode("ascii"))

    buf.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(buf)


def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def build_synthetic_png_bytes(
    lines: Sequence[str], *, width: int = 760, height: int = 640
) -> bytes:
    """Render a crisp lossless grayscale PNG invoice scan without external image libraries."""
    rows = [bytearray(b"\x00" + b"\xff" * width) for _ in range(height)]

    # Draw subtle top banner stripe & border box
    for y in range(18, 22):
        for x in range(24, width - 24):
            rows[y][1 + x] = 0x1D
    for y in range(height - 22, height - 18):
        for x in range(24, width - 24):
            rows[y][1 + x] = 0xCB

    scale = 2
    y_cursor = 42
    for line in lines:
        if line.startswith("---"):
            for x in range(36, width - 36):
                if 0 <= y_cursor + 6 < height:
                    rows[y_cursor + 6][1 + x] = 0x94
            y_cursor += 18
            continue

        x_cursor = 36
        for raw_ch in line.upper():
            glyph = _GLYPHS_5X7.get(raw_ch, _GLYPHS_5X7[" "])
            if x_cursor + 6 * scale >= width - 32:
                break
            for row_idx, row_bits in enumerate(glyph):
                for col_idx in range(5):
                    if row_bits & (1 << (4 - col_idx)):
                        for sy in range(scale):
                            py = y_cursor + row_idx * scale + sy
                            if 0 <= py < height:
                                for sx in range(scale):
                                    px = x_cursor + col_idx * scale + sx
                                    if 0 <= px < width:
                                        rows[py][1 + px] = 0x0F
            x_cursor += 6 * scale
        y_cursor += 24
        if y_cursor + 20 >= height - 24:
            break

    raw_scanlines = b"".join(rows)
    compressed = zlib.compress(raw_scanlines, level=6)
    ihdr = struct.pack(">IIBBBBB", width, height, 8, 0, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", compressed)
        + _png_chunk(b"IEND", b"")
    )


SEEDED_DEMO_ASSET_SPECS: dict[str, tuple[str, str, Sequence[Sequence[str]]]] = {
    "northstar-sep-2026": (
        "application/pdf",
        "pdf",
        [
            [
                "INVOICE (SYNTHETIC DEMO)",
                "Vendor: Northstar Cloud Hosting LLC",
                "Tax ID: 00-0000101  |  billing@northstar-cloud.example",
                "------------------------------------------------------------",
                "Invoice Number: INV-2026-0901",
                "Invoice Date: 2026-09-14   Due Date: 2026-10-14",
                "PO Number: PO-901          Terms: Net 30",
                "Currency: USD",
                "------------------------------------------------------------",
                "1. Managed PostgreSQL Cluster - September 2026   2400.00",
                "2. Compute Worker Nodes (4 vCPU Pool)   2 x 700   1400.00",
                "------------------------------------------------------------",
                "Subtotal: 3800.00 USD",
                "Tax:       300.00 USD",
                "Discount:    0.00 USD",
                "Total Due: 4100.00 USD",
            ]
        ],
    ),
    "northstar-oct-2026": (
        "application/pdf",
        "pdf",
        [
            [
                "INVOICE (SYNTHETIC DEMO)",
                "Vendor: Northstar Cloud Hosting LLC",
                "Tax ID: 00-0000101  |  billing@northstar-cloud.example",
                "------------------------------------------------------------",
                "Invoice Number: INV-2026-1004",
                "Invoice Date: 2026-10-12   Due Date: 2026-11-11",
                "PO Number: PO-1004         Terms: Net 30",
                "Currency: USD",
                "------------------------------------------------------------",
                "1. Managed PostgreSQL Cluster - October 2026     2400.00",
                "2. Dedicated Inference GPU Burst Hours  40 x 60  2400.00",
                "------------------------------------------------------------",
                "Subtotal: 4800.00 USD",
                "Tax:       440.00 USD",
                "Discount:    0.00 USD",
                "Total Due: 5240.00 USD",
            ]
        ],
    ),
    "beacon-nov-2026": (
        "application/pdf",
        "pdf",
        [
            [
                "INVOICE (SYNTHETIC DEMO)",
                "Vendor: Beacon Legal Advisory LLP",
                "Tax ID: 00-0000102  |  accounts@beacon-legal.example",
                "------------------------------------------------------------",
                "Invoice Number: INV-2026-1102",
                "Invoice Date: 2026-11-05   Due Date: 2026-12-05",
                "PO Number: PO-1102         Terms: Net 30",
                "Currency: USD",
                "------------------------------------------------------------",
                "1. Contract Review & Vendor Compliance Retainer  3500.00",
                "   Qty: 10.0000 hrs  Unit: 350.0000",
                "------------------------------------------------------------",
                "Subtotal: 3500.00 USD",
                "Tax:         0.00 USD",
                "Discount:    0.00 USD",
                "Total Due: 3500.00 USD",
            ]
        ],
    ),
    "metro-nov-2026": (
        "image/png",
        "png",
        [
            [
                "METRO ELECTRICAL SERVICES CO. - ORIGINAL SCAN",
                "------------------------------------------------------------",
                "INVOICE NO: INV-MES-2026-410   PO: PO-410   CURRENCY: USD",
                "DATE: 2026-11-20   DUE: 2026-12-20   TERMS: NET 30",
                "------------------------------------------------------------",
                "1. WAREHOUSE LED PANEL REPLACEMENT  10 X 125.00 = 1250.00",
                "2. LICENSED ELECTRICIAN LABOR        5 X 100.00 =  500.00",
                "------------------------------------------------------------",
                "SUBTOTAL: 1750.00 USD",
                "TAX:       100.00 USD",
                "DISCOUNT:    0.00 USD",
                "TOTAL DUE: 1850.00 USD",
            ]
        ],
    ),
    "metro-dup-scan-2026": (
        "image/png",
        "png",
        [
            [
                "METRO ELECTRICAL SERVICES CO. - RESCAN COPY",
                "------------------------------------------------------------",
                "INVOICE NO: INV-MES-2026-41O   PO: PO-410   CURRENCY: USD",
                "DATE: 2026-11-21   DUE: 2026-12-20   TERMS: NET 30",
                "------------------------------------------------------------",
                "1. WAREHOUSE LED PANEL REPLACEMENT  10 X 125.00 = 1250.00",
                "2. LICENSED ELECTRICIAN LABOR        5 X 100.00 =  500.00",
                "------------------------------------------------------------",
                "SUBTOTAL: 1750.00 USD",
                "TAX:       100.00 USD",
                "DISCOUNT:    0.00 USD",
                "TOTAL DUE: 1850.00 USD",
                "NOTE: POTENTIAL NEAR-DUPLICATE SCAN OF INV-MES-2026-410",
            ]
        ],
    ),
    "apex-mismatch-2026": (
        "application/pdf",
        "pdf",
        [
            [
                "FREIGHT BILL / INVOICE (SYNTHETIC DEMO)",
                "Vendor: Apex Freight Logistics Inc.",
                "Tax ID: 00-0000104  |  invoices@apex-freight.example",
                "------------------------------------------------------------",
                "Invoice Number: INV-2026-884",
                "Invoice Date: 2026-11-28   Due Date: 2026-12-28",
                "PO Number: PO-884          Terms: Net 30",
                "Currency: USD",
                "------------------------------------------------------------",
                "1. Regional Pallet Freight - Route A   2 x 450    900.00",
                "2. Fuel Surcharge & Liftgate Handling  1 x 400    400.00",
                "------------------------------------------------------------",
                "Subtotal: 1300.00 USD",
                "Tax:        90.00 USD",
                "Discount:    0.00 USD",
                "Total Amount Due: 1440.00 USD  [+$50.00 Mismatch vs 1390.00]",
            ]
        ],
    ),
    "cascade-eur-2026": (
        "application/pdf",
        "pdf",
        [
            [
                "RECHNUNG / INVOICE (SYNTHETIC DEMO)",
                "Vendor: Cascade Office Supply GmbH",
                "Tax ID: DE000000105  |  billing@cascade-supply.example",
                "------------------------------------------------------------",
                "Invoice Number: INV-EU-2026-219",
                "Invoice Date: 2026-11-29   Due Date: 2026-12-29",
                "PO Number: PO-219-EU       Terms: Net 30",
                "Currency: EUR",
                "------------------------------------------------------------",
                "1. Ergonomic Monitor Arms     5 x 110.00          550.00",
                "2. USB-C Docking Stations     2 x 150.00          300.00",
                "------------------------------------------------------------",
                "Subtotal:  850.00 EUR",
                "VAT (19%): 161.50 EUR",
                "Discount:  -51.50 EUR",
                "Total Due: 960.00 EUR",
            ]
        ],
    ),
    "summit-rejected-2026": (
        "application/pdf",
        "pdf",
        [
            [
                "CREATIVE SERVICES INVOICE (SYNTHETIC DEMO)",
                "Vendor: Summit Design Studio",
                "Tax ID: 00-0000106  |  finance@summit-studio.example",
                "------------------------------------------------------------",
                "Invoice Number: INV-2026-771",
                "Invoice Date: 2026-10-25   Due Date: 2026-11-24",
                "PO Number: [NONE]          Terms: Net 30",
                "Currency: USD",
                "------------------------------------------------------------",
                "1. Ad-hoc Brochure Layout Package   1 x 1200     1200.00",
                "------------------------------------------------------------",
                "Subtotal: 1200.00 USD",
                "Tax:         0.00 USD",
                "Discount:    0.00 USD",
                "Total Due: 1200.00 USD",
            ]
        ],
    ),
}


def render_seeded_demo_asset(asset_key: str) -> tuple[str, bytes] | None:
    """Return `(mime_type, binary_bytes)` for a seeded synthetic demo invoice asset key."""
    spec = SEEDED_DEMO_ASSET_SPECS.get(asset_key)
    if spec is None:
        return None
    mime_type, kind, pages_lines = spec
    if kind == "png":
        return mime_type, build_synthetic_png_bytes(pages_lines[0])
    return mime_type, build_synthetic_pdf_bytes(pages_lines)
