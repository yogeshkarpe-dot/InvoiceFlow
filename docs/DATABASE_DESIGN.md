# Database Design — InvoiceFlow AI

**Database Engine:** PostgreSQL 16 (Neon Serverless Free Tier, `1 GB` limit)  
**ORM / Migrations:** SQLAlchemy 2.0 + Alembic + `psycopg` (v3)  
**Primary Key Strategy:** `UUID` (application-generated `uuid.uuid4()` or DB `gen_random_uuid()`)

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : "holds"
    USERS ||--o{ PASSWORD_RESET_TOKENS : "requests"
    USERS ||--o{ VENDORS : "owns"
    USERS ||--o{ INVOICES : "owns"
    USERS ||--o{ AUDIT_EVENTS : "records"
    VENDORS ||--o{ INVOICES : "canonicalizes"
    INVOICES ||--o{ INVOICE_LINE_ITEMS : "contains"
    INVOICES ||--o| INVOICE_DOCUMENTS : "stores_binary"
    INVOICES ||--o{ AUDIT_EVENTS : "logs"
    INVOICES ||--o{ INVOICES : "duplicate_of"

    USERS {
        uuid id PK
        varchar email UK
        varchar full_name
        varchar password_hash
        boolean is_active
        integer token_version
        timestamptz password_updated_at
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        char token_hash UK
        uuid family_id
        timestamptz expires_at
        timestamptz revoked_at
        uuid replaced_by_id FK
        timestamptz created_at
    }

    PASSWORD_RESET_TOKENS {
        uuid id PK
        uuid user_id FK
        char token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }

    VENDORS {
        uuid id PK
        boolean is_demo
        uuid user_id FK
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
        uuid user_id FK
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
        uuid user_id FK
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
| `actor_type` | `'user'`, `'operator'` *(legacy alias)*, `'system'`, `'demo_seed'` |

---

## 3. Table Definitions

### 3.1 `users`
Independent registered user accounts. Each user owns one isolated private workspace (`user_id`), without multi-tenant team/org sharing or complex RBAC roles.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `email` | `VARCHAR(255)` | NO | — | Trimmed lowercase normalized email; `UNIQUE` (`uq_users_email`) |
| `full_name` | `VARCHAR(120)` | NO | — | User display name (`2..120` chars) |
| `password_hash` | `VARCHAR(255)` | NO | — | Argon2id PHF digest (`$argon2id$v=19$m=19456,t=2,p=1$...`) or `!LEGACY_LOCKED_UNUSABLE!` for inactive legacy migration archive |
| `is_active` | `BOOLEAN` | NO | `true` | Soft disable switch without cascade data destruction |
| `token_version` | `INTEGER` | NO | `1` | Monotonic counter incremented on password change/reset/revoke-all to invalidate existing access tokens immediately |
| `password_updated_at` | `TIMESTAMPTZ` | NO | `now()` | Timestamp of last password set/change/reset |
| `last_login_at` | `TIMESTAMPTZ` | YES | `NULL` | Timestamp of most recent successful login |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Account creation UTC timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Last profile/security modification UTC timestamp |

**Indexes & Constraints:**
- `UNIQUE (email)` (`uq_users_email`)

---

### 3.2 `refresh_tokens`
Stateful opaque refresh token store supporting strict single-use token rotation and token-family replay detection. Raw refresh tokens are **never** persisted.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `user_id` | `UUID` | NO | — | FK → `users.id` (`ON DELETE CASCADE`) |
| `token_hash` | `CHAR(64)` | NO | — | Hex SHA-256 of opaque refresh token (`UNIQUE`, `uq_refresh_tokens_hash`) |
| `family_id` | `UUID` | NO | — | Token family identifier linking rotated tokens in a login chain |
| `expires_at` | `TIMESTAMPTZ` | NO | — | Expiry timestamp (default `now() + 7 days`) |
| `revoked_at` | `TIMESTAMPTZ` | YES | `NULL` | Set atomically when rotated, logged out, or invalidated |
| `replaced_by_id` | `UUID` | YES | `NULL` | FK → `refresh_tokens.id` (`ON DELETE SET NULL`) pointing to successor token |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Issuance UTC timestamp |

**Indexes:**
- `ix_refresh_tokens_user_active` on `(user_id, revoked_at, expires_at)`
- `ix_refresh_tokens_family` on `(family_id)`

---

### 3.3 `password_reset_tokens`
Single-use short-lived reset token store. Raw tokens are **never** persisted.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `user_id` | `UUID` | NO | — | FK → `users.id` (`ON DELETE CASCADE`) |
| `token_hash` | `CHAR(64)` | NO | — | Hex SHA-256 of single-use URL token (`UNIQUE`, `uq_password_reset_tokens_hash`) |
| `expires_at` | `TIMESTAMPTZ` | NO | — | Short expiry (`now() + 30 minutes`) |
| `used_at` | `TIMESTAMPTZ` | YES | `NULL` | Non-null once consumed atomically in reset transaction |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Issuance UTC timestamp |

**Indexes:**
- `ix_password_reset_tokens_user_created` on `(user_id, created_at DESC)`

---

### 3.4 `vendors`
Canonicalizes vendor names strictly within each workspace (`(is_demo = true, user_id IS NULL)` vs. `(is_demo = false, user_id = <UUID>)`) to prevent duplicate vendor fragmentation or cross-user metadata leakage.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `is_demo` | `BOOLEAN` | NO | `false` | Isolates synthetic demo vendors from live user workspaces |
| `user_id` | `UUID` | YES | `NULL` | FK → `users.id` (`ON DELETE CASCADE`); enforced `NULL` iff `is_demo = true` (`ck_vendors_workspace_owner`) |
| `name` | `VARCHAR(255)` | NO | — | Display name (e.g., `"Northstar Cloud Hosting LLC"`) |
| `normalized_name` | `VARCHAR(255)` | NO | — | Lowercase trimmed punctuation-stripped canonical key |
| `tax_id` | `VARCHAR(100)` | YES | `NULL` | Extracted tax/EIN/VAT ID |
| `email` | `VARCHAR(255)` | YES | `NULL` | Vendor billing email |
| `address` | `TEXT` | YES | `NULL` | Vendor mailing address |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Record creation time |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Auto-updated on change |

**Indexes & Constraints:**
- `ck_vendors_workspace_owner`: `CHECK ((is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL))`
- `uq_vendors_id_is_demo`: `UNIQUE (id, is_demo)` & `uq_vendors_id_owner`: `UNIQUE (id, is_demo, user_id)` — composite identity keys enforcing database-level cross-workspace FK isolation.
- `uq_vendors_demo_normalized_name` (**Partial Unique Index**) on `(normalized_name)` `WHERE is_demo = true`
- `uq_vendors_user_normalized_name` (**Partial Unique Index**) on `(user_id, normalized_name)` `WHERE is_demo = false`
- `ix_vendors_workspace_name` on `(is_demo, user_id, name)`

---

### 3.5 `invoices`
Core invoice header, ownership boundary, extraction provenance, validation snapshot, duplicate flag, and review decision.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `is_demo` | `BOOLEAN` | NO | `false` | `true` = synthetic public demo row; `false` = authenticated user workspace row |
| `user_id` | `UUID` | YES | `NULL` | FK → `users.id` (`ON DELETE CASCADE`); enforced `CHECK ((is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL))` (`ck_invoices_workspace_owner`) |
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
| `reviewed_by` | `VARCHAR(128)` | YES | `NULL` | Actor identifier (e.g., user email/name or `"demo_seed"`) |
| `reviewed_at` | `TIMESTAMPTZ` | YES | `NULL` | Decision timestamp |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Upload/creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | NO | `now()` | Last modification timestamp |

**Indexes, Unique & Cross-Workspace Composite Foreign Key Constraints:**
- `ck_invoices_workspace_owner`: `CHECK ((is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL))`
- `uq_invoices_id_is_demo` (`UNIQUE (id, is_demo)`), `uq_invoices_id_owner` (`UNIQUE (id, is_demo, user_id)`) — composite target keys preventing cross-workspace self/child references.
- `fk_invoices_vendor_same_demo`: `FOREIGN KEY (vendor_id, is_demo) REFERENCES vendors(id, is_demo) ON DELETE SET NULL (vendor_id)`
- `fk_invoices_vendor_same_owner`: `FOREIGN KEY (vendor_id, is_demo, user_id) REFERENCES vendors(id, is_demo, user_id) ON DELETE SET NULL (vendor_id)`
- `fk_invoices_dup_same_demo`: `FOREIGN KEY (duplicate_of_invoice_id, is_demo) REFERENCES invoices(id, is_demo) ON DELETE SET NULL (duplicate_of_invoice_id)`
- `fk_invoices_dup_same_owner`: `FOREIGN KEY (duplicate_of_invoice_id, is_demo, user_id) REFERENCES invoices(id, is_demo, user_id) ON DELETE SET NULL (duplicate_of_invoice_id)`
- `ix_invoices_workspace_status_created` on `(is_demo, user_id, status, created_at DESC)` — powers Dashboard & History filters.
- `ix_invoices_workspace_sha256` on `(is_demo, user_id, file_sha256)` — O(1) exact-file duplicate lookup scoped per workspace.
- `ix_invoices_workspace_vendor_invnum` on `(is_demo, user_id, vendor_id, invoice_number_normalized)` — vendor + invoice# duplicate lookup scoped per workspace.
- `uq_invoices_demo_vendor_invnum` (**Partial Unique Index**) on `(vendor_id, invoice_number_normalized)` `WHERE is_demo = true AND vendor_id IS NOT NULL AND invoice_number_normalized IS NOT NULL AND status != 'rejected'`
- `uq_invoices_user_vendor_invnum` (**Partial Unique Index**) on `(user_id, vendor_id, invoice_number_normalized)` `WHERE is_demo = false AND vendor_id IS NOT NULL AND invoice_number_normalized IS NOT NULL AND status != 'rejected'` — enforces database-level uniqueness of normalized invoice numbers per vendor within each user's workspace while retaining `rejected` audit history.
- `ix_invoices_workspace_date` on `(is_demo, user_id, invoice_date DESC)` — date range filters & monthly spend charts.

---

### 3.6 `invoice_line_items`
Ordered billing lines belonging to an invoice (workspace isolation enforced via parent `invoices.user_id` & `invoices.is_demo`).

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

### 3.7 `invoice_documents`
Separated binary storage table (`1:1` schema capability for future phases, accessed strictly via verified parent `invoices` workspace ownership). **MVP Policy:** Original uploaded files are processed strictly in memory and **not persisted** in `invoice_documents` in this MVP.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `invoice_id` | `UUID` | NO | — | Primary key & FK → `invoices.id` (`ON DELETE CASCADE`) |
| `mime_type` | `VARCHAR(100)` | NO | — | Verified MIME type |
| `file_size_bytes` | `INTEGER` | NO | — | Exact byte length (`CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880)`) |
| `content_bytes` | `BYTEA` | NO | — | Raw PDF/image payload (`<= 5 MB`) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Created timestamp |

---

### 3.8 `audit_events`
Append-only operational and security ledger for every invoice workflow action, field edit, and account security change.

| Column | Type | Nullable | Default | Constraints / Notes |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | Primary key |
| `invoice_id` | `UUID` | YES | `NULL` | FK → `invoices.id` (`ON DELETE CASCADE`); `NULL` for workspace/account-level security events (`auth.*`) |
| `is_demo` | `BOOLEAN` | NO | `false` | Matches parent workspace mode |
| `user_id` | `UUID` | YES | `NULL` | FK → `users.id` (`ON DELETE CASCADE`); enforced `CHECK ((is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL))` (`ck_audit_events_workspace_owner`) |
| `event_type` | `VARCHAR(64)` | NO | — | e.g., `invoice.uploaded`, `invoice.extracted`, `invoice.updated`, `invoice.approved`, `invoice.rejected`, `auth.registered`, `auth.profile_updated`, `auth.password_changed`, `auth.password_reset` |
| `actor_type` | `VARCHAR(32)` | NO | — | `CHECK (actor_type IN ('user','operator','system','demo_seed'))` |
| `actor_label` | `VARCHAR(128)` | NO | — | Human-readable actor (e.g., `"Alex Rivera (alex@example.com)"`, `"Gemini Extractor"`, `"Demo Seed"`) |
| `summary` | `TEXT` | NO | — | Concise audit summary |
| `metadata_json` | `JSONB` | NO | `'{}'::jsonb` | Structured payload (e.g., `changed_fields` before/after map, `rejection_reason`, `validation_status`; never secrets/passwords) |
| `created_at` | `TIMESTAMPTZ` | NO | `now()` | Immutable event timestamp |

**Indexes & Constraints:**
- `ck_audit_events_workspace_owner`: `CHECK ((is_demo = true AND user_id IS NULL) OR (is_demo = false AND user_id IS NOT NULL))`
- `fk_audit_events_invoice_same_demo`: `FOREIGN KEY (invoice_id, is_demo) REFERENCES invoices(id, is_demo) ON DELETE CASCADE`
- `fk_audit_events_invoice_same_owner`: `FOREIGN KEY (invoice_id, is_demo, user_id) REFERENCES invoices(id, is_demo, user_id) ON DELETE CASCADE`
- `ix_audit_events_workspace_created` on `(is_demo, user_id, created_at DESC)`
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

1. **Alembic Migrations (`0001_initial_schema` → `0002_nullable_line_total` → `0003_user_auth_workspaces`):**
   - `0001_initial_schema` → `0002_nullable_line_total`: Creates core invoice tables with nullable `line_total`.
   - `0003_user_auth_workspaces`:
     1. Creates `users`, `refresh_tokens`, and `password_reset_tokens` tables and indexes.
     2. Adds nullable `user_id` (`UUID` FK → `users.id ON DELETE CASCADE`) to `vendors`, `invoices`, and `audit_events`, expands `invoices.reviewed_by` to `VARCHAR(128)`, and makes `audit_events.invoice_id` nullable for account security events.
     3. Runs a conditional SQL `DO $$ ... END $$;` block (compatible with both populated pre-auth databases and `alembic upgrade head --sql` offline mode) that preserves any orphaned pre-existing live rows (`is_demo = false AND user_id IS NULL`) on an inactive archived owner row (`email = 'legacy-owner@migration.invalid'`, `is_active = false`, `password_hash = '!LEGACY_LOCKED_UNUSABLE!'`) rather than deleting historical data or enabling a backdoor account.
     4. Adds workspace-ownership `CHECK` constraints (`ck_vendors_workspace_owner`, `ck_invoices_workspace_owner`, `ck_audit_events_workspace_owner`), expands `ck_audit_events_actor_type` to permit `'user'`, and attaches composite cross-workspace FKs (`fk_invoices_vendor_same_*`, `fk_invoices_dup_same_*`, `fk_audit_events_invoice_same_*`).
     5. Replaces single-tenant constraints/indexes with workspace-scoped partial unique indexes (`uq_vendors_demo_normalized_name`, `uq_vendors_user_normalized_name`, `uq_invoices_demo_vendor_invnum`, `uq_invoices_user_vendor_invnum`) and `(is_demo, user_id, ...)` composite indexes.
   - **Legacy Owner Recovery Procedure (Admin Only):** If an upgraded database contains historical pre-auth rows owned by `legacy-owner@migration.invalid`, that archive account intentionally cannot log in (`is_active = false` + sentinel hash). To transfer those records to an active registered account via SQL (`psql`):
     ```sql
     BEGIN;
     -- Suppose target user already registered via /api/v1/auth/register (replace <TARGET_USER_UUID>)
     UPDATE vendors SET user_id = '<TARGET_USER_UUID>' WHERE user_id = (SELECT id FROM users WHERE email = 'legacy-owner@migration.invalid');
     UPDATE invoices SET user_id = '<TARGET_USER_UUID>' WHERE user_id = (SELECT id FROM users WHERE email = 'legacy-owner@migration.invalid');
     UPDATE audit_events SET user_id = '<TARGET_USER_UUID>' WHERE user_id = (SELECT id FROM users WHERE email = 'legacy-owner@migration.invalid');
     DELETE FROM users WHERE email = 'legacy-owner@migration.invalid';
     COMMIT;
     ```
   - `alembic/env.py` imports `app.models` and reads `DIRECT_DATABASE_URL` when configured, falling back to `DATABASE_URL` (while preserving programmatic `sqlalchemy.url` overrides).
2. **Idempotent Demo Seed (`python -m app.demo.seed`):**
   - Uses deterministic `uuid5` identifiers per synthetic record so repeated runs update/preserve rows cleanly without duplicates.
   - Seeds 6 fictional vendors (`.example` contact domains) and 8 synthetic invoices across Sept–Nov 2026 (`USD` primary + `EUR` sample), covering `approved`, `needs_review`, `rejected`, a deterministic math-mismatch invoice (`TOTAL_MISMATCH`), and a near-duplicate invoice pair (`INV-MES-2026-410` vs OCR-variant `INV-MES-2026-41O`), plus line items and `audit_events`.
3. **Zero Runtime DDL:** FastAPI never runs `Base.metadata.create_all()` in production; schema changes go strictly through Alembic.
