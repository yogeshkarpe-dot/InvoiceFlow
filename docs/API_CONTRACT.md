# API Contract — InvoiceFlow AI

**Base Path:** `/api/v1`  
**Content Type:** `application/json` (except file upload `multipart/form-data`, document preview binary stream, and CSV export `text/csv`)  
**Monetary Serialization:** 2-decimal strings (e.g., `"1250.00"`); quantities/unit prices up to 4 decimals as strings (e.g., `"2.5000"`, `"49.9500"`). Dates use ISO 8601 `YYYY-MM-DD`; timestamps use UTC ISO 8601 (`Z`).

---

## 1. Authentication & Mode Scoping

- **Public Demo Mode (Default when unauthenticated):**
  - Requests without an `Authorization` header resolve to `mode = "demo"`, scoping read endpoints (`GET /dashboard/summary`, `GET /invoices`, `GET /invoices/{id}`, `GET /invoices/export.csv`, `GET /audit-events`) exclusively to pre-seeded synthetic `is_demo = true` records. Interactive edits happen solely in the visitor's own browser `sessionStorage` so one visitor's data or changes are never exposed to another visitor.
  - Interactive demo endpoints (`/api/v1/demo/*`) allow visitors to test sample extraction and deterministic validation safely without calling Gemini or writing to Neon.
- **Operator Mode (Authenticated):**
  - `POST /api/v1/auth/login` verifies `OPERATOR_PASSCODE` and returns an `HMAC-SHA256` signed bearer token (`Authorization: Bearer <token>`, 8-hour TTL).
  - Authenticated requests resolve to `mode = "operator"`, scoping reads and writes to persistent live records (`is_demo = false`).
  - Mutating invoice endpoints (`/upload`, `PATCH`, `/validate`, `/retry-extraction`, `/approve`, `/reject`, `DELETE`) require Operator authentication (`401 Unauthorized` if missing/expired/invalid).

---

## 2. Standard Error Envelope

All `4xx` / `5xx` JSON errors follow one consistent envelope:

```json
{
  "error": {
    "code": "VALIDATION_GATE_FAILED",
    "message": "Cannot approve invoice while deterministic validation has errors.",
    "details": {
      "validation_status": "failed",
      "issue_count": 1
    }
  }
}
```

