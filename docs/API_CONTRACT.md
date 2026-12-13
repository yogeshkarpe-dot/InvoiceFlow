# API Contract — InvoiceFlow AI

**Base Path:** `/api/v1`  

Step 10.6B local candidate adds optional `flagged=true` to private/demo invoice lists and private CSV export. It selects each invoice once when `validation_status=failed OR duplicate_status=potential_duplicate`, intersected with the existing owner/demo, date, currency and other filters. The default is false. Dashboard count destinations carry the same date scope; count cards span currencies while approved monetary totals link to their active currency. Duplicate warnings remain separate from blocking amount errors. No schema change or migration is required.

The health response also adds `password_recovery_available`: true for the existing development recovery path or configured production mail delivery, false for production without it. Clients must hide recovery submission when false, absent or unverified. This is availability policy, not a promise that mail delivery succeeds. Deploy the backend candidate before the frontend candidate; old frontends ignore the additional fields. New frontends fail closed for missing capabilities. A new frontend's attention filter requires the new backend (old backends ignore unknown query parameters).

`ai_confidence` and `avg_ai_confidence` remain compatibility fields containing provider estimates or preset fixture values, not independently measured accuracy. Primary customer screens omit those scores; the export/optional diagnostic disclosures state their limitations. Presentation labels do not rename internal event, status, validation or CSV identifiers. Tax discrepancy text describes the existing sum-of-line-taxes check; no tax-rate rule or financial calculation was added.

Step 10.5A candidate adds `live_extraction_enabled` to the health response. This boolean reports backend policy independently of provider readiness. Clients must keep live intake unavailable when it is false, absent, malformed or unavailable. `gemini_configured` retains its readiness meaning. No provider credentials are returned.
**Content Type:** `application/json` (except file upload `multipart/form-data`, document preview binary stream, and CSV export `text/csv`)  
**Monetary Serialization:** 2-decimal strings (e.g., `"1250.00"`); quantities/unit prices up to 4 decimals as strings (e.g., `"2.5000"`, `"49.9500"`). Dates use ISO 8601 `YYYY-MM-DD`; timestamps use UTC ISO 8601 (`Z`).

---

## 1. Authentication & Workspace Isolation

### Step 10.1 deployment preparation

Production `POST /auth/forgot-password` with no configured SMTP host returns uniform `503 PASSWORD_RECOVERY_UNAVAILABLE` before account lookup/token creation. The message states that portfolio recovery email is unavailable and directs users to the public demo. Configured SMTP delivery outages retain anti-enumeration behavior; delivery is not guaranteed. Render Free blocks standard SMTP ports. No reset tokens enter API responses or production logs.

The Pages proxy forwards only implemented route/method pairs; unknown paths return `404 PROXY_ROUTE_NOT_FOUND`, unsupported methods `405 METHOD_NOT_ALLOWED`. No generic OPTIONS/HEAD support is exposed for this same-origin browser API. Query/body streams and status/download/multiple-cookie headers are preserved. Proxy errors and all upstream responses are uncached; hop-by-hop and spoofed forwarding headers are stripped. HTTPS configuration is required; direct DB migration URLs, if supplied, now require TLS in production settings validation. No endpoint/schema/migration change beyond the documented recovery error.

### Step 9 transport/resource boundaries

Production requests to `/api/*` except `/api/v1/health` must arrive through the same-origin Pages proxy, authenticated server-to-server with `X-Invoiceflow-Proxy-Secret`; direct requests receive `403 PROXY_AUTH_REQUIRED`. This is an internal hosting credential, never a browser credential or replacement for user Bearer authorization. Development/test permit direct requests; forwarded IP is trusted only with the configured secret. Explicit HTTPS origins and Secure cookies are required in production. Refresh/cookie logout require trusted Origin or Referer plus double-submit CSRF; absence of both origin headers is rejected.

All errors retain `{error:{code,message,details}}`. Additional bounded-resource errors: `429 SERVER_BUSY` (three concurrent uploads/two password operations), `429 EXTRACTION_BUSY` (provider slot), `429 EXTRACTION_BUDGET_EXHAUSTED` (aggregate attempt budget), `503 LIVE_EXTRACTION_DISABLED`, `408 REQUEST_TIMEOUT` (body transfer), `413 PAYLOAD_TOO_LARGE` (pre-parser byte cap). Upload whole-body cap is configured file cap +64KiB, other body cap1MiB; file cap <=5MiB, PDF <=5 pages, image <=25M pixels/10000 per dimension, extracted/corrected lines <=200. Default provider budget is one concurrent request, ten attempts/minute, 100/rolling24h, including retries; in-memory and per instance. Existing per-user rate limits remain.

