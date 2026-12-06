# Frontend-to-Backend API Mapping — InvoiceFlow AI (MVP)

**Version:** 1.0 (Verified Directly Against `backend/app/api/routes/*.py`, `services/*.py` & `schemas/*.py`)  
**API Base Prefix:** `/api/v1` (via Vite dev URL or same-origin Cloudflare Pages Functions proxy `/api/*` in production)  
**Source Verification Files:** [routes/auth.py](../backend/app/api/routes/auth.py) | [routes/invoices.py](../backend/app/api/routes/invoices.py) | [routes/demo.py](../backend/app/api/routes/demo.py) | [routes/dashboard.py](../backend/app/api/routes/dashboard.py) | [routes/audit.py](../backend/app/api/routes/audit.py) | [routes/health.py](../backend/app/api/routes/health.py)

---

## 1. Endpoint Verification & Readiness Matrix

| UI Surface(s) | Method & Endpoint | Auth Requirement & Scope | Rate Limit (Verified Code) | Request / Query Params | Success Response & Status | Handled Error Codes | Backend Readiness |
|---|---|---|---|---|---|---|---|
| **`AppShell`** | `GET /api/v1/health` | Public | None | None | `200` `HealthResponse` (`status`, `database`, `demo_seeded`, `gemini_configured`, `timestamp`) | `500`, `408` timeout (`>2.5s` cold-start UI notice) | **`[READY]`** |
| **`AppShell` / Boot** | `GET /api/v1/auth/session` | Optional `Authorization: Bearer` | None | None | `200` `SessionStatusResponse` (`authenticated`, `mode`, `expires_at`, `user`) | `401` if invalid bearer explicitly sent | **`[READY]`** |
| **`A-02` Register** | `POST /api/v1/auth/register` | Public | `5 / min / IP` | `{ full_name, email, password }` | `201` `AuthTokenResponse` (memory JWT + `HttpOnly` refresh + `csrf` cookies) | `409 EMAIL_ALREADY_REGISTERED`, `422 VALIDATION_ERROR`, `429 RATE_LIMITED` | **`[READY]`** |
| **`A-01` Sign In** | `POST /api/v1/auth/login` | Public (Argon2id constant-time) | `5 / min / IP`, `10 / 15m / email` | `{ email, password }` | `200` `AuthTokenResponse` (memory JWT + `HttpOnly` refresh + `csrf` cookies) | `401 INVALID_CREDENTIALS`, `429 RATE_LIMITED` | **`[READY]`** |
| **Silent Refresh / Boot** | `POST /api/v1/auth/refresh` | `HttpOnly` cookie `invoiceflow_refresh_token` + trusted `Origin`/`Referer` + `X-CSRF-Token` | `20 / min / IP` | Empty JSON body | `200` `AuthTokenResponse` (rotates single-use refresh + CSRF cookie) | `401 AUTH_TOKEN_INVALID`, `401 AUTH_REFRESH_REUSE_DETECTED`, `403 CSRF_VALIDATION_FAILED`, `429` | **`[READY]`** |
| **`AppShell` / `A-05`** | `POST /api/v1/auth/logout` | Optional Bearer + CSRF check if refresh cookie sent | None | `{ revoke_all?: boolean }` | `200` `ActionMessageResponse` + clears auth/CSRF cookies | `403 CSRF_VALIDATION_FAILED` | **`[READY]`** |
| **`A-05` Profile** | `GET / PATCH /api/v1/auth/profile` | Bearer Required (`401 AUTH_REQUIRED`) | None | PATCH: `{ full_name }` (`2..120` chars) | `200` `UserProfileResponse` | `401 AUTH_REQUIRED`, `422 VALIDATION_ERROR` | **`[READY]`** |
| **`A-05` Password** | `POST /api/v1/auth/change-password` | Bearer Required (`401 AUTH_REQUIRED`) | `5 / min / user` | `{ current_password, new_password }` | `200` `AuthTokenResponse` (bumps `token_version`, revokes old refresh family) | `401 INVALID_CREDENTIALS`, `422 PASSWORD_SAME_AS_CURRENT`, `429` | **`[READY]`** |
| **`A-03` Forgot** | `POST /api/v1/auth/forgot-password` | Public (anti-enumeration) | `5 / min / IP`, `3 / 15m / email` | `{ email }` | `200` `ActionMessageResponse` (never leaks user existence or raw token) | `422 VALIDATION_ERROR`, `429` | **`[READY]`** |
| **`A-04` Reset** | `POST /api/v1/auth/reset-password` | Public | `5 / min / IP` | `{ token, new_password }` | `200` `ActionMessageResponse` (revokes all sessions, clears cookie) | `400 INVALID_OR_EXPIRED_RESET_TOKEN`, `422 VALIDATION_ERROR`, `429` | **`[READY]`** |
| **`S-01`, `R-04` (Auth)** | `GET /api/v1/dashboard/summary` | Bearer Required (`user_id` isolated) | None | `?currency=USD\|EUR&date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` | `200` `DashboardSummaryResponse` (`mode="user"`) | `401 AUTH_REQUIRED`, `422 VALIDATION_ERROR` | **`[READY]`** |
| **`S-02`, `R-03` (Auth)** | `GET /api/v1/invoices` | Bearer Required (`user_id` isolated) | None | `q`, `status`, `validation_status`, `duplicate_status`, `currency`, `date_from`, `date_to`, `min_amount`, `max_amount`, `sort_by` (`created_at`, `invoice_date`, `total_amount`, `vendor_name`, `invoice_number`), `sort_dir`, `page`, `page_size` (`1..100`) | `200` `InvoiceListResponse` (`items`, `pagination`) | `401 AUTH_REQUIRED`, `422 VALIDATION_ERROR` | **`[READY]`** |
| **`S-02`, `M-04` (Auth)** | `GET /api/v1/invoices/export.csv` | Bearer Required (`user_id` isolated) | None | All `GET /invoices` filter params + `export_mode=summary\|line_items` | `200` `text/csv` stream (CWE-1236 safe) | `401 AUTH_REQUIRED` | **`[READY]`** |
| **`S-03` Live Upload** | `POST /api/v1/invoices/upload` | Bearer Required (or local dev opt-in) | `10 / min / user` | `multipart/form-data` `file` (PDF/PNG/JPEG, `<= 5 MB`, `<= 5` pages) | `201` `ExtractionResponse` (`persisted_original_file: false`) | `401`, `409 CONFLICT`, `413`, `415`, `422` (`PDF_PAGE_LIMIT_EXCEEDED`, `PDF_ENCRYPTED`, `EXTRACTION_INVALID_RESPONSE`, `EXTRACTION_FAILED`), `429`, `503`, `504` | **`[READY]`** |
| **`S-04`, `R-01`, `R-02` (Auth)** | `GET /api/v1/invoices/{id}` | Bearer Required (`404` on foreign/demo UUID) | None | Path `invoice_id: UUID` | `200` `InvoiceDetailResponse` | `401`, `404 INVOICE_NOT_FOUND` | **`[READY]`** |
| **`S-04` (Auth File)** | `GET /api/v1/invoices/{id}/document` | Bearer Required (`user_id` isolated) | None | Path `invoice_id: UUID` | Streams binary if persisted (`Cache-Control: private, no-store`) | `501 DOCUMENT_PERSISTENCE_DISABLED` in MVP (**intentional** `GAP-05`) | **`[MVP POLICY]`** |
| **`S-04`, `S-04e` (Auth)** | `PATCH /api/v1/invoices/{id}` | Bearer Required (`user_id` isolated) | None | `InvoiceUpdateRequest` (header fields + optional full `line_items`) | `200` `InvoiceDetailResponse` (revalidates & logs audit diff) | `401`, `404`, `409 CONFLICT` (immutable terminal / duplicate clash), `422` | **`[READY]`** |
| **`S-04` (Auth)** | `POST /api/v1/invoices/{id}/validate` | Bearer Required | None | Empty body | `200` `InvoiceDetailResponse` | `401`, `404`, `409 CONFLICT` | **`[READY]`** |
| **`S-04`, `S-04e`, `M-02` (Auth)** | `POST /api/v1/invoices/{id}/approve` | Bearer Required | None | `{ notes?, confirm_duplicate_override, duplicate_override_reason? }` | `200` `InvoiceDetailResponse` (idempotent if already `approved`) | `401`, `404`, `409 VALIDATION_GATE_FAILED`, `409 DUPLICATE_OVERRIDE_REQUIRED`, `409 CONFLICT` | **`[READY]`** |
| **`S-04`, `M-03` (Auth)** | `POST /api/v1/invoices/{id}/reject` | Bearer Required | None | `{ rejection_reason }` (`>= 5` chars) | `200` `InvoiceDetailResponse` (`status="rejected"`) | `401`, `404`, `409 CONFLICT`, `422` | **`[READY]`** |
| **`S-04` Draft Clean** | `DELETE /api/v1/invoices/{id}` | Bearer Required | None | Path `invoice_id: UUID` | `204` Empty (records `invoice.deleted` audit) | `401`, `404`, `409 CONFLICT` on `approved`/`rejected` | **`[READY]`** |
| **`S-04` Audit Tab** | `GET /api/v1/invoices/{id}/audit-events` | Bearer Required | None | Path `invoice_id: UUID` | `200` `AuditEventListResponse` | `401`, `404` | **`[READY]`** |
| **`S-05` Global Audit** | `GET /api/v1/audit-events` | Bearer Required (`user_id` isolated) | None | `event_type`, `invoice_id`, `page`, `page_size` (`1..100`, default `30`) | `200` `GlobalAuditEventListResponse` | `401`, `422` | **`[READY]`** |
| **`S-03` Sample Picker** | `GET /api/v1/demo/samples` | Public | None | None | `200` `DemoSampleListResponse` (4 fixtures) | None expected | **`[READY]`** |
| **`S-03` Demo Extract** | `POST /api/v1/demo/extract-sample` | Public (Zero Gemini call, zero DB write) | `20 / min / IP` | `{ sample_key }` | `200` `ExtractionResponse` (`is_demo: true`, `demo_asset_key`) | `404` unknown sample, `429` | **`[READY]`** *(see `GAP-07`)* |
| **`S-04` Demo Revalidate** | `POST /api/v1/demo/validate-sandbox` | Public (Stateless Python check) | `60 / min / IP` | `SandboxValidateRequest` | `200` `SandboxValidateResponse` | `422`, `429` | **`[READY]`** |
| **`S-01`, `S-02`, `S-04`, `S-05` (Demo)** | `GET /api/v1/demo/dashboard/summary`, `/demo/invoices`, `/demo/invoices/{id}`, `/demo/invoices/{id}/audit-events`, `/demo/audit-events` | Public (`is_demo=true AND user_id IS NULL`) | None | Same filter/currency/date/page params as User endpoints | Same schemas (`mode="demo"`) | `404` on non-demo UUID | **`[READY]`** |
| **`S-04` Demo PDF** | `GET /api/v1/demo/assets/{asset_key}` | Public | None | `asset_key` (`northstar-clean`, `cascade-supply-eur`, `metro-multipage`, `apex-missing-tax`) | Binary PDF stream (`nosniff`, `sandbox`) | `404 NOT_FOUND` | **`[READY]`** *(see `GAP-08`)* |