Standard error codes: `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `RATE_LIMITED`, `EXTRACTION_FAILED`, `VALIDATION_ERROR`, `VALIDATION_GATE_FAILED`, `DUPLICATE_OVERRIDE_REQUIRED`, `STORAGE_QUOTA_REACHED`, `INTERNAL_ERROR`.

---

## 3. Endpoint Reference

### 3.1 Health & Authentication

#### `GET /api/v1/health`
- **Auth:** Public
- **Purpose:** Render wake-up ping & DB status check.
- **200 Response:**
```json
{
  "status": "ok",
  "database": "ok",
  "demo_seeded": true,
  "gemini_configured": true,
  "timestamp": "2026-12-05T12:00:00Z"
}
```

#### `GET /api/v1/auth/session`
- **Auth:** Optional Bearer Token
- **200 Response:**
```json
{
  "authenticated": false,
  "mode": "demo",
  "expires_at": null
}
```

#### `POST /api/v1/auth/login`
- **Auth:** Public (Rate-limited: `5` attempts / minute / IP)
- **Request:** `{ "passcode": "string" }`
- **200 Response:**
```json
{
  "access_token": "<signed-token>",
  "token_type": "bearer",
  "mode": "operator",
  "expires_at": "2026-12-05T20:00:00Z"
}
```
- **Errors:** `401 UNAUTHORIZED`, `429 RATE_LIMITED`.

#### `POST /api/v1/auth/logout`
- **Auth:** Optional
- **200 Response:** `{ "ok": true }` (client discards `sessionStorage` token).

---

### 3.2 Dashboard

#### `GET /api/v1/dashboard/summary`
- **Auth:** Optional (scoped by mode)
- **Query Params:** `currency` (optional 3-letter ISO code; defaults to `"USD"` or top currency present if `"USD"` has 0 invoices)
- **200 Response:**
```json
{
  "mode": "demo",
  "active_currency": "USD",
  "available_currencies": ["USD", "EUR"],
  "kpis": {
    "total_invoices": 7,
    "needs_review_count": 3,
    "needs_review_amount": "5420.50",
    "approved_count": 3,
    "approved_spend_amount": "12840.00",
    "rejected_count": 1,
    "failed_count": 0,
    "flagged_issues_count": 2,
    "avg_ai_confidence": "0.942"
  },
  "monthly_spend": [
    { "month": "2026-09", "approved_amount": "4100.00", "invoice_count": 1 },
    { "month": "2026-10", "approved_amount": "5240.00", "invoice_count": 1 },
    { "month": "2026-11", "approved_amount": "3500.00", "invoice_count": 1 }
  ],
  "status_breakdown": [
    { "status": "approved", "count": 3 },
    { "status": "needs_review", "count": 3 },
    { "status": "rejected", "count": 1 }
  ],
  "top_vendors": [
    { "vendor_name": "Northstar Cloud Hosting", "approved_amount": "5240.00", "invoice_count": 1 }
  ],
  "attention_invoices": [
    {
      "id": "uuid",
      "invoice_number": "INV-2026-884",
      "vendor_name": "Apex Freight Logistics",
      "total_amount": "1850.00",
      "currency": "USD",
      "status": "needs_review",
      "validation_status": "failed",
      "duplicate_status": "none",
      "invoice_date": "2026-11-28"
    }
  ]
}
```

---

### 3.3 Public Demo Sandbox Endpoints

#### `GET /api/v1/demo/samples`
- **Auth:** Public
- **200 Response:** Lists the 4 documented synthetic sample invoices (`sample_key`, `title`, `filename`, `mime_type`, `description`, `scenario_tag`, `asset_url`).

#### `POST /api/v1/demo/extract-sample`
- **Auth:** Public (Rate-limited: `20` req / min / IP; uses `DemoExtractionProvider` — **never calls Gemini API or mutates DB**)
- **Request:** `{ "sample_key": "northstar-clean" | "cascade-supply-eur" | "metro-multipage" | "apex-missing-tax" }`
- **200 Response:** Returns an `ExtractionResponse` (`is_demo: true`, `metadata.provider: "demo"`, `metadata.model: "demo-fixture-v1"`, `metadata.persisted_original_file: false`, and documented synthetic `extracted_data`). Includes `demo_asset_key` so the frontend `DocumentViewer` loads the synthetic PDF directly via `GET /api/v1/demo/assets/{asset_key}`.

#### `POST /api/v1/demo/validate-sandbox`
- **Auth:** Public (Rate-limited: `60` req / min / IP; pure stateless CPU check, zero DB writes)
- **Request:** Same editable payload shape as `PATCH /api/v1/invoices/{invoice_id}` (header fields + `line_items`).
- **200 Response:**
```json
{
  "validation_status": "passed",
  "validation_issues": [],
  "computed": {
    "line_items_sum": "1200.00",
    "expected_total": "1320.00"
  }
}
```

#### `GET /api/v1/demo/assets/{asset_key}`
- **Auth:** Public
- **200 Response:** Binary synthetic PDF/PNG stream with `Content-Type` and `X-Content-Type-Options: nosniff`.

---

### 3.4 Invoice CRUD, Upload, Validation & Workflows

> **Routing Note:** `GET /api/v1/invoices/export.csv` MUST be declared before `GET /api/v1/invoices/{invoice_id}` in FastAPI.

#### `POST /api/v1/invoices/upload`
- **Auth:** Operator Required (`401` if unauthenticated; or local dev only when `APP_ENV=development` and `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=true`)
- **Rate Limit:** `10` uploads / min
- **Request:** `multipart/form-data` with field `file` (PDF, PNG, JPEG; max `5 MB`; max `5` PDF pages).
- **Behavior:**
  1. Streams and validates file size (`1..5,242,880` bytes), magic bytes + container headers, and PDF page count (`<= 5` via `pypdf`).
  2. Computes `file_sha256` without logging file bytes.
  3. Invokes `GeminiExtractionProvider` (`google-genai`) structured JSON extraction and validates output into `ExtractedInvoiceData` (`Decimal` / `date`, `null` for omitted fields, prompt-injection defense).
  4. Persists `Vendor`, `Invoice`, `InvoiceLineItem` rows, and `AuditEvent` atomically using parameterized ORM operations (**original uploaded file bytes are NOT persisted in MVP**).
- **201 Response:** `ExtractionResponse` (`invoice_id`, `is_demo: false`, `status: "needs_review"`, `source_type: "upload"`, `metadata` with `persisted_original_file: false`, and `extracted_data`).
- **Errors:** `401 UNAUTHORIZED`, `409 CONFLICT`, `413 PAYLOAD_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `422 PDF_PAGE_LIMIT_EXCEEDED | PDF_ENCRYPTED | EXTRACTION_INVALID_RESPONSE | EXTRACTION_FAILED`, `429 RATE_LIMITED`, `503 AI_NOT_CONFIGURED`, `504 EXTRACTION_TIMEOUT`.