Amounts exceeding database NUMERIC precision/exponent bounds are schema errors; JSON amounts remain Decimal strings. CSV `summary` and expanded `line_items` modes each enforce <=5000 output rows **before loading** (`422 EXPORT_LIMIT_EXCEEDED`). Protected extra update fields are ignored by existing schemas/services; ownership, internal status and raw extraction are never mass assigned. Production DB errors return generic503 without configuration/path hints; local developer diagnostic hints remain. Password recovery retains a generic200 even on SMTP/network delivery failures, logging only sanitized failure type.

Responses add no-store for non-asset API data, nosniff/no-referrer and generated `X-Request-ID` where the transport guard handles the response. Pages rejects invalid upstream configuration/network failures with safe502 envelopes. Original private document retrieval remains owner501/cross-user404: **no durable original storage was introduced**. Health200 remains liveness with explicit database/demo/configuration fields, not proof of provider availability. See [release report](RELEASE-READINESS-REPORT.md).

- **Public Demo Mode (`/api/v1/demo/*`):**
  - Anonymous visitors require zero signup and interact exclusively via dedicated `/api/v1/demo/*` endpoints scoped strictly to seeded synthetic rows (`is_demo = true AND user_id IS NULL`). Interactive sample extractions, edits, approvals, and rejections live strictly in each visitor's browser `sessionStorage` so visitors can never view or mutate another visitor's data or shared database state.
- **Authenticated User Workspaces (`/api/v1/auth/*`, `/api/v1/dashboard/summary`, `/api/v1/invoices/*`, `/api/v1/audit-events`):**
  - Users register (`POST /auth/register`) or sign in (`POST /auth/login`) with email + password to receive a short-lived **PyJWT (`HS256`)** Bearer **access token** (`15 min` default TTL, held strictly in frontend memory—never `localStorage`/`sessionStorage`) and an `HttpOnly; SameSite=Lax; Secure` **refresh cookie** (`invoiceflow_refresh_token`, `Path=/api/v1/auth`, `7 days` default TTL, SHA-256 hashed in PostgreSQL) plus a readable Double-Submit CSRF cookie (`invoiceflow_csrf_token`).
  - **Every protected endpoint (`GET/POST/PATCH/DELETE` on `/invoices/*`, `/dashboard/summary`, `/audit-events`, `/auth/profile`, `/auth/change-password`) requires a valid Bearer access token (`401 AUTH_REQUIRED`) whose PyJWT signature/claims (`iss`, `aud`, `nbf`, `exp`, `sub`, `tv`) and embedded `token_version` match the active `users` row.**
  - All database queries in authenticated routes enforce `is_demo = false AND user_id = current_user.id`. Accessing another user's or demo UUID returns `404 INVOICE_NOT_FOUND` (never `403` leakage or foreign payload).
  - *Local Development Note:* `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=true` (permitted only when `APP_ENV=development`) maps unauthenticated `/invoices/upload` CLI/Swagger calls to a deterministic synthetic dev workspace user rather than exposing anonymous production Gemini access.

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

