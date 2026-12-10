"""Read-only synthetic E2E assertions; emits no credentials or document contents."""

import json
import os
import sys
from pathlib import Path

from sqlalchemy import create_engine, func, select
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def main():
    from app.models import AuditEvent, Invoice, InvoiceDocument, User

    run_probe(AuditEvent, Invoice, InvoiceDocument, User)


def run_probe(AuditEvent, Invoice, InvoiceDocument, User):
    url = os.environ.get("TEST_DATABASE_URL", "")

    if not (make_url(url).database or "").endswith("_e2e"):
        raise SystemExit("Dedicated E2E database required")
    with Session(create_engine(url)) as db:
        if sys.argv[1] == "counts":
            result = {model.__tablename__: db.scalar(select(func.count()).select_from(model))
                      for model in (Invoice, AuditEvent)}
        elif sys.argv[1] == "user":
            user = db.scalar(select(User).where(User.email == sys.argv[2]))
            result = {"exists": user is not None, "full_name": user.full_name if user else None}
        else:
            import uuid

            invoice = db.get(Invoice, uuid.UUID(sys.argv[2]))
            result = {
                "status": invoice.status, "owner": str(invoice.user_id),
                "total": str(invoice.total_amount), "raw_total": str(
                    invoice.raw_extraction_json.get("total_amount")),
                "line_count": len(invoice.line_items),
                "document_stored": db.get(InvoiceDocument, invoice.id) is not None,
                "events": [{"id": str(ev.id), "type": ev.event_type} for ev in db.scalars(
                    select(AuditEvent).where(AuditEvent.invoice_id == invoice.id))],
            }
        print(json.dumps(result))


if __name__ == '__main__':
    main()