---

## 2. Deterministic Validation & Duplicate Enumerations (Verified from Source)

### Validation Codes (`backend/app/services/validation.py`)
- **Blocking Errors (`severity: "error"` — Prevent Approval):**
  `MISSING_REQUIRED_FIELD`, `INVALID_DATE_RANGE`, `NEGATIVE_AMOUNT`, `MISSING_LINE_TOTAL`, `LINE_MATH_MISMATCH` (`> $0.02`), `SUBTOTAL_MISMATCH` (`> $0.05`), `TAX_MISMATCH` (`> $0.05`), `DISCOUNT_EXCEEDS_SUBTOTAL`, `TOTAL_MISMATCH` (`> $0.05`).
- **Non-Blocking Warnings (`severity: "warning"` — Allow Approval):**
  `DUE_BEFORE_INVOICE_DATE`, `NO_LINE_ITEMS`, `MISSING_SUBTOTAL`.

### Duplicate Signals (`backend/app/services/duplicate.py`)
- `exact_file_duplicate` (`severity: "high"`): identical `file_sha256` inside same workspace (`!= rejected`).
- `vendor_invoice_number_duplicate` (`severity: "high"`): normalized vendor name + normalized invoice number match (`!= rejected`).
- `near_duplicate` (`severity: "medium"`): same normalized vendor + identical `total_amount` + `invoice_date` within `±3 days` (e.g., `INV-MES-2026-41O` vs `INV-MES-2026-410`).

