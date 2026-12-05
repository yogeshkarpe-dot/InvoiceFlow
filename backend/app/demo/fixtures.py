from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

from app.schemas.extraction import ExtractedInvoiceData, ExtractedLineItem


@dataclass(frozen=True, slots=True)
class DemoFixtureDefinition:
    sample_key: str
    title: str
    filename: str
    mime_type: str
    description: str
    scenario_tag: str
    extracted_data: ExtractedInvoiceData


def resolve_samples_dir() -> Path:
    """Locate the repository samples/ directory reliably from backend/ or repo root."""
    here = Path(__file__).resolve()
    candidates = [
        here.parents[3] / "samples",
        here.parents[2] / "samples",
        Path.cwd() / "samples",
        Path.cwd().parent / "samples",
    ]
    for candidate in candidates:
        if candidate.is_dir():
            return candidate
    raise FileNotFoundError("Synthetic samples directory could not be located.")


DEMO_FIXTURES: dict[str, DemoFixtureDefinition] = {
    "northstar-clean": DemoFixtureDefinition(
        sample_key="northstar-clean",
        title="Northstar Cloud Hosting (Clean USD)",
        filename="northstar_clean.pdf",
        mime_type="application/pdf",
        description="Complete 1-page synthetic cloud infrastructure invoice with 2 line items.",
        scenario_tag="clean_valid",
        extracted_data=ExtractedInvoiceData(
            vendor_name="Northstar Cloud Hosting LLC",
            vendor_tax_id="00-0000101",
            vendor_email="billing@northstar-cloud.example",
            vendor_address="100 Harbor Way, Suite 200, Fictional City, FC 90001",
            invoice_number="INV-2026-1042",
            invoice_date=date(2026, 11, 15),
            due_date=date(2026, 12, 15),
            currency="USD",
            po_number="PO-449",
            payment_terms="Net 30",
            subtotal_amount=Decimal("1400.00"),
            tax_amount=Decimal("140.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("1540.00"),
            ai_confidence=Decimal("0.980"),
            line_items=[
                ExtractedLineItem(
                    line_order=1,
                    description="Managed Kubernetes Cluster (Nov 2026)",
                    quantity=Decimal("1.0000"),
                    unit_price=Decimal("1200.0000"),
                    tax_amount=None,
                    line_total=Decimal("1200.00"),
                ),
                ExtractedLineItem(
                    line_order=2,
                    description="Automated Encrypted Backup Storage",
                    quantity=Decimal("4.0000"),
                    unit_price=Decimal("50.0000"),
                    tax_amount=None,
                    line_total=Decimal("200.00"),
                ),
            ],
        ),
    ),
    "cascade-supply-eur": DemoFixtureDefinition(
        sample_key="cascade-supply-eur",
        title="Cascade Office Supply (EUR / Omitted Fields)",
        filename="cascade_supply_eur.pdf",
        mime_type="application/pdf",
        description=(
            "Synthetic European invoice omitting due_date, po_number, and discount_amount "
            "to verify null preservation."
        ),
        scenario_tag="missing_optional_fields",
        extracted_data=ExtractedInvoiceData(
            vendor_name="Cascade Office Supply GmbH",
            vendor_tax_id="DE000000105",
            vendor_email="billing@cascade-supply.example",
            vendor_address="Musterstrasse 18, 10115 Exampleburg",
            invoice_number="INV-EU-2026-219",
            invoice_date=date(2026, 11, 29),
            due_date=None,
            currency="EUR",
            po_number=None,
            payment_terms=None,
            subtotal_amount=Decimal("850.00"),
            tax_amount=Decimal("161.50"),
            discount_amount=None,
            total_amount=Decimal("1011.50"),
            ai_confidence=Decimal("0.960"),
            line_items=[
                ExtractedLineItem(
                    line_order=1,
                    description="Ergonomic Monitor Arms",
                    quantity=Decimal("5.0000"),
                    unit_price=Decimal("110.0000"),
                    tax_amount=None,
                    line_total=Decimal("550.00"),
                ),
                ExtractedLineItem(
                    line_order=2,
                    description="USB-C Docking Stations",
                    quantity=Decimal("2.0000"),
                    unit_price=Decimal("150.0000"),
                    tax_amount=None,
                    line_total=Decimal("300.00"),
                ),
            ],
        ),
    ),
    "metro-multipage": DemoFixtureDefinition(
        sample_key="metro-multipage",
        title="Metro Electrical Services (2-Page USD)",
        filename="metro_electrical_multipage.pdf",
        mime_type="application/pdf",
        description="Synthetic 2-page facilities electrical invoice spanning 3 line items.",
        scenario_tag="multipage_pdf",
        extracted_data=ExtractedInvoiceData(
            vendor_name="Metro Electrical Services Co.",
            vendor_tax_id="00-0000103",
            vendor_email="ar@metro-electrical.example",
            vendor_address="88 Industrial Pkwy, Unit B, Demoville, DV 30003",
            invoice_number="INV-MES-2026-410",
            invoice_date=date(2026, 11, 20),
            due_date=date(2026, 12, 20),
            currency="USD",
            po_number="PO-410",
            payment_terms="Net 30",
            subtotal_amount=Decimal("1900.00"),
            tax_amount=Decimal("114.00"),
            discount_amount=Decimal("0.00"),
            total_amount=Decimal("2014.00"),
            ai_confidence=Decimal("0.955"),
            line_items=[
                ExtractedLineItem(
                    line_order=1,
                    description="Warehouse LED Panel Replacement",
                    quantity=Decimal("10.0000"),
                    unit_price=Decimal("125.0000"),
                    tax_amount=None,
                    line_total=Decimal("1250.00"),
                ),
                ExtractedLineItem(
                    line_order=2,
                    description="Licensed Electrician Labor (Hours)",
                    quantity=Decimal("5.0000"),
                    unit_price=Decimal("100.0000"),
                    tax_amount=None,
                    line_total=Decimal("500.00"),
                ),
                ExtractedLineItem(
                    line_order=3,
                    description="Conduit & Safety Breaker Hardware",
                    quantity=Decimal("1.0000"),
                    unit_price=Decimal("150.0000"),
                    tax_amount=None,
                    line_total=Decimal("150.00"),
                ),
            ],
        ),
    ),
    "apex-missing-tax": DemoFixtureDefinition(
        sample_key="apex-missing-tax",
        title="Apex Freight Logistics (Omitted Tax / Subtotal Delta)",
        filename="apex_freight_missing_tax.pdf",
        mime_type="application/pdf",
        description=(
            "Synthetic freight invoice omitting tax_id and tax line while total differs "
            "from subtotal."
        ),
        scenario_tag="math_mismatch_candidate",
        extracted_data=ExtractedInvoiceData(
            vendor_name="Apex Freight Logistics Inc.",
            vendor_tax_id=None,
            vendor_email=None,
            vendor_address="510 Dockside Ave, Port Example, PE 40004",
            invoice_number="INV-2026-884",
            invoice_date=date(2026, 11, 28),
            due_date=date(2026, 12, 28),
            currency="USD",
            po_number="PO-884",
            payment_terms=None,
            subtotal_amount=Decimal("1300.00"),
            tax_amount=None,
            discount_amount=None,
            total_amount=Decimal("1390.00"),
            ai_confidence=Decimal("0.940"),
            line_items=[
                ExtractedLineItem(
                    line_order=1,
                    description="Regional Pallet Freight - Route A",
                    quantity=Decimal("2.0000"),
                    unit_price=Decimal("450.0000"),
                    tax_amount=None,
                    line_total=Decimal("900.00"),
                ),
                ExtractedLineItem(
                    line_order=2,
                    description="Fuel Surcharge & Liftgate Handling",
                    quantity=Decimal("1.0000"),
                    unit_price=Decimal("400.0000"),
                    tax_amount=None,
                    line_total=Decimal("400.00"),
                ),
            ],
        ),
    ),
}


def load_fixture_bytes(sample_key: str) -> tuple[DemoFixtureDefinition, bytes]:
    """Load the synthetic fixture definition and raw PDF bytes from samples/."""
    fixture = DEMO_FIXTURES.get(sample_key)
    if fixture is None:
        raise KeyError(sample_key)
    pdf_path = resolve_samples_dir() / fixture.filename
    return fixture, pdf_path.read_bytes()


def fixture_raw_payload(fixture: DemoFixtureDefinition) -> dict[str, Any]:
    """Return deterministic JSON payload representing the documented fixture output."""
    return {
        "fixture_source": f"samples/{fixture.filename}",
        "live_ai_executed": False,
        **fixture.extracted_data.model_dump(mode="json"),
    }
