import csv
import io
from collections.abc import Iterable
from decimal import Decimal

from app.models.invoice import Invoice

DANGEROUS_CSV_PREFIXES = ("=", "+", "-", "@", "\t", "\r", "\n")


def sanitize_csv_cell(value: object | None) -> str:
    """Neutralize CSV formula injection (CWE-1236) and strip null bytes safely."""
    if value is None:
        return ""
    if isinstance(value, Decimal):
        return str(value)
    text = str(value).replace("\x00", "")
    stripped = text.lstrip(" \t\r\n\x0b\x0c")
    if text.startswith(DANGEROUS_CSV_PREFIXES) or stripped.startswith(DANGEROUS_CSV_PREFIXES):
        return "'" + text
    return text


def render_invoices_csv(invoices: Iterable[Invoice], *, export_mode: str = "summary") -> str:
    """Render workspace-scoped invoices in either `summary` or `line_items` CSV format."""
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")

    if export_mode == "line_items":
        writer.writerow(
            [
                "invoice_id",
                "status",
                "vendor_name",
                "invoice_number",
                "invoice_date",
                "currency",
                "invoice_total",
                "line_order",
                "description",
                "quantity",
                "unit_price",
                "line_tax_amount",
                "line_total",
            ]
        )
        for inv in invoices:
            vendor_name = inv.vendor_name_extracted or (inv.vendor.name if inv.vendor else None)
            items = sorted(inv.line_items, key=lambda li: li.line_order)
            if not items:
                writer.writerow(
                    [
                        str(inv.id),
                        sanitize_csv_cell(inv.status),
                        sanitize_csv_cell(vendor_name),
                        sanitize_csv_cell(inv.invoice_number),
                        inv.invoice_date.isoformat() if inv.invoice_date else "",
                        sanitize_csv_cell(inv.currency),
                        f"{inv.total_amount:.2f}" if inv.total_amount is not None else "",
                        "",
                        "",
                        "",
                        "",
                        "",
                        "",
                    ]
                )
                continue
            for item in items:
                writer.writerow(
                    [
                        str(inv.id),
                        sanitize_csv_cell(inv.status),
                        sanitize_csv_cell(vendor_name),
                        sanitize_csv_cell(inv.invoice_number),
                        inv.invoice_date.isoformat() if inv.invoice_date else "",
                        sanitize_csv_cell(inv.currency),
                        f"{inv.total_amount:.2f}" if inv.total_amount is not None else "",
                        item.line_order,
                        sanitize_csv_cell(item.description),
                        f"{item.quantity:.4f}" if item.quantity is not None else "",
                        f"{item.unit_price:.4f}" if item.unit_price is not None else "",
                        f"{item.tax_amount:.2f}" if item.tax_amount is not None else "",
                        f"{item.line_total:.2f}" if item.line_total is not None else "",
                    ]
                )
        return buf.getvalue()

    writer.writerow(
        [
            "invoice_id",
            "status",
            "vendor_name",
            "vendor_tax_id",
            "invoice_number",
            "invoice_date",
            "due_date",
            "currency",
            "po_number",
            "subtotal_amount",
            "tax_amount",
            "discount_amount",
            "total_amount",
            "validation_status",
            "duplicate_status",
            "ai_confidence",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
        ]
    )
    for inv in invoices:
        vendor_name = inv.vendor_name_extracted or (inv.vendor.name if inv.vendor else None)
        vendor_tax = inv.vendor_tax_id_extracted or (inv.vendor.tax_id if inv.vendor else None)
        writer.writerow(
            [
                str(inv.id),
                sanitize_csv_cell(inv.status),
                sanitize_csv_cell(vendor_name),
                sanitize_csv_cell(vendor_tax),
                sanitize_csv_cell(inv.invoice_number),
                inv.invoice_date.isoformat() if inv.invoice_date else "",
                inv.due_date.isoformat() if inv.due_date else "",
                sanitize_csv_cell(inv.currency),
                sanitize_csv_cell(inv.po_number),
                f"{inv.subtotal_amount:.2f}" if inv.subtotal_amount is not None else "",
                f"{inv.tax_amount:.2f}" if inv.tax_amount is not None else "",
                f"{inv.discount_amount:.2f}" if inv.discount_amount is not None else "",
                f"{inv.total_amount:.2f}" if inv.total_amount is not None else "",
                sanitize_csv_cell(inv.validation_status),
                sanitize_csv_cell(inv.duplicate_status),
                f"{inv.ai_confidence:.3f}" if inv.ai_confidence is not None else "",
                sanitize_csv_cell(inv.reviewed_by),
                inv.reviewed_at.isoformat() if inv.reviewed_at else "",
                sanitize_csv_cell(inv.rejection_reason),
            ]
        )
    return buf.getvalue()