Standard error codes: `AUTH_REQUIRED`, `AUTH_TOKEN_INVALID`, `AUTH_REFRESH_REUSE_DETECTED`, `INVALID_CREDENTIALS`, `EMAIL_ALREADY_REGISTERED`, `INVALID_OR_EXPIRED_RESET_TOKEN`, `PASSWORD_SAME_AS_CURRENT`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE`, `RATE_LIMITED`, `EXTRACTION_FAILED`, `VALIDATION_ERROR`, `VALIDATION_GATE_FAILED`, `DUPLICATE_OVERRIDE_REQUIRED`, `STORAGE_QUOTA_REACHED`, `DOCUMENT_PERSISTENCE_DISABLED`, `DATABASE_UNAVAILABLE`, `INTERNAL_ERROR`.

---

## 3. Endpoint Reference

### 3.1 Health & Authentication

#### `GET /api/v1/health`
- **Auth:** Public
- **Purpose:** Render wake-up ping & DB status check. When `database` is `"unavailable"`, returns a sanitized `database_issue` classification (e.g. `"authentication_failed"`, `"connection_refused"`, `"database_not_found"`, `"connection_timeout"`, `"ssl_error"`, `"unavailable"`) with zero secret exposure.
- **200 Response:**
```json
{
  "status": "ok",
  "database": "ok",
  "database_issue": null,
  "demo_seeded": true,
  "gemini_configured": true,
  "live_extraction_enabled": true,
  "password_recovery_available": false,
  "timestamp": "2026-12-05T12:00:00Z"
}
```

#### `GET /api/v1/auth/session`
- **Auth:** Optional Bearer Access Token
- **200 Response (Unauthenticated / Public Demo):**
```json
{
  "authenticated": false,
  "mode": "demo",
  "expires_at": null,
  "user": null
}
```
- **200 Response (Authenticated):**
```json
{
  "authenticated": true,
  "mode": "user",
  "expires_at": "2026-12-05T12:15:00Z",
  "user": {
    "id": "uuid",
    "email": "alex.rivera@example.com",
    "full_name": "Alex Rivera",
    "is_active": true,
    "created_at": "2026-12-01T10:00:00Z",
    "password_updated_at": "2026-12-01T10:00:00Z",
    "last_login_at": "2026-12-05T12:00:00Z"
  }
}
```

#### `POST /api/v1/auth/register`
- **Auth:** Public (Rate-limited: `5` req / min / IP)
- **Request:** `{ "full_name": "Alex Rivera", "email": "alex.rivera@example.com", "password": "<min 8 chars, letter+digit>" }`
- **Behavior:** Normalizes `email` lowercase trimmed, enforces strong password policy (`8..128` chars, letter + digit), hashes via OWASP **Argon2id** (`19 MiB, t=2, p=1`), creates `users` row + empty private workspace, logs `auth.registered` audit event, sets `HttpOnly; SameSite=Lax; Secure` `invoiceflow_refresh_token` cookie (`Path=/api/v1/auth`) + `invoiceflow_csrf_token` cookie, and returns short-lived PyJWT `access_token` (`AuthTokenResponse` never includes refresh token in JSON).
- **201 Response (`AuthTokenResponse`):**
```json
{
  "access_token": "<pyjwt-hs256-access-token>",
  "token_type": "bearer",
  "mode": "user",
  "expires_at": "2026-12-05T12:15:00Z",
  "user": {
    "id": "uuid",
    "email": "alex.rivera@example.com",
    "full_name": "Alex Rivera",
    "is_active": true,
    "created_at": "2026-12-05T12:00:00Z",
    "password_updated_at": "2026-12-05T12:00:00Z",
    "last_login_at": "2026-12-05T12:00:00Z"
  }
}
```
- **Errors:** `409 EMAIL_ALREADY_REGISTERED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

#### `POST /api/v1/auth/login`
- **Auth:** Public (Rate-limited: `5` req / min / IP and `10` req / 15 min / email)
- **Request:** `{ "email": "alex.rivera@example.com", "password": "string" }`
- **Behavior:** Constant-time **Argon2id** verification (running dummy Argon2id verification if email not found, disabled, or legacy locked hash), checks `is_active`, updates `last_login_at`, creates new refresh token family in `refresh_tokens`, sets `HttpOnly` refresh + CSRF cookies, and returns `AuthTokenResponse`.
- **200 Response:** `AuthTokenResponse` (same schema as `/auth/register`, no refresh token in JSON).
- **Errors:** `401 INVALID_CREDENTIALS` (uniform message for missing email, wrong password, or inactive account), `429 RATE_LIMITED`.

#### `POST /api/v1/auth/refresh`
- **Auth:** Cookie (`invoiceflow_refresh_token`) + CSRF (`Origin`/`Referer` allowlist + `X-CSRF-Token` header matching `invoiceflow_csrf_token` cookie) (Rate-limited: `20` req / min / IP)
- **Request:** Empty JSON body (credentials strictly read from `HttpOnly` cookie, never request body).
- **Behavior:** Verifies CSRF origin & double-submit header (`403 CSRF_VALIDATION_FAILED` if invalid), computes SHA-256 hash of cookie token, row-locks `refresh_tokens` (`FOR UPDATE`), checks expiry and revocation. If already revoked (**replay detected**), durably commits family revocation across `family_id` **before** raising `401 AUTH_REFRESH_REUSE_DETECTED`. Otherwise inserts successor row in same `family_id`, revokes old token, sets rotated `HttpOnly` refresh + CSRF cookies, and returns fresh `AuthTokenResponse`.
- **200 Response:** `AuthTokenResponse`.
- **Errors:** `401 AUTH_TOKEN_INVALID`, `401 AUTH_REFRESH_REUSE_DETECTED`, `403 CSRF_VALIDATION_FAILED`, `429 RATE_LIMITED`.