#### `GET /api/v1/invoices`
- **Auth:** Optional (scoped by mode)
- **Query Params:**
  - `q` (search string matching vendor name, invoice number, PO number, or line item description)
  - `status` (optional enum)
  - `validation_status` (optional enum)
  - `duplicate_status` (optional enum)
  - `currency` (optional 3-letter ISO)
  - `date_from`, `date_to` (`YYYY-MM-DD` against `invoice_date`)
  - `min_amount`, `max_amount` (decimal filter against `total_amount`)
  - `sort_by`: `created_at` (default) | `invoice_date` | `total_amount` | `vendor_name`
  - `sort_dir`: `desc` (default) | `asc`
  - `page`: `>= 1` (default `1`)
  - `page_size`: `1..100` (default `20`)
- **200 Response:**
```json
{
  "items": [
    {
      "id": "uuid",
      "status": "needs_review",
      "source_type": "upload",
      "vendor_name": "Northstar Cloud Hosting",
      "invoice_number": "INV-2026-1042",
      "invoice_date": "2026-11-15",
      "due_date": "2026-12-15",
      "currency": "USD",
      "total_amount": "1320.00",
      "ai_confidence": "0.960",
      "validation_status": "passed",
      "duplicate_status": "none",
      "created_at": "2026-11-16T09:12:00Z"
    }
  ],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total_items": 1,
    "total_pages": 1
  }
}
```

#### `GET /api/v1/invoices/export.csv`
- **Auth:** Optional (scoped by mode)
- **Query Params:** All filter params from `GET /api/v1/invoices` + `export_mode=summary|line_items` (default `summary`).
- **200 Response:** `text/csv; charset=utf-8` with `Content-Disposition: attachment; filename="invoiceflow-export-YYYYMMDD.csv"`, streamed with CWE-1236 formula neutralization.
- **Summary Columns:** `invoice_id,status,vendor_name,vendor_tax_id,invoice_number,invoice_date,due_date,currency,po_number,subtotal_amount,tax_amount,discount_amount,total_amount,validation_status,duplicate_status,ai_confidence,reviewed_by,reviewed_at,rejection_reason`
- **Line Items Columns:** All summary key columns (`invoice_id,status,vendor_name,invoice_number,invoice_date,currency,invoice_total`) + `line_order,description,quantity,unit_price,line_tax_amount,line_total`.