---

## 3. Documented MVP Policies & Remaining Nuances

1. **`GAP-05` — Zero Binary Persistence (`persisted_original_file: false`):**
   - `POST /api/v1/invoices/upload` processes bytes strictly in memory and returns `persisted_original_file: false`; `GET /invoices/{id}/document` intentionally returns `501 DOCUMENT_PERSISTENCE_DISABLED` for historical live records.
   - **Frontend Contract:** Immediately after upload, pass the browser `File` object / `URL.createObjectURL(file)` via React Router navigation state to `S-04` (`DocumentViewer`). For historical refreshes/sessions, render `S-04c` (`metadata_only_privacy_card`) with an optional `"Attach Local File for Visual Reference"` control (client-side only, never re-uploaded). Similarly, retry after extraction error uses the `File` held in upload modal memory rather than a server `/retry-extraction` endpoint.
2. **`GAP-07` — Demo Sample Extraction Duplicate Check (`routes/demo.py:119`):**
   - `POST /api/v1/demo/extract-sample` runs `validate_invoice(...)` statelessly and returns `duplicate_status: "none"`.
   - **Frontend Contract:** `DemoSandboxStore` computes duplicate warnings client-side across the visitor's active demo sandbox + seeded fixtures using normalized vendor/invoice# and `±3 day` amount comparison so testing duplicate workflows in Public Demo remains interactive without DB mutation.
3. **`GAP-08` — Seeded Demo Asset Keys vs Fixture Keys (`seed.py` vs `fixtures.py`):**
   - Seeded DB rows (`seed.py`) use keys like `apex-mismatch-2026`, `cascade-eur-2026`, `metro-nov-2026`, whereas `DEMO_FIXTURES` only serves `apex-missing-tax`, `cascade-supply-eur`, `metro-multipage`, and `northstar-clean` (`GET /demo/assets/{asset_key}` returns `404` on unmapped seeded keys).
   - **Frontend Contract:** Either map known seeded demo asset aliases cleanly to synthetic sample previews when present (or update `seed.py` keys cleanly alongside M3 QA) AND render a rich structured synthetic document preview card gracefully whenever `/demo/assets/*` returns `404`.