#### `POST /api/v1/auth/logout`
- **Auth:** Optional Bearer Token / `HttpOnly` Refresh Cookie (when cookie is relied upon without Bearer auth, CSRF origin + `X-CSRF-Token` check is enforced)
- **Request (optional):** `{ "revoke_all": false }`
- **Behavior:** Revokes submitted `HttpOnly` refresh cookie token if present; if authenticated Bearer token is provided and `revoke_all: true`, revokes all active `refresh_tokens` and increments `token_version`. Always clears `invoiceflow_refresh_token` and `invoiceflow_csrf_token` cookies; frontend clears in-memory access token and returns to Public Demo Mode.
- **200 Response:** `{ "ok": true }`

#### `GET /api/v1/auth/profile`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`)
- **200 Response (`UserProfileResponse`):** Same `user` object schema as `/auth/session`.

#### `PATCH /api/v1/auth/profile`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`)
- **Request:** `{ "full_name": "Alex M. Rivera" }` (`2..120` chars trimmed)
- **Behavior:** Updates `full_name` and `updated_at`, logs `auth.profile_updated` audit event scoped to `user_id`.
- **200 Response:** Updated `UserProfileResponse`.

#### `POST /api/v1/auth/change-password`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`, Rate-limited: `5` req / min / user)
- **Request:** `{ "current_password": "string", "new_password": "string" }`
- **Behavior:** Verifies `current_password`, rejects reuse (`422 PASSWORD_SAME_AS_CURRENT`), hashes `new_password` with fresh salt, increments `token_version`, revokes all existing refresh tokens for user, issues a fresh token pair for the active session, and emits `auth.password_changed` audit event.
- **200 Response:** Fresh `AuthTokenResponse`.
- **Errors:** `401 INVALID_CREDENTIALS` (wrong `current_password`), `422 PASSWORD_SAME_AS_CURRENT | VALIDATION_ERROR`.

#### `POST /api/v1/auth/forgot-password`
- **Auth:** Public (Rate-limited: `5` req / min / IP and `3` req / 15 min / email)
- **Request:** `{ "email": "alex.rivera@example.com" }`
- **Behavior:** Always validates email format and returns identical anti-enumeration response. Reset URL uses `TRUSTED_FRONTEND_BASE_URL` cleanly (ignoring request `Host`/`Origin` headers). If an active user exists, generates single-use `30-minute` SHA-256 token in `password_reset_tokens` (marking prior unused tokens used) and dispatches via `PasswordResetNotifier` (SMTP when configured; non-production dev/test outbox otherwise). **Never returns reset token in HTTP body.**
- **200 Response:** `{ "ok": true, "message": "If an account with that email exists, password reset instructions have been issued." }`

