"""Generate deterministic synthetic, non-PII invoice PDFs for testing and Demo Mode."""

from pathlib import Path


def _escape_pdf_text(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_pdf_bytes(pages_lines: list[list[str]]) -> bytes:
    """Construct a valid minimal multi-page PDF 1.4 document using standard Helvetica font."""
    objects: list[bytes] = []

    # 1: Catalog, 2: Pages, 3: Font (Helvetica)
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


SAMPLES_SPEC: dict[str, list[list[str]]] = {
    "northstar_clean.pdf": [
        [
            "INVOICE",
            "Vendor: Northstar Cloud Hosting LLC",
            "Tax ID: 00-0000101",
            "Email: billing@northstar-cloud.example",
            "Address: 100 Harbor Way, Suite 200, Fictional City, FC 90001",
            "------------------------------------------------------------",
            "Invoice Number: INV-2026-1042",
            "Invoice Date: 2026-11-15",
            "Due Date: 2026-12-15",
            "Currency: USD",
            "PO Number: PO-449",
            "Payment Terms: Net 30",
            "------------------------------------------------------------",
            "Line Items:",
            "1. Managed Kubernetes Cluster (Nov 2026) | Qty: 1 | Unit: 1200.00 | Total: 1200.00",
            "2. Automated Encrypted Backup Storage | Qty: 4 | Unit: 50.00 | Total: 200.00",
            "------------------------------------------------------------",
            "Subtotal: 1400.00 USD",
            "Tax: 140.00 USD",
            "Discount: 0.00 USD",
            "Total Due: 1540.00 USD",
        ]
    ],
    "cascade_supply_eur.pdf": [
        [
            "INVOICE (SYNTHETIC DEMO)",
            "Vendor: Cascade Office Supply GmbH",
            "Tax ID: DE000000105",
            "Email: billing@cascade-supply.example",
            "Address: Musterstrasse 18, 10115 Exampleburg",
            "------------------------------------------------------------",
            "Invoice Number: INV-EU-2026-219",
            "Invoice Date: 2026-11-29",
            "Currency: EUR",
            "------------------------------------------------------------",
            "Line Items:",
            "1. Ergonomic Monitor Arms | Qty: 5 | Unit: 110.00 | Total: 550.00",
            "2. USB-C Docking Stations | Qty: 2 | Unit: 150.00 | Total: 300.00",
            "------------------------------------------------------------",
            "Subtotal: 850.00 EUR",
            "VAT (19%): 161.50 EUR",
            "Total Due: 1011.50 EUR",
        ]
    ],
    "metro_electrical_multipage.pdf": [
        [
            "INVOICE - PAGE 1 OF 2",
            "Vendor: Metro Electrical Services Co.",
            "Tax ID: 00-0000103",
            "Email: ar@metro-electrical.example",
            "Address: 88 Industrial Pkwy, Unit B, Demoville, DV 30003",
            "------------------------------------------------------------",
            "Invoice Number: INV-MES-2026-410",
            "Invoice Date: 2026-11-20",
            "Due Date: 2026-12-20",
            "Currency: USD",
            "PO Number: PO-410",
            "Payment Terms: Net 30",
            "------------------------------------------------------------",
            "Line Items (Continued on Page 2):",
            "1. Warehouse LED Panel Replacement | Qty: 10 | Unit: 125.00 | Total: 1250.00",
            "2. Licensed Electrician Labor (Hours) | Qty: 5 | Unit: 100.00 | Total: 500.00",
        ],
        [
            "INVOICE - PAGE 2 OF 2",
            "Invoice Number: INV-MES-2026-410",
            "------------------------------------------------------------",
            "3. Conduit & Safety Breaker Hardware | Qty: 1 | Unit: 150.00 | Total: 150.00",
            "------------------------------------------------------------",
            "Subtotal: 1900.00 USD",
            "Tax: 114.00 USD",
            "Discount: 0.00 USD",
            "Total Due: 2014.00 USD",
        ],
    ],
    "apex_freight_missing_tax.pdf": [
        [
            "FREIGHT BILL / INVOICE",
            "Vendor: Apex Freight Logistics Inc.",
            "Address: 510 Dockside Ave, Port Example, PE 40004",
            "------------------------------------------------------------",
            "Invoice Number: INV-2026-884",
            "Invoice Date: 2026-11-28",
            "Due Date: 2026-12-28",
            "Currency: USD",
            "PO Number: PO-884",
            "------------------------------------------------------------",
            "1. Regional Pallet Freight - Route A | Qty: 2 | Unit: 450.00 | Total: 900.00",
            "2. Fuel Surcharge & Liftgate Handling | Qty: 1 | Unit: 400.00 | Total: 400.00",
            "------------------------------------------------------------",
            "Subtotal: 1300.00 USD",
            "Total Amount Due: 1390.00 USD",
        ]
    ],
}


def main() -> None:
    samples_dir = Path(__file__).resolve().parent
    for filename, pages in SAMPLES_SPEC.items():
        output_path = samples_dir / filename
        output_path.write_bytes(build_pdf_bytes(pages))
        print(f"Generated {output_path.name} ({output_path.stat().st_size} bytes, {len(pages)} pages)")


if __name__ == "__main__":
    main()