#### `GET /api/v1/invoices/{invoice_id}`
- **Auth:** Optional (scoped by mode; returns `404` if accessing live invoice while in demo mode or vice versa)
- **200 Response (`InvoiceDetail`):**
```json
{
  "id": "uuid",
  "is_demo": false,
  "status": "needs_review",
  "status_label": "Pending Review",
  "source_type": "upload",
  "original_filename": "northstar_nov_2026.pdf",
  "mime_type": "application/pdf",
  "file_size_bytes": 148203,
  "file_sha256": "a3f9...",
  "demo_asset_key": null,
  "vendor": {
    "id": "uuid",
    "name": "Northstar Cloud Hosting",
    "tax_id": "94-3829104",
    "email": "billing@northstar.example",
    "address": "400 Market St, Seattle, WA"
  },
  "invoice_number": "INV-2026-1042",
  "invoice_date": "2026-11-15",
  "due_date": "2026-12-15",
  "currency": "USD",
  "po_number": "PO-449",
  "payment_terms": "Net 30",
  "subtotal_amount": "1200.00",
  "tax_amount": "120.00",
  "discount_amount": "0.00",
  "total_amount": "1320.00",
  "ai_confidence": "0.960",
  "ai_model": "gemini-2.5-flash",
  "ai_prompt_version": "v1",
  "raw_extraction_json": {},
  "extraction_error": null,
  "validation_status": "passed",
  "validation_issues": [],
  "duplicate_status": "none",
  "duplicate_of_invoice_id": null,
  "duplicate_details": [],
  "review_notes": null,
  "rejection_reason": null,
  "reviewed_by": null,
  "reviewed_at": null,
  "line_items": [
    {
      "id": "uuid",
      "line_order": 1,
      "description": "Managed Kubernetes Cluster - Nov 2026",
      "quantity": "1.0000",
      "unit_price": "1200.0000",
      "tax_amount": "120.00",
      "line_total": "1200.00"
    }
  ],
  "audit_events": [],
  "created_at": "2026-11-16T09:12:00Z",
  "updated_at": "2026-11-16T09:12:00Z"
}
```

`ValidationIssue` item shape inside `validation_issues`:
```json
{
  "code": "LINE_MATH_MISMATCH",
  "severity": "error",
  "field": "line_items[0].line_total",
  "message": "Line item 1 quantity * unit_price differs from line_total by more than 0.02.",
  "expected": "1200.00",
  "actual": "1150.00",
  "difference": "50.00"
}
```

`DuplicateMatch` item shape inside `duplicate_details`:
```json
{
  "matched_invoice_id": "uuid",
  "matched_invoice_number": "INV-2026-1042",
  "matched_vendor_name": "Northstar Cloud Hosting",
  "signal_type": "vendor_invoice_number_duplicate",
  "severity": "high",
  "reason": "Same normalized vendor and invoice number."
}
```

#### `GET /api/v1/invoices/{invoice_id}/document`
- **Auth:** Optional (scoped by mode; live uploads require Operator Bearer token; demo invoices stream static asset)
- **200 Response:** Raw binary PDF or image with `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store` (live) or `public, max-age=3600` (demo).

#### `PATCH /api/v1/invoices/{invoice_id}`
- **Auth:** Operator Required (`401`)
- **Precondition:** `status` MUST NOT be `approved` or `rejected` (`409 CONFLICT` otherwise).
- **Request:** Editable invoice fields + full ordered replacement array `line_items` (optional; if omitted, existing line items are preserved).
```json
{
  "vendor_name": "Northstar Cloud Hosting",
  "vendor_tax_id": "94-3829104",
  "vendor_email": "billing@northstar.example",
  "vendor_address": "400 Market St, Seattle, WA",
  "invoice_number": "INV-2026-1042",
  "invoice_date": "2026-11-15",
  "due_date": "2026-12-15",
  "currency": "USD",
  "po_number": "PO-449",
  "payment_terms": "Net 30",
  "subtotal_amount": "1200.00",
  "tax_amount": "120.00",
  "discount_amount": "0.00",
  "total_amount": "1320.00",
  "review_notes": "Corrected unit price typo from scan.",
  "line_items": [
    {
      "line_order": 1,
      "description": "Managed Kubernetes Cluster - Nov 2026",
      "quantity": "1.0000",
      "unit_price": "1200.0000",
      "tax_amount": "120.00",
      "line_total": "1200.00"
    }
  ]
}
```
- **Behavior:** Computes field-level before/after diff, updates vendor/invoice/line items, re-runs deterministic validation & duplicate detection, moves `failed` → `needs_review` if manually corrected, writes `invoice.updated` + `invoice.validated` audit events.
- **200 Response:** Updated `InvoiceDetail`.