#### `POST /api/v1/auth/reset-password`
- **Auth:** Public (Rate-limited: `5` req / min / IP)
- **Request:** `{ "token": "<single-use-reset-token>", "new_password": "string" }`
- **Behavior:** Verifies SHA-256 token exists, `used_at IS NULL`, `expires_at > now()`. Atomically updates `password_hash`, `password_updated_at`, increments `token_version += 1`, marks `used_at = now()`, revokes ALL active `refresh_tokens` for that user, and logs `auth.password_reset`.
- **200 Response:** `{ "ok": true, "message": "Password reset successful. Sign in with your new password." }`
- **Errors:** `400 INVALID_OR_EXPIRED_RESET_TOKEN`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED`.

---

### 3.2 Dashboard

#### `GET /api/v1/dashboard/summary`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; strictly scoped to `is_demo = false AND user_id = current_user.id`. Unauthenticated Public Demo traffic calls `GET /api/v1/demo/dashboard/summary`).
- **Query Params:**
  - `currency` (optional 3-letter ISO code; defaults to `"USD"` or top currency present if `"USD"` has 0 invoices)
  - `date_from`, `date_to` (optional `YYYY-MM-DD` bounds applied to `invoice_date`; returns `422 VALIDATION_ERROR` when `date_from > date_to`)
- **200 Response:**
```json
{
  "mode": "user",
  "active_currency": "USD",
  "available_currencies": ["USD", "EUR"],
  "date_from": null,
  "date_to": null,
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

#### `GET /api/v1/demo/dashboard/summary`
- **Auth:** Public (read-only strictly scoped to `is_demo = true AND user_id IS NULL`)
- **200 Response:** Identical shape to `GET /api/v1/dashboard/summary` with `"mode": "demo"`.

#### `GET /api/v1/demo/invoices`, `GET /api/v1/demo/invoices/{invoice_id}`, `GET /api/v1/demo/invoices/{invoice_id}/audit-events`, `GET /api/v1/demo/audit-events`
- **Auth:** Public (read-only strictly scoped to `is_demo = true AND user_id IS NULL`)
- **Behavior:** Mirrors filter, search, pagination, detail, and audit schemas for seeded demo fixtures without accessing any live user workspace (`is_demo = false`).

#### `GET /api/v1/demo/assets/{asset_key}`
- **Auth:** Public
- **200 Response:** Binary synthetic PDF/PNG stream with `Content-Type`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'none'; sandbox`.

---

### 3.4 Invoice CRUD, Upload, Validation & Workflows (Protected User Workspace)

> **Routing Note:** `GET /api/v1/invoices/export.csv` MUST be declared before `GET /api/v1/invoices/{invoice_id}` in FastAPI.
> **Authorization Rule:** Every endpoint in Section 3.4 requires valid user authentication (`401 AUTH_REQUIRED`) and filters strictly by `is_demo = false AND user_id = current_user.id`. Accessing another user's invoice ID or a `demo` invoice ID returns `404 INVOICE_NOT_FOUND`.

#### `POST /api/v1/invoices/upload`
- **Auth:** Authenticated User Required (`401` if unauthenticated; or local dev only when `APP_ENV=development` and `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=true` mapping to synthetic local dev owner)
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
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; strictly scoped to `is_demo = false AND user_id = current_user.id`)
- **Query Params:**
  - `q` (search string matching vendor name, invoice number, PO number, or line item description)
  - `status` (optional enum)
  - `validation_status` (optional enum)
  - `duplicate_status` (optional enum)
  - `currency` (optional 3-letter ISO)
  - `date_from`, `date_to` (`YYYY-MM-DD` against `invoice_date`)
  - `min_amount`, `max_amount` (decimal filter against `total_amount`)
  - `sort_by`: `created_at` (default) | `invoice_date` | `total_amount` | `vendor_name` | `invoice_number`
  - `sort_dir`: `desc` (default) | `asc`
  - `page`: `>= 1` (default `1`)
  - `page_size`: `1..100` (default `20`)
  - Range validation: rejects invalid `date_from > date_to` or `min_amount > max_amount` with `422 VALIDATION_ERROR`.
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
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; strictly scoped to `is_demo = false AND user_id = current_user.id`)
- **Query Params:** All filter params from `GET /api/v1/invoices` + `export_mode=summary|line_items` (default `summary`). Bounded to `<= 5,000` matching invoices per export (`422 EXPORT_LIMIT_EXCEEDED` if exceeded).
- **200 Response:** `text/csv; charset=utf-8` with `Content-Disposition: attachment; filename="invoiceflow-export-YYYYMMDD.csv"`, streamed with CWE-1236 formula neutralization.
- **Summary Columns:** `invoice_id,status,vendor_name,vendor_tax_id,invoice_number,invoice_date,due_date,currency,po_number,subtotal_amount,tax_amount,discount_amount,total_amount,validation_status,duplicate_status,ai_confidence,reviewed_by,reviewed_at,rejection_reason`
- **Line Items Columns:** All summary key columns (`invoice_id,status,vendor_name,invoice_number,invoice_date,currency,invoice_total`) + `line_order,description,quantity,unit_price,line_tax_amount,line_total`.

#### `GET /api/v1/invoices/{invoice_id}`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; returns `404` if not found in `current_user.id` live workspace)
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
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; validates `user_id` ownership first, returning `404` on mismatch)
- **MVP Behavior:** Original uploaded files are not persisted to disk or `invoice_documents` in this MVP (`501 DOCUMENT_PERSISTENCE_DISABLED`); the UI displays local session File preview when uploaded in-session or local re-attach guidance (`persisted_original_file = false`). When binary storage is later enabled, streams `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`.

#### `PATCH /api/v1/invoices/{invoice_id}`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; workspace-scoped `user_id`)
- **Precondition:** `status` MUST NOT be `approved` or `rejected` (`409 CONFLICT` otherwise).
- **Request:** Editable invoice fields + full ordered replacement array `line_items` (optional; if omitted, existing line items are preserved) + optional `expected_updated_at` ISO timestamp for optimistic concurrency control (`409 STALE_UPDATE` if superseded by a newer save).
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
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; workspace-scoped `user_id`)
- **Precondition:** `status` MUST NOT be `approved` or `rejected` (`409 CONFLICT` otherwise).
- **Behavior:** Re-runs deterministic validation & duplicate check on current stored state and logs `invoice.validated`.
- **200 Response:** Updated `InvoiceDetail`.

#### `POST /api/v1/invoices/{invoice_id}/retry-extraction` *(Planned — Post-MVP Binary Persistence)*
- **MVP Note:** Because original uploaded file bytes are intentionally kept only in transient upload memory and not persisted in `invoice_documents`, retries after transient extraction failures are performed by re-submitting the file held in client memory to `POST /api/v1/invoices/upload`. Server-side `/retry-extraction` is deferred to post-MVP when binary persistence is enabled.

#### `POST /api/v1/invoices/{invoice_id}/approve`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; workspace-scoped `user_id`)
- **Precondition & Behavior:**
  - If `status == 'approved'`: handled **idempotently** (`200 OK`), returning the frozen approved invoice unchanged without duplicating `invoice.approved` audit events or altering `reviewed_at`/`reviewed_by`.
  - Otherwise `status` MUST be `'needs_review'` (`409 CONFLICT` if `rejected`, `failed`, `uploaded`, or `extracting`).
  - Always **revalidates current/edited fields deterministically** inside the row-locked transaction before approval (`validation_status != 'failed'`, else `409 VALIDATION_GATE_FAILED`).
  - If `duplicate_status == 'potential_duplicate'`, request MUST provide `confirm_duplicate_override: true` and non-empty `duplicate_override_reason` (`>= 5` chars), otherwise `409 DUPLICATE_OVERRIDE_REQUIRED`.
  - Optional `expected_updated_at` enforces optimistic concurrency against unapproved records (`409 STALE_UPDATE` with `details.current_updated_at` if edited concurrently after page load; repeated requests on already-approved records still return idempotently).
- **Request:**
```json
{
  "notes": "Verified against signed MSA.",
  "confirm_duplicate_override": false,
  "duplicate_override_reason": null,
  "expected_updated_at": "2026-11-16T09:15:00Z"
}
```
- **200 Response:** Updated `InvoiceDetail` (`status = "approved"`).

#### `POST /api/v1/invoices/{invoice_id}/reject`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; workspace-scoped `user_id`)
- **Precondition:** `status IN ('needs_review', 'failed')` (`409 CONFLICT` otherwise). Optional `expected_updated_at` enforces optimistic concurrency (`409 STALE_UPDATE`).
- **Request:** `{ "rejection_reason": "Duplicate submission of already-paid October bill.", "expected_updated_at": "2026-11-16T09:15:00Z" }` (`min_length=5`)
- **200 Response:** Updated `InvoiceDetail` (`status = "rejected"`).

#### `DELETE /api/v1/invoices/{invoice_id}`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; workspace-scoped `user_id`)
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
  "actor_type": "user",
  "actor_label": "Alex Rivera (alex.rivera@example.com)",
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
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; strictly scoped to `user_id`; public demo calls `GET /api/v1/demo/invoices/{invoice_id}/audit-events`)
- **200 Response:** `{ "items": [ AuditEvent ] }` ordered `created_at DESC, id DESC`, each carrying optional `invoice_number` and `vendor_name`.

#### `GET /api/v1/audit-events`
- **Auth:** Authenticated User Required (`401 AUTH_REQUIRED`; strictly scoped to `user_id`; public demo calls `GET /api/v1/demo/audit-events`)
- **Query Params:** `event_type`, `actor_type` (`user` | `operator` | `system` | `demo_seed`), `invoice_id` (UUID), `q` (search summary, actor label, event type, invoice UUID, invoice number, or vendor name), `date_from` (`YYYY-MM-DD`), `date_to` (`YYYY-MM-DD`), `page` (default `1`), `page_size` (default `30`, max `100`). Invalid `date_from > date_to` returns `422 VALIDATION_ERROR`.
- **200 Response:** Paginated `{ "items": [ AuditEvent ], "pagination": { ... } }` ordered `created_at DESC, id DESC`.
