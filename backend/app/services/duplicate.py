from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.models.enums import DuplicateStatus, InvoiceStatus
from app.models.invoice import Invoice
from app.services.workspace import workspace_conditions

NEAR_DUPLICATE_WINDOW_DAYS = 3


@dataclass(frozen=True, slots=True)
class DuplicateMatch:
    matched_invoice_id: UUID
    matched_invoice_number: str | None
    matched_vendor_name: str | None
    signal_type: str  # exact_file_duplicate | vendor_invoice_number_duplicate | near_duplicate
    severity: str     # high | medium
    reason: str

    def to_dict(self) -> dict[str, Any]:
        return {
            "matched_invoice_id": str(self.matched_invoice_id),
            "matched_invoice_number": self.matched_invoice_number,
            "matched_vendor_name": self.matched_vendor_name,
            "signal_type": self.signal_type,
            "severity": self.severity,
            "reason": self.reason,
        }


@dataclass(frozen=True, slots=True)
class DuplicateDetectionResult:
    duplicate_status: str
    duplicate_of_invoice_id: UUID | None
    matches: tuple[DuplicateMatch, ...]

    def details_as_dicts(self) -> list[dict[str, Any]]:
        return [m.to_dict() for m in self.matches]


def _resolve_display_vendor(inv: Invoice) -> str | None:
    if inv.vendor_name_extracted:
        return inv.vendor_name_extracted
    if inv.vendor is not None:
        return inv.vendor.name
    return None


def detect_duplicates(
    db: Session,
    *,
    is_demo: bool,
    user_id: UUID | None = None,
    file_sha256: str | None,
    vendor_id: UUID | None,
    vendor_name: str | None,
    invoice_number: str | None,
    invoice_date: date | None,
    total_amount: Decimal | None,
    exclude_invoice_id: UUID | None = None,
) -> DuplicateDetectionResult:
    """Detect exact file, business-id, and near-duplicate invoices strictly per workspace."""
    norm_vendor = normalize_vendor_name(vendor_name) if vendor_name else ""
    norm_inv_num = normalize_invoice_number(invoice_number) if invoice_number else ""

    matches_by_id: dict[UUID, DuplicateMatch] = {}
    scope_filters = workspace_conditions(Invoice, is_demo=is_demo, user_id=user_id)

    def _base_query():
        stmt = select(Invoice).where(
            *scope_filters,
            Invoice.status != InvoiceStatus.REJECTED.value,
        )
        if exclude_invoice_id is not None:
            stmt = stmt.where(Invoice.id != exclude_invoice_id)
        return stmt

    # Signal 1: Exact file SHA-256 hash match (high severity)
    if file_sha256:
        hash_rows = db.scalars(
            _base_query()
            .where(Invoice.file_sha256 == file_sha256)
            .order_by(Invoice.created_at.asc())
        ).all()
        for row in hash_rows:
            matches_by_id[row.id] = DuplicateMatch(
                matched_invoice_id=row.id,
                matched_invoice_number=row.invoice_number,
                matched_vendor_name=_resolve_display_vendor(row),
                signal_type="exact_file_duplicate",
                severity="high",
                reason="Exact SHA-256 file hash matches an existing active invoice.",
            )

    # Signal 2: Business duplicate using normalized vendor + normalized invoice identifier (high)
    if norm_inv_num and (vendor_id is not None or norm_vendor):
        inv_num_candidates = db.scalars(
            _base_query()
            .where(Invoice.invoice_number_normalized == norm_inv_num)
            .order_by(Invoice.created_at.asc())
        ).all()
        for row in inv_num_candidates:
            same_vendor = (vendor_id is not None and row.vendor_id == vendor_id) or (
                bool(norm_vendor)
                and normalize_vendor_name(_resolve_display_vendor(row) or "") == norm_vendor
            )
            if same_vendor and row.id not in matches_by_id:
                matches_by_id[row.id] = DuplicateMatch(
                    matched_invoice_id=row.id,
                    matched_invoice_number=row.invoice_number,
                    matched_vendor_name=_resolve_display_vendor(row),
                    signal_type="vendor_invoice_number_duplicate",
                    severity="high",
                    reason=(
                        "Normalized vendor and invoice identifier match an existing active invoice."
                    ),
                )

    # Signal 3: Near-duplicate heuristic: same vendor + exact total + invoice_date within ±3 days
    if (
        (vendor_id is not None or norm_vendor)
        and total_amount is not None
        and invoice_date is not None
    ):
        date_low = invoice_date - timedelta(days=NEAR_DUPLICATE_WINDOW_DAYS)
        date_high = invoice_date + timedelta(days=NEAR_DUPLICATE_WINDOW_DAYS)
        near_candidates = db.scalars(
            _base_query()
            .where(
                Invoice.total_amount == total_amount,
                Invoice.invoice_date.is_not(None),
                Invoice.invoice_date >= date_low,
                Invoice.invoice_date <= date_high,
            )
            .order_by(Invoice.created_at.asc())
        ).all()
        for row in near_candidates:
            same_vendor = (vendor_id is not None and row.vendor_id == vendor_id) or (
                bool(norm_vendor)
                and normalize_vendor_name(_resolve_display_vendor(row) or "") == norm_vendor
            )
            if same_vendor and row.id not in matches_by_id:
                matches_by_id[row.id] = DuplicateMatch(
                    matched_invoice_id=row.id,
                    matched_invoice_number=row.invoice_number,
                    matched_vendor_name=_resolve_display_vendor(row),
                    signal_type="near_duplicate",
                    severity="medium",
                    reason=(
                        f"Same vendor, identical total ({total_amount:.2f}), and invoice date "
                        f"within ±{NEAR_DUPLICATE_WINDOW_DAYS} days."
                    ),
                )

    ordered = tuple(
        sorted(
            matches_by_id.values(),
            key=lambda m: 0 if m.severity == "high" else 1,
        )
    )
    if not ordered:
        return DuplicateDetectionResult(
            duplicate_status=DuplicateStatus.NONE.value,
            duplicate_of_invoice_id=None,
            matches=(),
        )

    return DuplicateDetectionResult(
        duplicate_status=DuplicateStatus.POTENTIAL_DUPLICATE.value,
        duplicate_of_invoice_id=ordered[0].matched_invoice_id,
        matches=ordered,
    )
