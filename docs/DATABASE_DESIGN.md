# Database Design — InvoiceFlow AI

**Database Engine:** PostgreSQL 16 (Neon Serverless Free Tier, `1 GB` limit)  
**ORM / Migrations:** SQLAlchemy 2.0 + Alembic + `psycopg` (v3)  
**Primary Key Strategy:** `UUID` (application-generated `uuid.uuid4()` or DB `gen_random_uuid()`)

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    VENDORS ||--o{ INVOICES : "canonicalizes"
    INVOICES ||--o{ INVOICE_LINE_ITEMS : "contains"
    INVOICES ||--o| INVOICE_DOCUMENTS : "stores_binary"
    INVOICES ||--o{ AUDIT_EVENTS : "logs"
    INVOICES ||--o{ INVOICES : "duplicate_of"

    VENDORS {
        uuid id PK
        boolean is_demo
        varchar name
        varchar normalized_name
        varchar tax_id
        varchar email
        text address
        timestamptz created_at
        timestamptz updated_at
    }

    INVOICES {
        uuid id PK
        boolean is_demo
        uuid vendor_id FK
        varchar status
        varchar source_type
        varchar demo_asset_key
        varchar original_filename
        varchar mime_type
        integer file_size_bytes
        char file_sha256
        varchar vendor_name_extracted
        varchar vendor_tax_id_extracted
        varchar vendor_email_extracted
        text vendor_address_extracted
        varchar invoice_number
        varchar invoice_number_normalized
        date invoice_date
        date due_date
        char currency
        varchar po_number
        varchar payment_terms
        numeric subtotal_amount
        numeric tax_amount
        numeric discount_amount
        numeric total_amount
        numeric ai_confidence
        varchar ai_model
        varchar ai_prompt_version
        jsonb raw_extraction_json
        text extraction_error
        varchar validation_status
        jsonb validation_issues_json
        varchar duplicate_status
        uuid duplicate_of_invoice_id FK
        jsonb duplicate_details_json
        text review_notes
        text rejection_reason
        varchar reviewed_by
        timestamptz reviewed_at
        timestamptz created_at
        timestamptz updated_at
    }

    INVOICE_LINE_ITEMS {
        uuid id PK
        uuid invoice_id FK
        integer line_order
        text description
        numeric quantity
        numeric unit_price
        numeric tax_amount
        numeric line_total
        timestamptz created_at
        timestamptz updated_at
    }

    INVOICE_DOCUMENTS {
        uuid invoice_id PK_FK
        varchar mime_type
        integer file_size_bytes
        bytea content_bytes
        timestamptz created_at
    }

    AUDIT_EVENTS {
        uuid id PK
        uuid invoice_id FK
        boolean is_demo
        varchar event_type
        varchar actor_type
        varchar actor_label
        text summary
        jsonb metadata_json
        timestamptz created_at
    }
```

---

## 2. Canonical Enumerations

Defined as application-level string `Enum`s enforced by PostgreSQL `CHECK` constraints (avoiding cumbersome `ALTER TYPE` Alembic migrations during a 3-day build):

| Concept | Allowed Values |
| :--- | :--- |
| `status` | `'uploaded'`, `'extracting'`, `'needs_review'`, `'approved'`, `'rejected'`, `'failed'` |
| `source_type` | `'upload'`, `'demo_seed'`, `'demo_sample'` |
| `validation_status` | `'pending'`, `'passed'`, `'warning'`, `'failed'` |
| `duplicate_status` | `'none'`, `'potential_duplicate'` |
| `actor_type` | `'operator'`, `'system'`, `'demo_seed'` |

---

## 3. Table Definitions

### 3.1 `vendors`
Canonicalizes vendor names per workspace (`is_demo`) to prevent duplicate vendor fragmentation across dashboard aggregations and search.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `is_demo` | `BOOLEAN` | NO | `false` | Isolates synthetic demo vendors from live workspace |
| `name` | `VARCHAR(255)` | NO | — | Display name (e.g., `"Northstar Cloud Hosting LLC"`) |
| `normalized_name` | `VARCHAR(255)` | NO | — | Lowercase trimmed punctuation-stripped canonical key |
| `tax_id` | `VARCHAR(100)` | YES | `NULL` | Extracted tax/EIN/VAT ID |
| `email` | `VARCHAR(255)` | YES | `NULL` | Vendor billing email |
| `address` | `TEXT` | YES | `NULL` | Vendor mailing address |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Record creation time |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Auto-updated on change |

**Indexes & Constraints:**
- `UNIQUE (is_demo, normalized_name)` (`uq_vendors_demo_normalized_name`)
- `ix_vendors_demo_name` on `(is_demo, name)`

---

### 3.2 `invoices`
Core invoice header, extraction provenance, validation snapshot, duplicate flag, and review decision.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `is_demo` | `BOOLEAN` | NO | `false` | `true` = synthetic public demo row; `false` = live operator row |
| `vendor_id` | `UUID` | YES | `NULL` | FK → `vendors.id` (`ON DELETE SET NULL`) |
| `status` | `VARCHAR(32)` | NO | `'uploaded'` | `CHECK (status IN ('uploaded','extracting','needs_review','approved','rejected','failed'))` |
| `source_type` | `VARCHAR(32)` | NO | `'upload'` | `CHECK (source_type IN ('upload','demo_seed','demo_sample'))` |
| `demo_asset_key` | `VARCHAR(64)` | YES | `NULL` | Static asset identifier for demo invoices (avoids storing demo blobs in DB) |
| `original_filename` | `VARCHAR(255)` | NO | — | Sanitized filename at upload |
| `mime_type` | `VARCHAR(100)` | NO | — | Verified MIME (`application/pdf`, `image/png`, `image/jpeg`, `image/webp`) |
| `file_size_bytes` | `INTEGER` | NO | — | `CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880)` (5 MiB max) |
| `file_sha256` | `CHAR(64)` | NO | — | Hex SHA-256 of raw file bytes (`CHECK (char_length(file_sha256) = 64)`) |
| `vendor_name_extracted` | `VARCHAR(255)` | YES | `NULL` | Editable/extracted vendor display name on this invoice |
| `vendor_tax_id_extracted` | `VARCHAR(100)` | YES | `NULL` | Vendor tax ID on invoice |
| `vendor_email_extracted` | `VARCHAR(255)` | YES | `NULL` | Vendor email on invoice |
| `vendor_address_extracted` | `TEXT` | YES | `NULL` | Vendor address on invoice |
| `invoice_number` | `VARCHAR(128)` | YES | `NULL` | Human-visible invoice number |
| `invoice_number_normalized` | `VARCHAR(128)` | YES | `NULL` | Uppercased alphanumeric-trimmed key for duplicate matching |
| `invoice_date` | `DATE` | YES | `NULL` | Issue date |
| `due_date` | `DATE` | YES | `NULL` | Payment due date |
| `currency` | `CHAR(3)` | YES | `NULL` | ISO 4217 uppercase code (`NULL` if omitted on document; `CHECK (currency IS NULL OR char_length(currency) = 3)`) |
| `po_number` | `VARCHAR(128)` | YES | `NULL` | Optional Purchase Order reference |
| `payment_terms` | `VARCHAR(128)` | YES | `NULL` | e.g., `"Net 30"` |
| `subtotal_amount` | `NUMERIC(14,2)` | YES | `NULL` | Pre-tax subtotal |
| `tax_amount` | `NUMERIC(14,2)` | YES | `NULL` | Extracted tax (`NULL` if omitted on document; never fabricated) |
| `discount_amount` | `NUMERIC(14,2)` | YES | `NULL` | Extracted discount (`NULL` if omitted on document; never fabricated) |
| `total_amount` | `NUMERIC(14,2)` | YES | `NULL` | Grand total due |
| `ai_confidence` | `NUMERIC(4,3)` | YES | `NULL` | `0.000` to `1.000` (`CHECK (ai_confidence IS NULL OR (ai_confidence >= 0 AND ai_confidence <= 1))`) |
| `ai_model` | `VARCHAR(64)` | YES | `NULL` | Model identifier used (e.g., `gemini-2.5-flash`) |
| `ai_prompt_version` | `VARCHAR(32)` | YES | `NULL` | Prompt template version (e.g., `v1`) |
| `raw_extraction_json` | `JSONB` | YES | `NULL` | Verbatim validated Gemini JSON output |
| `extraction_error` | `TEXT` | YES | `NULL` | Sanitized error message when `status = 'failed'` |
| `validation_status` | `VARCHAR(16)` | NO | `'pending'` | `CHECK (validation_status IN ('pending','passed','warning','failed'))` |
| `validation_issues_json` | `JSONB` | NO | `'[]'::jsonb` | List of deterministic issue dicts (`code`, `severity`, `field`, `message`, `expected`, `actual`, `difference`) |
| `duplicate_status` | `VARCHAR(24)` | NO | `'none'` | `CHECK (duplicate_status IN ('none','potential_duplicate'))` |
| `duplicate_of_invoice_id` | `UUID` | YES | `NULL` | FK → `invoices.id` (`ON DELETE SET NULL`), primary matched invoice |
| `duplicate_details_json` | `JSONB` | NO | `'[]'::jsonb` | List of duplicate match records (`matched_invoice_id`, `matched_invoice_number`, `signal_type`, `severity`, `reason`) |
| `review_notes` | `TEXT` | YES | `NULL` | Optional reviewer notes / duplicate override reason |
| `rejection_reason` | `TEXT` | YES | `NULL` | Mandatory reason when `status = 'rejected'` |
| `reviewed_by` | `VARCHAR(64)` | YES | `NULL` | Actor label (`operator` or `demo_seed`) |
| `reviewed_at` | `TIMESTAMPTZ` | YES | `NULL` | Decision timestamp |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Upload/creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Last modification timestamp |

**Indexes & Unique Constraints:**
- `ix_invoices_demo_status_created` on `(is_demo, status, created_at DESC)` — powers Dashboard & History filters.
- `ix_invoices_demo_sha256` on `(is_demo, file_sha256)` — O(1) exact-file duplicate lookup.
- `ix_invoices_demo_vendor_invnum` on `(is_demo, vendor_id, invoice_number_normalized)` — vendor + invoice# duplicate lookup.
- `uq_invoices_workspace_vendor_invnum` (**Partial Unique Index**) on `(is_demo, vendor_id, invoice_number_normalized)` `WHERE vendor_id IS NOT NULL AND invoice_number_normalized IS NOT NULL AND status != 'rejected'` — enforces database-level uniqueness of normalized invoice numbers per vendor and workspace while retaining `rejected` audit history.
- `ix_invoices_demo_date` on `(is_demo, invoice_date DESC)` — date range filters & monthly spend charts.

---

### 3.3 `invoice_line_items`
Ordered billing lines belonging to an invoice.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `invoice_id` | `UUID` | NO | — | FK → `invoices.id` (`ON DELETE CASCADE`) |
| `line_order` | `INTEGER` | NO | — | 1-based display order (`CHECK (line_order >= 1)`) |
| `description` | `TEXT` | NO | — | Line item description |
| `quantity` | `NUMERIC(12,4)` | YES | `NULL` | Supports fractional hours/units |
| `unit_price` | `NUMERIC(14,4)` | YES | `NULL` | Supports sub-cent unit pricing |
| `tax_amount` | `NUMERIC(14,2)` | YES | `NULL` | Optional line-level tax |
| `line_total` | `NUMERIC(14,2)` | YES | `NULL` | Extended line amount (`NULL` if omitted on document; never invented) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Created timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Updated timestamp |

**Indexes:**
- `ix_line_items_invoice_order` on `(invoice_id, line_order)`

---

### 3.4 `invoice_documents`
Separated binary storage table (`1:1` schema capability for future phases). **MVP Policy:** Original uploaded files are processed strictly in memory and **not persisted** in `invoice_documents` in this MVP.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `invoice_id` | `UUID` | NO | — | Primary key & FK → `invoices.id` (`ON DELETE CASCADE`) |
| `mime_type` | `VARCHAR(100)` | NO | — | Verified MIME type |
| `file_size_bytes` | `INTEGER` | NO | — | Exact byte length (`CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880)`) |
| `content_bytes` | `BYTEA` | NO | — | Raw PDF/image payload (`<= 5 MB`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Created timestamp |

---

### 3.5 `audit_events`
Append-only operational ledger for every workflow action and field edit.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `invoice_id` | `UUID` | YES | `NULL` | FK → `invoices.id` (`ON DELETE CASCADE`) |
| `is_demo` | `BOOLEAN` | NO | `false` | Matches parent workspace mode |
| `event_type` | `VARCHAR(64)` | NO | — | e.g., `invoice.uploaded`, `invoice.extracted`, `invoice.updated`, `invoice.approved`, `invoice.rejected` |
| `actor_type` | `VARCHAR(32)` | NO | — | `CHECK (actor_type IN ('operator','system','demo_seed'))` |
| `actor_label` | `VARCHAR(128)` | NO | — | Human-readable actor (`"Operator"`, `"Gemini Extractor"`, `"Demo Seed"`) |
| `summary` | `TEXT` | NO | — | Concise audit summary |
| `metadata_json` | `JSONB` | NO | `'{}'::jsonb` | Structured payload (e.g., `changed_fields` before/after map, `rejection_reason`, `validation_status`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Immutable event timestamp |

**Indexes:**
- `ix_audit_events_demo_created` on `(is_demo, created_at DESC)`
- `ix_audit_events_invoice_created` on `(invoice_id, created_at DESC)`

---

## 4. Storage Budget & Neon Free-Tier Safety

Neon Free provides **1 GB** total storage:
- Relational metadata (`vendors`, `invoices`, `invoice_line_items`, `audit_events`) uses ~`5–15 KB` per invoice (~10,000 invoices < 150 MB).
- `invoice_documents` (`BYTEA`) is the dominant consumer:
  - Per-file cap: **`5 MB`** (`5,242,880` bytes).
  - Aggregate live document soft cap: **`500 MB`** (`524,288,000` bytes), checked via `SELECT COALESCE(SUM(file_size_bytes), 0) FROM invoice_documents` before persisting a new upload (`507 Insufficient Storage` / `STORAGE_QUOTA_REACHED` if exceeded, advising operator to delete old `failed`/`needs_review` drafts).
  - Demo invoices use `demo_asset_key` pointing to static bundled assets rather than storing redundant `BYTEA` blobs in PostgreSQL.

---

## 5. Migrations & Seeding Policy

1. **Alembic Migrations (`0001_initial_schema` → `0002_nullable_line_total`):** Creates all 5 tables (`vendors`, `invoices`, `invoice_line_items`, `invoice_documents`, `audit_events`), `CHECK` constraints, foreign keys, and indexes (including partial unique index `uq_invoices_workspace_vendor_invnum`), with `line_total` nullable so omitted line values are never invented. `alembic/env.py` imports `app.models` and reads `DIRECT_DATABASE_URL` when configured, falling back to `DATABASE_URL`.
2. **Idempotent Demo Seed (`python -m app.demo.seed`):**
   - Uses deterministic `uuid5` identifiers per synthetic record so repeated runs update/preserve rows cleanly without duplicates.
   - Seeds 6 fictional vendors (`.example` contact domains) and 8 synthetic invoices across Sept–Nov 2026 (`USD` primary + `EUR` sample), covering `approved`, `needs_review`, `rejected`, a deterministic math-mismatch invoice (`TOTAL_MISMATCH`), and a near-duplicate invoice pair (`INV-MES-2026-410` vs OCR-variant `INV-MES-2026-41O`), plus line items and `audit_events`.
3. **Zero Runtime DDL:** FastAPI never runs `Base.metadata.create_all()` in production; schema changes go strictly through Alembic.
