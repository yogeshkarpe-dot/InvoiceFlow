# Synthetic Invoice Samples

This directory contains **synthetic, non-confidential sample invoice PDFs** used for local testing, automated tests, and `DemoExtractionProvider` in Public Demo Mode.

| File | Scenario | Pages | Notes |
| :--- | :--- | :--- | :--- |
| `northstar_clean.pdf` | Clean cloud hosting invoice (`USD`) | 1 | Complete vendor/header fields & 2 line items |
| `cascade_supply_eur.pdf` | European office supply invoice (`EUR`) | 1 | Omits `due_date`, `po_number`, and `discount_amount` (tests `null` preservation) |
| `metro_electrical_multipage.pdf` | Multi-page electrical services invoice (`USD`) | 2 | Tests multi-page PDF extraction within the 5-page cap |
| `apex_freight_missing_tax.pdf` | Freight invoice (`USD`) | 1 | Omits `vendor_tax_id`, `vendor_email`, `tax_amount`, and `discount_amount` |

Regenerate these fixtures cleanly via:
```powershell
python samples/generate_samples.py
```

> **Security Rule:** Never store real customer, vendor, or personally identifiable financial invoices in this directory.