#### `POST /api/v1/invoices/{invoice_id}/validate`
- **Auth:** Operator Required
- **Behavior:** Re-runs deterministic validation & duplicate check on current stored state and logs `invoice.validated`.
- **200 Response:** Updated `InvoiceDetail`.

#### `POST /api/v1/invoices/{invoice_id}/retry-extraction`
- **Auth:** Operator Required
- **Precondition:** `status == 'failed'` (`409 CONFLICT` otherwise).
- **Behavior:** Re-runs Gemini extraction against stored `invoice_documents` bytes, updates fields, runs validation + duplicate check.
- **200 Response:** Updated `InvoiceDetail`.

#### `POST /api/v1/invoices/{invoice_id}/approve`
- **Auth:** Operator Required
- **Precondition & Behavior:**
  - If `status == 'approved'`: handled **idempotently** (`200 OK`), returning the frozen approved invoice unchanged without duplicating `invoice.approved` audit events or altering `reviewed_at`/`reviewed_by`.
  - Otherwise `status` MUST be `'needs_review'` (`409 CONFLICT` if `rejected`, `failed`, `uploaded`, or `extracting`).
  - Always **revalidates current/edited fields deterministically** inside the row-locked transaction before approval (`validation_status != 'failed'`, else `409 VALIDATION_GATE_FAILED`).
  - If `duplicate_status == 'potential_duplicate'`, request MUST provide `confirm_duplicate_override: true` and non-empty `duplicate_override_reason` (`>= 5` chars), otherwise `409 DUPLICATE_OVERRIDE_REQUIRED`.
- **Request:**
```json
{
  "notes": "Verified against signed MSA.",
  "confirm_duplicate_override": false,
  "duplicate_override_reason": null
}
```
- **200 Response:** Updated `InvoiceDetail` (`status = "approved"`).

#### `POST /api/v1/invoices/{invoice_id}/reject`
- **Auth:** Operator Required
- **Precondition:** `status IN ('needs_review', 'failed')` (`409 CONFLICT` otherwise).
- **Request:** `{ "rejection_reason": "Duplicate submission of already-paid October bill." }` (`min_length=5`)
- **200 Response:** Updated `InvoiceDetail` (`status = "rejected"`).

#### `DELETE /api/v1/invoices/{invoice_id}`
- **Auth:** Operator Required
- **Precondition:** `status IN ('uploaded', 'extracting', 'needs_review', 'failed')`. Deleting `approved` or `rejected` invoices returns `409 CONFLICT` to preserve financial audit records.
- **204 Response:** Empty body. Cascades `invoice_line_items` and `invoice_documents`, and records a standalone `invoice.deleted` audit event (`invoice_id = NULL`, `metadata_json = {"deleted_invoice_id": "...", "invoice_number": "..."}`) so deletion remains audited.

---

### 3.5 Audit Events

#### `AuditEvent` Item Schema
```json
{
  "id": "uuid",
  "invoice_id": "uuid-or-null",
  "event_type": "invoice.updated",
  "actor_type": "operator",
  "actor_label": "Operator",
  "summary": "Updated line item 1 quantity and re-ran validation (passed).",
  "metadata_json": {
    "changed_fields": {
      "subtotal_amount": { "before": "1150.00", "after": "1200.00" }
    }
  },
  "created_at": "2026-11-16T09:15:00Z"
}
```

#### `GET /api/v1/invoices/{invoice_id}/audit-events`
- **Auth:** Optional (scoped by mode)
- **200 Response:** `{ "items": [ AuditEvent ] }` ordered `created_at DESC`.

#### `GET /api/v1/audit-events`
- **Auth:** Optional (scoped by mode)
- **Query Params:** `event_type`, `invoice_id`, `page` (default `1`), `page_size` (default `30`, max `100`).
- **200 Response:** Paginated `{ "items": [ AuditEvent ], "pagination": { ... } }`.
