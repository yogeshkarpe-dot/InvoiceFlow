# UX Research & Product Discovery — InvoiceFlow AI

**Phase:** 1 — Repository Discovery & UX Architecture  
**Prepared By:** Product Design, UX Architecture & Frontend Lead  
**Target Milestone:** Pre-Figma Alignment (Post Step 6 — Business Validation)

---

## 1. Executive Context

**InvoiceFlow AI** is an AI-assisted accounts-payable (AP) intake and verification platform built for small businesses and independent accounting practices. Its core differentiator is **trustworthy human-in-the-loop control**: Google Gemini extracts structured JSON from PDF/PNG/JPEG invoices, and deterministic Python `Decimal` rules verify all math and detect duplicates before a human reviewer approves or rejects payment.

This research synthesis is grounded directly in the implemented repository code ([backend/app/](file:///d:/FreelancePortfolio/InvoiceFlow/backend/app)) and specifications ([AGENTS.md](file:///d:/FreelancePortfolio/InvoiceFlow/AGENTS.md), [PRD.md](file:///d:/FreelancePortfolio/InvoiceFlow/docs/PRD.md), [API_CONTRACT.md](file:///d:/FreelancePortfolio/InvoiceFlow/docs/API_CONTRACT.md), [DATABASE_DESIGN.md](file:///d:/FreelancePortfolio/InvoiceFlow/docs/DATABASE_DESIGN.md)).

---

## 2. Target Users & Core Business Problems

| Persona | Role & Context | Core Pain Points | Primary Product Jobs-to-be-Done |
| :--- | :--- | :--- | :--- |
| **Bookkeeper / AP Reviewer** *(Authenticated User)* | Registers a private workspace; processes 10–100 vendor bills/week for an SMB or accounting clients | Repetitive manual data entry; silent vendor math/rounding mistakes; accidentally paying duplicate scans (`INV-410` vs `INV-41O`); losing audit context when spreadsheets change; needing isolated access and secure credential hygiene | Register/sign in securely; upload PDFs/photos quickly; spot exact missing/mismatched figures immediately; fix line items and revalidate; approve or reject with a clean audit trail; manage profile/password; export clean CSVs |
| **SMB Owner / Finance Lead** *(Authenticated User)* | Approves spend and monitors monthly vendor bills inside their isolated workspace | Unclear pending liability across currencies; lack of proof that bills were checked before payout; fear of unbudgeted tool costs or cross-account leaks | Check KPI summary & spend charts by currency; review flagged anomalies before sign-off; rotate account password or recover access smoothly if forgotten |
| **Portfolio Evaluator / Prospective Client** *(Public Demo Visitor)* | Technical recruiter, founder, or client testing the deployed live URL | Login walls block immediate evaluation; generic static screenshots feel fake | Explore real charts and split-screen review immediately in isolated Public Demo Mode (`is_demo = true`), test fixing a math error and approving in a safe browser sandbox, or register an account to evaluate live Gemini extraction |

---

## 3. Observed Backend Capabilities (Implemented as of Step 6)

### 3.1 Implemented Endpoints
1. **Health & Cold-Start Readiness (`health.py`):**
   - `GET /api/v1/health` → `{ status, database ("ok" | "unavailable"), demo_seeded, gemini_configured, timestamp }`
2. **Authentication & Account Lifecycle *(Planned Extension Replacing Shared Passcode)* (`auth.py`, `auth_service.py`, `deps.py`):**
   - *Current Step 6 Baseline:* `GET /auth/session`, passcode `POST /auth/login`, `POST /auth/logout` (`is_demo` binary partition).
   - *Authentication MVP Implementation (`backend/app/`):* Self-serve `POST /auth/register`, OWASP `Argon2id` `POST /auth/login`, rotating `HttpOnly`-cookie `POST /auth/refresh` (`Origin` + `X-CSRF-Token` CSRF defense + durable `FOR UPDATE` family replay revocation), `POST /auth/logout`, `GET / PATCH /auth/profile`, `POST /auth/change-password`, `POST /auth/forgot-password` (anti-enumeration), and `POST /auth/reset-password`, with PyJWT (`HS256`) + `user_id` + `token_version` enforcement across every protected endpoint (`users` / `refresh_tokens` / `password_reset_tokens` via Alembic `0003_user_auth_workspaces`).
3. **Safe Public Demo (`demo.py` & `demo_extractor.py`):**
   - `GET /api/v1/demo/samples` → lists 4 documented synthetic PDFs from `samples/` (`northstar-clean`, `cascade-supply-eur`, `metro-multipage`, `apex-missing-tax`)
   - `POST /api/v1/demo/extract-sample` → runs `DemoExtractionProvider` + `validate_invoice()` (zero Gemini calls, `persisted_original_file: false`)
   - `POST /api/v1/demo/validate-sandbox` → stateless pure-Python `Decimal` validation (`60/min/IP`) returning `validation_status`, `validation_issues`, and `computed: { line_items_sum, expected_total }`
   - `GET /api/v1/demo/assets/{asset_key}` → streams synthetic PDF with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`
4. **Live Ingestion, Validation & Review Workflows (`invoices.py` & `services/`):**
   - `POST /api/v1/invoices/upload` → gated by `require_live_extraction_access` (Operator Bearer token, or explicit `APP_ENV=development` + `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=true`); validates `PDF/PNG/JPEG`, `<= 5 MB`, `<= 5` PDF pages, SHA-256; extracts via `GeminiExtractionProvider`; runs deterministic validation & duplicate detection; persists metadata/line items/audit events **without saving original uploaded file bytes** (`persisted_original_file: false`).
   - `GET /api/v1/invoices/{invoice_id}` → workspace-isolated (`is_demo`) detail payload including `status`, `status_label`, `vendor`, `line_items`, `audit_events`, `validation_status`, `validation_issues`, `duplicate_status`, `duplicate_details`, and `raw_extraction_json`.
   - `PATCH /api/v1/invoices/{invoice_id}` → Operator-only partial update with `model_fields_set` tracking, field-level `changed_fields` audit diff, vendor canonicalization, line-item replacement, and automatic deterministic revalidation + duplicate detection. Blocked with `409 CONFLICT` once `approved` or `rejected`.
   - `POST /api/v1/invoices/{invoice_id}/validate` → Operator-only explicit revalidation + duplicate check.
   - `POST /api/v1/invoices/{invoice_id}/approve` → Operator-only row-locked (`FOR UPDATE`) transaction; **always revalidates current/edited fields inside the transaction**; blocks if `validation_status == 'failed'` (`409 VALIDATION_GATE_FAILED`) or unacknowledged `potential_duplicate` (`409 DUPLICATE_OVERRIDE_REQUIRED`); **handles repeated approval requests idempotently (`200 OK` without duplicating audit events or mutating `reviewed_at`)**.
   - `POST /api/v1/invoices/{invoice_id}/reject` → Operator-only rejection requiring `rejection_reason >= 5` chars (`422` if shorter, `409` if finalized).
   - `GET /api/v1/invoices/{invoice_id}/audit-events` → workspace-isolated append-only audit timeline ordered newest-first.

### 3.2 Implemented Domain & Validation Behavior
- **Invoice Statuses:** `uploaded`, `extracting`, `needs_review` (`status_label: "Pending Review"`), `approved` (`"Approved"`), `rejected` (`"Rejected"`), `failed` (`"Failed"`).
- **Documented Rounding Tolerances:** `±0.02` per line item (`qty * unit_price` vs `line_total`); `±0.05` aggregate (`sum(line_total)` vs `subtotal_amount`, `sum(line_tax)` vs `tax_amount`, and `subtotal + tax - discount` vs `total_amount`).
- **Blocking Errors (`severity="error"` → `validation_status="failed"`):**
  - `MISSING_REQUIRED_FIELD` (`vendor_name`, `invoice_number`, `invoice_date`, `currency`, `total_amount`)
  - `INVALID_DATE_RANGE` (`< 1970-01-01` or `> 2100-01-01`)
  - `NEGATIVE_AMOUNT`
  - `MISSING_LINE_TOTAL`
  - `LINE_MATH_MISMATCH`
  - `SUBTOTAL_MISMATCH`
  - `TAX_MISMATCH`
  - `DISCOUNT_EXCEEDS_SUBTOTAL`
  - `TOTAL_MISMATCH`
- **Non-Blocking Warnings (`severity="warning"` → `validation_status="warning"`):**
  - `DUE_BEFORE_INVOICE_DATE`
  - `NO_LINE_ITEMS`
  - `MISSING_SUBTOTAL`
- **Duplicate Detection & DB Uniqueness:**
  - `exact_file_duplicate` (`high`), `vendor_invoice_number_duplicate` (`high`), `near_duplicate` (`medium`, `±3` days + same vendor + exact total).
  - Database partial unique index `uq_invoices_workspace_vendor_invnum` rejects inserting a second non-rejected invoice with identical `(is_demo, vendor_id, invoice_number_normalized)` (`409 CONFLICT`), while `exact_file_duplicate` (with distinct/missing number) and `near_duplicate` (OCR typo) enter `needs_review` with `duplicate_status = "potential_duplicate"` for human override or rejection.

---

## 4. Missing Backend Capabilities Affecting the UI (Observed Gaps)

Designing strictly from actual repository code reveals **8 explicit backend gaps** that must either be implemented in a small backend completion step prior to frontend wiring or handled intentionally in the UI/Figma spec:

| Gap ID | Missing Capability | Planned Contract Reference | Direct Impact on UI & Figma Design |
| :--- | :--- | :--- | :--- |
| **GAP-01** | `GET /api/v1/dashboard/summary` route & service not implemented yet | `API_CONTRACT.md` §3.2 | Dashboard KPI cards, Recharts charts, currency selector, and Attention Queue cannot load live or seeded backend aggregations until implemented. |
| **GAP-02** | `GET /api/v1/invoices` collection list/search/filter/pagination endpoint not implemented yet | `API_CONTRACT.md` §3.4 | Invoice History screen (`/invoices`) cannot fetch paginated rows, filter by status/validation/duplicate/date/amount, or search `q` until implemented. |
| **GAP-03** | `GET /api/v1/invoices/export.csv` (`summary` & `line_items`) not implemented yet | `API_CONTRACT.md` §3.4 | Export CSV action in Operator Mode requires this backend endpoint (Demo Sandbox can still generate sanitized client-side CSV locally). |
| **GAP-04** | `GET /api/v1/audit-events` global workspace feed not implemented yet | `API_CONTRACT.md` §3.5 | Global Audit Log screen (`/audit`) depends on this endpoint; per-invoice audit timelines (`GET /invoices/{id}/audit-events`) are already ready. |
| **GAP-05** | `GET /api/v1/invoices/{id}/document` & `POST .../retry-extraction` do not exist (original uploaded bytes are intentionally NOT persisted in MVP) | Extraction Req #14 (`persisted_original_file: false`) | **Critical UX rule:** Live uploads only have a browser-local `ObjectURL` during the active upload session. Re-visiting historical live invoices (`demo_asset_key == null`) must display an intentional **"Source File Not Persisted (Privacy Policy)"** placeholder with `SHA-256` hash + file metadata + an optional *"Load Local File for Side-by-Side Comparison"* button—never a broken `404` iframe! Demo invoices (`demo_asset_key` present) stream from `/api/v1/demo/assets/{asset_key}`. |
| **GAP-06** | `DELETE /api/v1/invoices/{id}` draft deletion endpoint not implemented yet | `API_CONTRACT.md` §3.4 | UI should hide or disable "Delete Draft" until implemented. |
| **GAP-07** | `POST /api/v1/demo/extract-sample` hardcodes `duplicate_status = "none"` | `demo.py` lines 98–99 | Demo sample extraction does not currently cross-check `detect_duplicates` against `is_demo = true` DB seed rows (though seeded demo rows already showcase `potential_duplicate`). |
| **GAP-08** | `seed.py` `demo_asset_key` values (`northstar-sep-2026`, etc.) do not match `DEMO_FIXTURES` keys (`northstar-clean`, etc.) | `seed.py` vs `fixtures.py` | Clicking to preview a seeded DB invoice's PDF asset via `/api/v1/demo/assets/{demo_asset_key}` would `404` until `seed.py` keys are mapped to existing PDFs or matching assets are added. |

---

## 5. UX Design Implications

1. **Dual-Mode Clarity Without Friction:** Default to **Public Demo Mode** with a clear workspace pill (`Demo Sandbox` vs `Private Workspace · <Name>`), persistent `"Reset Demo"` control, and direct navigation to **Sign In (`/login`)** or **Create Account (`/register`)**. Once authenticated, the header surfaces the user's profile link (`/settings/profile`) and `Sign Out` control.
2. **Strict Workspace Partitioning Mindset:** Users must understand clearly whether they are operating inside Public Demo Mode (synthetic fixtures, `sessionStorage` edits) or their private persisted workspace (`user_id` isolated), with clear onboarding when a newly registered workspace starts with `0` invoices.
2. **Honest Handling of `null` vs `0.00`:** Because the extraction engine never invents missing fields (`tax_amount = null`, `currency = null`, `due_date = null`), form inputs must visually distinguish `"Not detected (null)"` from `"0.00"` so reviewers spot unstated taxes or missing currencies immediately.
3. **Deterministic Variance Transparency:** Validation errors must show **expected vs. actual vs. delta** (e.g., `Expected $1,390.00 · Found $1,440.00 · Δ $50.00`) right next to the offending line item or header total—never generic red error banners.
4. **Render Free-Tier Cold-Start UX:** Health checks exceeding `2.5s` trigger a calm inline wake indicator so evaluators do not interpret a 30–60s cold start as a broken site.
5. **Financial Typography Discipline:** Every monetary cell, quantity, unit price, and ID column must use `tabular-nums` with right-aligned currency amounts for effortless vertical scanning.
