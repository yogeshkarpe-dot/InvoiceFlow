import hashlib
import logging
import uuid
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db.normalization import normalize_invoice_number, normalize_vendor_name
from app.db.session import SessionLocal
from app.models.audit_event import AuditEvent
from app.models.enums import (
    AuditActorType,
    DuplicateStatus,
    InvoiceStatus,
    SourceType,
    ValidationStatus,
)
from app.models.invoice import Invoice, InvoiceLineItem
from app.models.vendor import Vendor

logger = logging.getLogger("invoiceflow.seed")

_SEED_NAMESPACE = uuid.UUID("7f3b5f40-4a12-4d7c-9c8a-202600000001")


def _seed_uuid(key: str) -> uuid.UUID:
    return uuid.uuid5(_SEED_NAMESPACE, key)


def _synthetic_sha256(key: str) -> str:
    return hashlib.sha256(f"invoiceflow-synthetic-seed:{key}".encode()).hexdigest()


def build_synthetic_seed_spec() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Return strictly synthetic vendor and invoice definitions with zero real PII."""
    vendors = [
        {
            "key": "northstar",
            "name": "Northstar Cloud Hosting LLC",
            "tax_id": "00-0000101",
            "email": "billing@northstar-cloud.example",
            "address": "100 Harbor Way, Suite 200, Fictional City, FC 90001",
        },
        {
            "key": "beacon",
            "name": "Beacon Legal Advisory LLP",
            "tax_id": "00-0000102",
            "email": "accounts@beacon-legal.example",
            "address": "240 Cedar Plaza, Floor 4, Sampletown, ST 10002",
        },
        {
            "key": "metro",
            "name": "Metro Electrical Services Co.",
            "tax_id": "00-0000103",
            "email": "ar@metro-electrical.example",
            "address": "88 Industrial Pkwy, Unit B, Demoville, DV 30003",
        },
        {
            "key": "apex",
            "name": "Apex Freight Logistics Inc.",
            "tax_id": "00-0000104",
            "email": "invoices@apex-freight.example",
            "address": "510 Dockside Ave, Port Example, PE 40004",
        },
        {
            "key": "cascade",
            "name": "Cascade Office Supply GmbH",
            "tax_id": "DE000000105",
            "email": "billing@cascade-supply.example",
            "address": "Musterstrasse 18, 10115 Exampleburg",
        },
        {
            "key": "summit",
            "name": "Summit Design Studio",
            "tax_id": "00-0000106",
            "email": "finance@summit-studio.example",
            "address": "75 Maple Terrace, Suite 12, Testborough, TB 50005",
        },
    ]

    invoices = [
        {
            "key": "inv-northstar-sep",
            "vendor_key": "northstar",
            "status": InvoiceStatus.APPROVED.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "northstar-sep-2026",
            "original_filename": "northstar_hosting_sep_2026.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 142310,
            "invoice_number": "INV-2026-0901",
            "invoice_date": date(2026, 9, 14),
            "due_date": date(2026, 10, 14),
            "currency": "USD",
            "po_number": "PO-901",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("3800.00"),
            "tax_amount": Decimal("300.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("4100.00"),
            "ai_confidence": Decimal("0.985"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": "Matched monthly hosting contract.",
            "rejection_reason": None,
            "reviewed_by": "Demo Seed",
            "reviewed_at": datetime(2026, 9, 16, 14, 0, tzinfo=UTC),
            "created_at": datetime(2026, 9, 15, 9, 0, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Managed PostgreSQL Cluster — September 2026",
                    "quantity": Decimal("1.0000"),
                    "unit_price": Decimal("2400.0000"),
                    "tax_amount": Decimal("190.00"),
                    "line_total": Decimal("2400.00"),
                },
                {
                    "line_order": 2,
                    "description": "Compute Worker Nodes (4 vCPU Pool)",
                    "quantity": Decimal("2.0000"),
                    "unit_price": Decimal("700.0000"),
                    "tax_amount": Decimal("110.00"),
                    "line_total": Decimal("1400.00"),
                },
            ],
        },
        {
            "key": "inv-northstar-oct",
            "vendor_key": "northstar",
            "status": InvoiceStatus.APPROVED.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "northstar-oct-2026",
            "original_filename": "northstar_hosting_oct_2026.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 148920,
            "invoice_number": "INV-2026-1004",
            "invoice_date": date(2026, 10, 12),
            "due_date": date(2026, 11, 11),
            "currency": "USD",
            "po_number": "PO-1004",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("4800.00"),
            "tax_amount": Decimal("440.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("5240.00"),
            "ai_confidence": Decimal("0.972"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": "Approved for October billing cycle.",
            "rejection_reason": None,
            "reviewed_by": "Demo Seed",
            "reviewed_at": datetime(2026, 10, 13, 16, 30, tzinfo=UTC),
            "created_at": datetime(2026, 10, 12, 11, 15, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Managed PostgreSQL Cluster — October 2026",
                    "quantity": Decimal("1.0000"),
                    "unit_price": Decimal("2400.0000"),
                    "tax_amount": Decimal("220.00"),
                    "line_total": Decimal("2400.00"),
                },
                {
                    "line_order": 2,
                    "description": "Dedicated Inference GPU Burst Hours",
                    "quantity": Decimal("40.0000"),
                    "unit_price": Decimal("60.0000"),
                    "tax_amount": Decimal("220.00"),
                    "line_total": Decimal("2400.00"),
                },
            ],
        },
        {
            "key": "inv-beacon-nov",
            "vendor_key": "beacon",
            "status": InvoiceStatus.APPROVED.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "beacon-nov-2026",
            "original_filename": "beacon_legal_nov_2026.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 112400,
            "invoice_number": "INV-2026-1102",
            "invoice_date": date(2026, 11, 5),
            "due_date": date(2026, 12, 5),
            "currency": "USD",
            "po_number": "PO-1102",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("3500.00"),
            "tax_amount": Decimal("0.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("3500.00"),
            "ai_confidence": Decimal("0.960"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": "Annual compliance retainer.",
            "rejection_reason": None,
            "reviewed_by": "Demo Seed",
            "reviewed_at": datetime(2026, 11, 6, 10, 45, tzinfo=UTC),
            "created_at": datetime(2026, 11, 5, 15, 20, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Contract Review & Vendor Compliance Retainer",
                    "quantity": Decimal("10.0000"),
                    "unit_price": Decimal("350.0000"),
                    "tax_amount": Decimal("0.00"),
                    "line_total": Decimal("3500.00"),
                },
            ],
        },
        {
            "key": "inv-metro-orig",
            "vendor_key": "metro",
            "status": InvoiceStatus.APPROVED.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "metro-nov-2026",
            "original_filename": "metro_electrical_410.png",
            "mime_type": "image/png",
            "file_size_bytes": 284110,
            "invoice_number": "INV-MES-2026-410",
            "invoice_date": date(2026, 11, 20),
            "due_date": date(2026, 12, 20),
            "currency": "USD",
            "po_number": "PO-410",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("1750.00"),
            "tax_amount": Decimal("100.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("1850.00"),
            "ai_confidence": Decimal("0.945"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": "Facility lighting retrofit.",
            "rejection_reason": None,
            "reviewed_by": "Demo Seed",
            "reviewed_at": datetime(2026, 11, 20, 17, 15, tzinfo=UTC),
            "created_at": datetime(2026, 11, 20, 14, 0, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Warehouse LED Panel Replacement",
                    "quantity": Decimal("10.0000"),
                    "unit_price": Decimal("125.0000"),
                    "tax_amount": Decimal("70.00"),
                    "line_total": Decimal("1250.00"),
                },
                {
                    "line_order": 2,
                    "description": "Licensed Electrician Labor (Hours)",
                    "quantity": Decimal("5.0000"),
                    "unit_price": Decimal("100.0000"),
                    "tax_amount": Decimal("30.00"),
                    "line_total": Decimal("500.00"),
                },
            ],
        },
        {
            "key": "inv-metro-near-dup",
            "vendor_key": "metro",
            "status": InvoiceStatus.NEEDS_REVIEW.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "metro-dup-scan-2026",
            "original_filename": "metro_electrical_rescan.png",
            "mime_type": "image/png",
            "file_size_bytes": 291045,
            "invoice_number": "INV-MES-2026-41O",
            "invoice_date": date(2026, 11, 21),
            "due_date": date(2026, 12, 20),
            "currency": "USD",
            "po_number": "PO-410",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("1750.00"),
            "tax_amount": Decimal("100.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("1850.00"),
            "ai_confidence": Decimal("0.880"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.POTENTIAL_DUPLICATE.value,
            "duplicate_of_key": "inv-metro-orig",
            "duplicate_details_json": [
                {
                    "matched_invoice_id": str(_seed_uuid("inv-metro-orig")),
                    "matched_invoice_number": "INV-MES-2026-410",
                    "matched_vendor_name": "Metro Electrical Services Co.",
                    "signal_type": "near_duplicate",
                    "severity": "medium",
                    "reason": (
                        "Same vendor, identical total ($1,850.00), and invoice date "
                        "within 3 days of approved invoice INV-MES-2026-410."
                    ),
                }
            ],
            "review_notes": None,
            "rejection_reason": None,
            "reviewed_by": None,
            "reviewed_at": None,
            "created_at": datetime(2026, 11, 22, 10, 5, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Warehouse LED Panel Replacement",
                    "quantity": Decimal("10.0000"),
                    "unit_price": Decimal("125.0000"),
                    "tax_amount": Decimal("70.00"),
                    "line_total": Decimal("1250.00"),
                },
                {
                    "line_order": 2,
                    "description": "Licensed Electrician Labor (Hours)",
                    "quantity": Decimal("5.0000"),
                    "unit_price": Decimal("100.0000"),
                    "tax_amount": Decimal("30.00"),
                    "line_total": Decimal("500.00"),
                },
            ],
        },
        {
            "key": "inv-apex-mismatch",
            "vendor_key": "apex",
            "status": InvoiceStatus.NEEDS_REVIEW.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "apex-mismatch-2026",
            "original_filename": "apex_freight_884.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 195880,
            "invoice_number": "INV-2026-884",
            "invoice_date": date(2026, 11, 28),
            "due_date": date(2026, 12, 28),
            "currency": "USD",
            "po_number": "PO-884",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("1300.00"),
            "tax_amount": Decimal("90.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("1440.00"),
            "ai_confidence": Decimal("0.910"),
            "validation_status": ValidationStatus.FAILED.value,
            "validation_issues_json": [
                {
                    "code": "TOTAL_MISMATCH",
                    "severity": "error",
                    "field": "total_amount",
                    "message": (
                        "subtotal_amount + tax_amount - discount_amount "
                        "does not equal total_amount within 0.05 tolerance."
                    ),
                    "expected": "1390.00",
                    "actual": "1440.00",
                    "difference": "50.00",
                }
            ],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": None,
            "rejection_reason": None,
            "reviewed_by": None,
            "reviewed_at": None,
            "created_at": datetime(2026, 11, 29, 8, 30, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Regional Pallet Freight — Route A",
                    "quantity": Decimal("2.0000"),
                    "unit_price": Decimal("450.0000"),
                    "tax_amount": Decimal("60.00"),
                    "line_total": Decimal("900.00"),
                },
                {
                    "line_order": 2,
                    "description": "Fuel Surcharge & Liftgate Handling",
                    "quantity": Decimal("1.0000"),
                    "unit_price": Decimal("400.0000"),
                    "tax_amount": Decimal("30.00"),
                    "line_total": Decimal("400.00"),
                },
            ],
        },
        {
            "key": "inv-cascade-eur",
            "vendor_key": "cascade",
            "status": InvoiceStatus.NEEDS_REVIEW.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "cascade-eur-2026",
            "original_filename": "cascade_supply_219.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 134500,
            "invoice_number": "INV-EU-2026-219",
            "invoice_date": date(2026, 11, 29),
            "due_date": date(2026, 12, 29),
            "currency": "EUR",
            "po_number": "PO-219-EU",
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("850.00"),
            "tax_amount": Decimal("161.50"),
            "discount_amount": Decimal("51.50"),
            "total_amount": Decimal("960.00"),
            "ai_confidence": Decimal("0.955"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": None,
            "rejection_reason": None,
            "reviewed_by": None,
            "reviewed_at": None,
            "created_at": datetime(2026, 11, 30, 12, 0, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Ergonomic Monitor Arms",
                    "quantity": Decimal("5.0000"),
                    "unit_price": Decimal("110.0000"),
                    "tax_amount": Decimal("104.50"),
                    "line_total": Decimal("550.00"),
                },
                {
                    "line_order": 2,
                    "description": "USB-C Docking Stations",
                    "quantity": Decimal("2.0000"),
                    "unit_price": Decimal("150.0000"),
                    "tax_amount": Decimal("57.00"),
                    "line_total": Decimal("300.00"),
                },
            ],
        },
        {
            "key": "inv-summit-rejected",
            "vendor_key": "summit",
            "status": InvoiceStatus.REJECTED.value,
            "source_type": SourceType.DEMO_SEED.value,
            "demo_asset_key": "summit-rejected-2026",
            "original_filename": "summit_design_771.pdf",
            "mime_type": "application/pdf",
            "file_size_bytes": 164200,
            "invoice_number": "INV-2026-771",
            "invoice_date": date(2026, 10, 25),
            "due_date": date(2026, 11, 24),
            "currency": "USD",
            "po_number": None,
            "payment_terms": "Net 30",
            "subtotal_amount": Decimal("1200.00"),
            "tax_amount": Decimal("0.00"),
            "discount_amount": Decimal("0.00"),
            "total_amount": Decimal("1200.00"),
            "ai_confidence": Decimal("0.930"),
            "validation_status": ValidationStatus.PASSED.value,
            "validation_issues_json": [],
            "duplicate_status": DuplicateStatus.NONE.value,
            "duplicate_of_key": None,
            "duplicate_details_json": [],
            "review_notes": None,
            "rejection_reason": "Unapproved out-of-scope creative work without valid PO.",
            "reviewed_by": "Demo Seed",
            "reviewed_at": datetime(2026, 10, 26, 15, 10, tzinfo=UTC),
            "created_at": datetime(2026, 10, 25, 18, 0, tzinfo=UTC),
            "line_items": [
                {
                    "line_order": 1,
                    "description": "Ad-hoc Brochure Layout Package",
                    "quantity": Decimal("1.0000"),
                    "unit_price": Decimal("1200.0000"),
                    "tax_amount": Decimal("0.00"),
                    "line_total": Decimal("1200.00"),
                },
            ],
        },
    ]
    return vendors, invoices


def seed_demo_data(db: Session) -> dict[str, int]:
    """Idempotently seed synthetic demo vendors, invoices, line items, and audit events."""
    vendor_specs, invoice_specs = build_synthetic_seed_spec()
    vendor_ids_by_key: dict[str, uuid.UUID] = {}

    for spec in vendor_specs:
        vendor_id = _seed_uuid(f"vendor:{spec['key']}")
        vendor_ids_by_key[spec["key"]] = vendor_id
        normalized_name = normalize_vendor_name(spec["name"])

        vendor = db.get(Vendor, vendor_id)
        if vendor is None:
            vendor = Vendor(
                id=vendor_id,
                is_demo=True,
                name=spec["name"],
                normalized_name=normalized_name,
                tax_id=spec["tax_id"],
                email=spec["email"],
                address=spec["address"],
            )
            db.add(vendor)
        else:
            vendor.name = spec["name"]
            vendor.normalized_name = normalized_name
            vendor.tax_id = spec["tax_id"]
            vendor.email = spec["email"]
            vendor.address = spec["address"]

    db.flush()

    vendor_lookup = {v["key"]: v for v in vendor_specs}

    for spec in invoice_specs:
        inv_id = _seed_uuid(spec["key"])
        vendor_spec = vendor_lookup[spec["vendor_key"]]
        vendor_id = vendor_ids_by_key[spec["vendor_key"]]
        duplicate_of_id = (
            _seed_uuid(spec["duplicate_of_key"]) if spec["duplicate_of_key"] else None
        )
        inv_num_norm = normalize_invoice_number(spec["invoice_number"])

        invoice = db.get(Invoice, inv_id)
        if invoice is None:
            invoice = Invoice(
                id=inv_id,
                is_demo=True,
                vendor_id=vendor_id,
                status=spec["status"],
                source_type=spec["source_type"],
                demo_asset_key=spec["demo_asset_key"],
                original_filename=spec["original_filename"],
                mime_type=spec["mime_type"],
                file_size_bytes=spec["file_size_bytes"],
                file_sha256=_synthetic_sha256(spec["key"]),
                vendor_name_extracted=vendor_spec["name"],
                vendor_tax_id_extracted=vendor_spec["tax_id"],
                vendor_email_extracted=vendor_spec["email"],
                vendor_address_extracted=vendor_spec["address"],
                invoice_number=spec["invoice_number"],
                invoice_number_normalized=inv_num_norm,
                invoice_date=spec["invoice_date"],
                due_date=spec["due_date"],
                currency=spec["currency"],
                po_number=spec["po_number"],
                payment_terms=spec["payment_terms"],
                subtotal_amount=spec["subtotal_amount"],
                tax_amount=spec["tax_amount"],
                discount_amount=spec["discount_amount"],
                total_amount=spec["total_amount"],
                ai_confidence=spec["ai_confidence"],
                ai_model="gemini-2.5-flash",
                ai_prompt_version="v1",
                raw_extraction_json={
                    "synthetic_seed": True,
                    "invoice_number": spec["invoice_number"],
                    "vendor_name": vendor_spec["name"],
                    "total_amount": str(spec["total_amount"]),
                },
                extraction_error=None,
                validation_status=spec["validation_status"],
                validation_issues_json=spec["validation_issues_json"],
                duplicate_status=spec["duplicate_status"],
                duplicate_of_invoice_id=duplicate_of_id,
                duplicate_details_json=spec["duplicate_details_json"],
                review_notes=spec["review_notes"],
                rejection_reason=spec["rejection_reason"],
                reviewed_by=spec["reviewed_by"],
                reviewed_at=spec["reviewed_at"],
                created_at=spec["created_at"],
                updated_at=spec["reviewed_at"] or spec["created_at"],
            )
            db.add(invoice)
        else:
            invoice.vendor_id = vendor_id
            invoice.status = spec["status"]
            invoice.validation_status = spec["validation_status"]
            invoice.validation_issues_json = spec["validation_issues_json"]
            invoice.duplicate_status = spec["duplicate_status"]
            invoice.duplicate_of_invoice_id = duplicate_of_id
            invoice.duplicate_details_json = spec["duplicate_details_json"]

        db.flush()

        db.execute(delete(InvoiceLineItem).where(InvoiceLineItem.invoice_id == inv_id))
        for item in spec["line_items"]:
            db.add(
                InvoiceLineItem(
                    id=_seed_uuid(f"{spec['key']}:line:{item['line_order']}"),
                    invoice_id=inv_id,
                    line_order=item["line_order"],
                    description=item["description"],
                    quantity=item["quantity"],
                    unit_price=item["unit_price"],
                    tax_amount=item["tax_amount"],
                    line_total=item["line_total"],
                    created_at=spec["created_at"],
                    updated_at=spec["created_at"],
                )
            )

        db.execute(delete(AuditEvent).where(AuditEvent.invoice_id == inv_id))
        db.add(
            AuditEvent(
                id=_seed_uuid(f"{spec['key']}:audit:uploaded"),
                invoice_id=inv_id,
                is_demo=True,
                event_type="invoice.uploaded",
                actor_type=AuditActorType.DEMO_SEED.value,
                actor_label="Demo Seed",
                summary=f"Loaded synthetic invoice {spec['original_filename']}.",
                metadata_json={"source_type": SourceType.DEMO_SEED.value},
                created_at=spec["created_at"],
            )
        )
        db.add(
            AuditEvent(
                id=_seed_uuid(f"{spec['key']}:audit:validated"),
                invoice_id=inv_id,
                is_demo=True,
                event_type="invoice.validated",
                actor_type=AuditActorType.SYSTEM.value,
                actor_label="Deterministic Validator",
                summary=f"Validation status: {spec['validation_status']}.",
                metadata_json={"validation_status": spec["validation_status"]},
                created_at=spec["created_at"],
            )
        )
        if spec["duplicate_status"] == DuplicateStatus.POTENTIAL_DUPLICATE.value:
            db.add(
                AuditEvent(
                    id=_seed_uuid(f"{spec['key']}:audit:duplicate"),
                    invoice_id=inv_id,
                    is_demo=True,
                    event_type="invoice.duplicate_detected",
                    actor_type=AuditActorType.SYSTEM.value,
                    actor_label="Duplicate Detector",
                    summary="Flagged potential near-duplicate invoice.",
                    metadata_json={"duplicate_details": spec["duplicate_details_json"]},
                    created_at=spec["created_at"],
                )
            )
        if spec["status"] == InvoiceStatus.APPROVED.value and spec["reviewed_at"]:
            db.add(
                AuditEvent(
                    id=_seed_uuid(f"{spec['key']}:audit:approved"),
                    invoice_id=inv_id,
                    is_demo=True,
                    event_type="invoice.approved",
                    actor_type=AuditActorType.DEMO_SEED.value,
                    actor_label="Demo Seed",
                    summary=f"Approved synthetic invoice {spec['invoice_number']}.",
                    metadata_json={"notes": spec["review_notes"]},
                    created_at=spec["reviewed_at"],
                )
            )
        elif spec["status"] == InvoiceStatus.REJECTED.value and spec["reviewed_at"]:
            db.add(
                AuditEvent(
                    id=_seed_uuid(f"{spec['key']}:audit:rejected"),
                    invoice_id=inv_id,
                    is_demo=True,
                    event_type="invoice.rejected",
                    actor_type=AuditActorType.DEMO_SEED.value,
                    actor_label="Demo Seed",
                    summary=f"Rejected synthetic invoice {spec['invoice_number']}.",
                    metadata_json={"rejection_reason": spec["rejection_reason"]},
                    created_at=spec["reviewed_at"],
                )
            )

    db.commit()

    demo_vendors = db.scalars(select(Vendor).where(Vendor.is_demo.is_(True))).all()
    demo_invoices = db.scalars(select(Invoice).where(Invoice.is_demo.is_(True))).all()
    return {"vendors": len(demo_vendors), "invoices": len(demo_invoices)}


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    with SessionLocal() as db:
        counts = seed_demo_data(db)
        logger.info("Seeded synthetic demo data: %s", counts)


if __name__ == "__main__":
    main()
