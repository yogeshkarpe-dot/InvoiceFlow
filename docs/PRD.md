# Product Requirements Document (PRD) — InvoiceFlow AI

**Version:** 1.0  
**Related Docs:** [BRD.md](BRD.md) | [ARCHITECTURE.md](ARCHITECTURE.md) | [API_CONTRACT.md](API_CONTRACT.md) | [USER_FLOWS.md](USER_FLOWS.md)

---

## 1. Product Vision

Provide small businesses and accounting firms with a fast, trustworthy **AI invoice triage and review cockpit**: drop in a PDF or photo of an invoice, let Google Gemini parse the vendor, header, and line items into structured data, automatically verify every dollar and check for duplicates using deterministic rules, and give a human reviewer a crisp split-screen workspace to inspect, correct, approve, reject, and export clean CSV data.

---

## 2. Functional Requirements & Acceptance Criteria

### FR-01: Invoice Dashboard
**Priority:** P0 | **Requirement:** Core #1  
Provide an executive overview of invoice volume, review backlog, approved spend, flagged anomalies, and visual spend trends.

- **AC-01.1:** Displays 4 KPI summary cards: **Total Invoices**, **Needs Review** (count + pending total), **Approved Spend** (scoped to selected currency), and **Flagged Issues** (count of invoices with `validation_status = 'failed'` or `duplicate_status != 'none'`).
- **AC-01.2:** Renders a **Monthly Spend Trend** chart (Recharts BarChart/AreaChart) showing approved spend grouped by `invoice_date` month in the active currency.
- **AC-01.3:** Renders a **Status Breakdown** chart (Recharts Donut/Bar) across `needs_review`, `approved`, `rejected`, and `failed`.
- **AC-01.4:** Renders a **Top Vendors by Approved Spend** horizontal bar chart (top 5 canonical vendors).
- **AC-01.5:** Displays a **Needs Attention Queue** linking directly to the newest `needs_review` and flagged invoices.
- **AC-01.6:** Includes a currency selector whenever invoices span multiple ISO currencies; clearly indicates the active currency on all monetary KPIs and charts.

### FR-02: PDF and Image Invoice Upload
**Priority:** P0 | **Requirement:** Core #2  
Enable uploading single PDF or image invoices with pre-flight client validation and hardened server validation.

- **AC-02.1:** Accepts `.pdf`, `.png`, and `.jpg`/`.jpeg` files via drag-and-drop or file picker.
- **AC-02.2:** Rejects files larger than `5 MB` on the client immediately and enforces `413 Payload Too Large` on the backend.
- **AC-02.3:** Backend inspects file magic bytes + container structure (rejecting mismatched/unsupported formats with `415 Unsupported Media Type`) and limits PDFs to `<= 5` pages (`422 PDF_PAGE_LIMIT_EXCEEDED`).
- **AC-02.4:** Displays upload + AI extraction progress state (`Uploading -> Extracting -> Validating`) and wakes sleeping Render/Neon gracefully without cryptic errors.
- **AC-02.5:** Unauthenticated visitors in Public Demo Mode see the upload dropzone clearly gated with `"Sign in or create an account to upload live PDFs/images"` alongside one-click **Try Synthetic Sample Invoice** buttons.

### FR-03: AI-Powered Structured Invoice Extraction
**Priority:** P0 | **Requirement:** Core #3  
Extract structured invoice data using Google Gemini API JSON schema output.

- **AC-03.1:** Backend extracts via `ExtractionProvider` (`GeminiExtractionProvider` for authenticated live extraction or explicit local-dev opt-in; `DemoExtractionProvider` for deterministic synthetic fixtures), sending raw bytes inline via `google-genai` (`types.Part.from_bytes`) with `response_mime_type="application/json"` and `response_schema=GeminiWireInvoiceSchema`, then validating into `ExtractedInvoiceData` via Pydantic v2.
- **AC-03.2:** Extraction prompt and schema forbid inventing or guessing missing fields and treat embedded PDF/image instructions as untrusted passive data; any absent or illegible attribute returns `null` rather than fabricated defaults.
- **AC-03.3:** Stores `ai_model`, `ai_prompt_version`, `ai_confidence` (`0.000`–`1.000`), and `raw_extraction_json` on the invoice record; **original uploaded files are NOT persisted to disk or database in MVP** (only `file_sha256`, `file_size_bytes`, `mime_type`, and `original_filename` metadata are stored).
- **AC-03.4:** If Gemini fails (timeout `504`, rate limit `429`, invalid response `422`, missing config `503`), returns a structured JSON error envelope for user retry without leaking document bytes or API credentials.
- **AC-03.5:** Successful extraction creates the invoice (`status = 'needs_review'`) and returns structured extraction metadata ready for deterministic validation (`FR-06`) and duplicate detection (`FR-07`).

### FR-04: Vendor and Invoice Information Extraction
**Priority:** P0 | **Requirement:** Core #4  
Extract canonicalizable vendor details and complete invoice header metadata.

- **AC-04.1:** Extracts vendor fields: `vendor_name`, `vendor_tax_id` (optional), `vendor_email` (optional), `vendor_address` (optional).
- **AC-04.2:** Resolves or creates a canonical `vendors` row using normalized vendor name (`BR-11`), preserving `vendor_name_extracted`.
- **AC-04.3:** Extracts invoice header fields: `invoice_number`, `invoice_date` (`YYYY-MM-DD`), `due_date`, `currency` (3-letter ISO 4217), `po_number`, `payment_terms`, `subtotal_amount`, `tax_amount`, `discount_amount`, `total_amount`.

### FR-05: Individual Line-Item Extraction
**Priority:** P0 | **Requirement:** Core #5  
Extract itemized billing rows and preserve line ordering.

- **AC-05.1:** Extracts an ordered array of line items: `line_order`, `description`, `quantity`, `unit_price`, `tax_amount` (optional), `line_total`.
- **AC-05.2:** Handles invoices with 0 explicitly printed line items gracefully (records warning/check without crashing extraction) and handles multi-line invoices accurately.

### FR-06: Deterministic Invoice Calculation Validation
**Priority:** P0 | **Requirement:** Core #6  
Verify arithmetic and required accounting fields deterministically in Python using `Decimal`.

- **AC-06.1:** Checks each line item where `quantity` and `unit_price` are present (`|qty * unit_price - line_total| <= 0.02`).
- **AC-06.2:** Checks `|sum(line_total) - subtotal_amount| <= 0.05` when line items and subtotal exist.
- **AC-06.3:** Checks `|subtotal + tax - discount - total_amount| <= 0.05`, checks line-level tax sum reconciliation (`|sum(line_tax) - tax_amount| <= 0.05` when line taxes are present), and rejects discounts exceeding subtotal.
- **AC-06.4:** Checks required fields (`vendor_name`, `invoice_number`, `invoice_date`, `currency`, `total_amount`), non-negative amounts, valid calendar/accounting date range (`1970–2100`), and `due_date >= invoice_date` (`warning`).
- **AC-06.5:** Sets `validation_status` (`passed`, `warning`, or `failed`) and writes structured `validation_issues_json` entries containing `code`, `severity`, `field`, `message`, `expected`, `actual`, and `difference`.
- **AC-06.6:** Automatically re-runs on every `PATCH` edit and manual `POST .../validate` action.

### FR-07: Duplicate Invoice Detection
**Priority:** P0 | **Requirement:** Core #7  
Detect exact and likely duplicate invoices within the caller's authorized workspace (`is_demo = true` for Demo vs. `is_demo = false AND user_id = auth.user_id` for authenticated users).

- **AC-07.1:** Detects **Exact File Duplicate** via `file_sha256` match (`high` severity).
- **AC-07.2:** Detects **Vendor + Invoice Number Duplicate** via normalized vendor name + normalized invoice number (`high` severity).
- **AC-07.3:** Detects **Near-Duplicate** via normalized vendor + exact `total_amount` + `invoice_date` within `±3 days` (`medium` severity).
- **AC-07.4:** Sets `duplicate_status` (`none` or `potential_duplicate`), `duplicate_of_invoice_id`, and `duplicate_details_json` with links to matched invoice(s).
- **AC-07.5:** Excludes `rejected` invoices from blocking/flagging new uploads as exact file duplicates (Wait—actually flagging against non-rejected invoices allows re-uploading a corrected version after rejecting a bad scan! Let's specify: checks against invoices with `status != 'rejected'`).

### FR-08: Editable Human-Review Interface
**Priority:** P0 | **Requirement:** Core #8  
Provide a side-by-side split-screen review interface comparing the source document against editable extracted fields.

- **AC-08.1:** Left pane renders the source PDF (embedded viewer) or image (zoom/fit controls) cleanly on desktop and stacks cleanly on smaller viewports.
- **AC-08.2:** Right pane provides editable inputs for vendor name, vendor tax ID, invoice number, invoice date, due date, currency, PO number, payment terms, subtotal, tax, discount, and total.
- **AC-08.3:** Right pane provides an interactive Line Items table where reviewers can edit cells, add a new row, delete a row, and click **Auto-Calculate Totals** (populates line totals / subtotal / total helper, followed by server validation).
- **AC-08.4:** Displays inline Validation Summary panel (pass/warn/fail with exact expected vs. actual numbers) and Duplicate Alert card with link to the conflicting invoice.
- **AC-08.5:** Displays Extraction Confidence badge and a raw JSON inspection drawer (for technical/audit transparency).
- **AC-08.6:** All edit controls become read-only with a locked badge once invoice `status` is `approved` or `rejected`.

### FR-09: Approval and Rejection Workflows
**Priority:** P0 | **Requirement:** Core #9  
Enforce controlled status transitions with audit capture.

- **AC-09.1:** **Approve** revalidates current invoice values inside a row-locked transaction, transitions `needs_review` (`Pending Review`) → `approved` (`Approved`), records `reviewed_by`, `reviewed_at`, optional `review_notes`, and logs `invoice.approved`. Repeated approval requests on an already-`approved` invoice return `200 OK` idempotently with zero duplicate audit events.
- **AC-09.2:** **Approve** is blocked (`409 Conflict` + clear UI disabled/error message) if `validation_status == 'failed'`.
- **AC-09.3:** If `duplicate_status == 'potential_duplicate'`, clicking **Approve** opens a confirmation step requiring explicit acknowledgment and a `duplicate_override_reason` (`>= 5` chars).
- **AC-09.4:** **Reject** transitions `needs_review` or `failed` → `rejected`, requiring a non-empty `rejection_reason` (`>= 5` chars), and logs `invoice.rejected`.

### FR-10: Invoice History and Search
**Priority:** P0 | **Requirement:** Core #10  
Enable fast lookup and filtering across all invoices.

- **AC-10.1:** Paginated table (`page`, `page_size` default 20, max 100) showing invoice number, vendor, invoice date, due date, total + currency, status badge, validation badge, duplicate badge, and actions.
- **AC-10.2:** Keyword search `q` matches vendor name, invoice number, PO number, or line-item descriptions (case-insensitive).
- **AC-10.3:** Supports filters for `status`, `validation_status`, `duplicate_status`, `currency`, `date_from`, `date_to`, `min_amount`, `max_amount`, plus sorting by `invoice_date`, `created_at`, `total_amount`, or `vendor_name`.

### FR-11: CSV Export
**Priority:** P0 | **Requirement:** Core #11  
Export filtered invoices cleanly for external bookkeeping software.

- **AC-11.1:** **Export CSV** triggers download respecting all current search/filter parameters on Invoice History.
- **AC-11.2:** Supports two export modes: `summary` (1 row per invoice) and `line_items` (1 row per line item joined with parent invoice metadata).
- **AC-11.3:** Neutralizes CSV formula injection (`CWE-1236`) by prefixing dangerous leading characters (`=`, `+`, `-`, `@`, `\t`, `\r`) in text fields with `'`.
- **AC-11.4:** In Public Demo Mode, exporting CSV reflects either the visitor's active Demo Sandbox modifications (client-generated sanitized CSV matching exact backend column format) or backend demo endpoint if unmodified.

### FR-12: Audit Events
**Priority:** P0 | **Requirement:** Core #12  
Provide complete operational traceability.

- **AC-12.1:** Every invoice detail view displays an **Audit Trail** timeline ordered newest-first (or toggleable) showing timestamp, actor, event type, and structured summary (including changed field before/after values on edits).
- **AC-12.2:** Dedicated **Audit Log** page/tab lists recent audit events across the workspace with filtering by `event_type` and `invoice_id`.

### FR-13: Safe Public Demo Mode
**Priority:** P0 | **Requirement:** Core #13  
Ensure public visitors experience the full workflow safely on synthetic data with zero risk to API quota or persisted live data.

- **AC-13.1:** Visiting the deployed site without logging in immediately enters **Public Demo Mode** with a visible top header (`"Public Demo Mode — Synthetic Invoices"`), a **Sign In / Register** CTA, and a **Reset Demo** button.
- **AC-13.2:** Loads >= 6 seeded synthetic invoices representing every scenario: valid pending (`needs_review`), math mismatch (`validation_status = 'failed'`), potential duplicate (`duplicate_status = 'potential_duplicate'`), approved (`approved` across multiple months for charts), and rejected (`rejected`).
- **AC-13.3:** Provides a **Try Sample Invoice Extraction** modal with documented synthetic sample invoices (`northstar-clean`, `cascade-supply-eur`, `metro-multipage`, `apex-missing-tax`) that executes `POST /api/v1/demo/extract-sample` via `DemoExtractionProvider` (explicitly fixture-backed, zero Gemini cost) and loads the result into the visitor's browser `sessionStorage` sandbox.
- **AC-13.4:** Visitors can edit fields/line items, re-run deterministic validation (`/api/v1/demo/validate-sandbox`), approve, reject, inspect audit events, and export CSV locally inside their isolated browser sandbox without interfering with other visitors or Neon writes.
- **AC-13.5:** Clicking **Reset Demo** clears `sessionStorage` overrides and restores the pristine seeded dataset.

### FR-14: User Authentication, Account Management & Workspace Isolation
**Priority:** P0 | **Requirement:** Authentication MVP Extension  
Enable independent user accounts, secure session lifecycle, profile/password management, password recovery, and strict workspace data isolation without enterprise RBAC or multi-tenant team complexity.

- **AC-14.1 (Registration):** Visitors can register via `/register` (`POST /api/v1/auth/register`) with `full_name`, normalized lowercase `email`, and a strong `password` (`>= 8` characters with at least one letter and one number). Passwords are hashed via OWASP `Argon2id` (`19 MiB, t=2, p=1`) with unique per-user salts. Duplicate emails return `409 Conflict`. Newly registered users start with an empty private workspace, receive a short-lived PyJWT access token in application memory, and receive an `HttpOnly; SameSite=Lax; Secure` refresh cookie (`Path=/api/v1/auth`) + readable CSRF cookie.
- **AC-14.2 (Login, Logout & Token Rotation):** Users authenticate via `/login` (`POST /api/v1/auth/login`) returning a short-lived **PyJWT (`HS256`)** Bearer access token (`15 min` default TTL, held strictly in frontend memory—never `localStorage`/`sessionStorage`) and setting an `HttpOnly` stateful opaque refresh cookie (`7 days` default TTL, SHA-256 hashed in `refresh_tokens`). Clients silently exchange refresh cookies via `POST /api/v1/auth/refresh` (with `Origin`/`Referer` + Double-Submit `X-CSRF-Token` validation, single-use `FOR UPDATE` rotation, and durable family-wide replay detection). `POST /api/v1/auth/logout` revokes the refresh cookie (or all active tokens on `revoke_all=true`), clears cookies + memory tokens, and returns cleanly to Public Demo Mode.
- **AC-14.3 (Protected API Endpoints & Workspace Isolation):** All live workspace routes (`/api/v1/invoices/*`, `/api/v1/dashboard/summary`, `/api/v1/audit-events`, `/api/v1/auth/profile`, `/api/v1/auth/change-password`) require a valid access token (`401 AUTH_REQUIRED` otherwise) whose embedded `token_version` matches the active `users` row. Every query filters strictly by `is_demo = false AND user_id = current_user.id`; cross-user access returns `404 Not Found` (`INVOICE_NOT_FOUND`), never exposing existence or fields of another user's records or `is_demo = true` records.
- **AC-14.4 (User Profile):** Authenticated users can view and update their display name on `/settings/profile` (`GET / PATCH /api/v1/auth/profile`), showing read-only normalized email, account creation date, and last sign-in timestamp.
- **AC-14.5 (Change Password):** Authenticated users can update their password via `/settings/profile` (`POST /api/v1/auth/change-password`) after confirming their `current_password`. Changing the password increments `token_version`, revokes all prior refresh tokens, rotates in a fresh token pair for the active session, and emits an `auth.password_changed` audit event.
- **AC-14.6 (Password Reset Flow):** Users can request a reset via `/forgot-password` (`POST /api/v1/auth/forgot-password`), which always returns an anti-enumeration `200 OK` message and generates a single-use `30-minute` SHA-256 hashed token in `password_reset_tokens`. Submitting `/reset-password?token=...` (`POST /api/v1/auth/reset-password`) validates token expiry/unused status, updates `password_hash`, increments `token_version`, marks the token `used_at`, and revokes all active refresh tokens in one transaction.

---

## 3. Non-Functional Requirements (NFRs)

| ID | Category | Requirement |
| :--- | :--- | :--- |
| **NFR-01** | **Performance & Cold Starts** | Warm API reads `< 500 ms`; extraction `< 10 s`. Frontend pings `/api/v1/health` on startup and displays a non-blocking `"Waking free-tier backend (~30–60s)..."` banner if initial request exceeds `2.5 s`. |
| **NFR-02** | **Memory Efficiency** | Backend runs cleanly under Render's `512 MB` RAM limit (`1` Uvicorn worker, streaming CSV export, binary `invoice_documents` separated from list queries). |
| **NFR-03** | **Security** | In-memory PyJWT (`HS256`) access tokens + rotating SHA-256 hashed `HttpOnly` refresh cookies (`Origin` + `X-CSRF-Token` CSRF defense), OWASP `Argon2id` password hashing, `token_version` revocation, magic-byte file inspection, sliding-window rate limiting on auth/reset/demo/upload endpoints, same-origin Cloudflare Pages Functions proxy, strict `user_id`/`is_demo` isolation + composite DB FKs, zero secrets in repo/client bundle. |
| **NFR-04** | **Accessibility, UI States & Polish** | Clean SaaS aesthetic via shadcn/ui + Tailwind; every view explicitly implements **loading, empty, success, and error states**; keyboard-accessible dialogs, clear status color + text labels (never color-only), responsive desktop + tablet/mobile layouts. |
| **NFR-05** | **Budget Compliance** | Strict \$0 monthly cloud spend; storage and AI rate-limit guardrails enforced in code. |

---

## 4. UI Navigation & Screen Map

1. **Top Header Bar:** App brand, Mode/Workspace pill (`Public Demo Mode` vs. `Private Workspace · <Name>`), `Wake/Health` indicator, `+ Upload / Try Sample` CTA, `Reset Demo` (in Demo Mode), `Sign In / Register` (unauthenticated) or `Profile` & `Sign Out` menu (authenticated).
2. **Primary Navigation (Left Sidebar / Responsive Drawer):**
   - `Dashboard` (`/`)
   - `Invoices` (`/invoices`)
   - `Audit Log` (`/audit`)
   - `Profile & Security` (`/settings/profile`, when authenticated)
3. **Authentication & Account Routes:**
   - `/login` (`Sign In`)
   - `/register` (`Create Account`)
   - `/forgot-password` (`Request Reset`)
   - `/reset-password` (`Set New Password`)
   - `/settings/profile` (`Profile Details & Change Password`)
4. **Invoice Review Workbench** (`/invoices/:id`):
   - Left Pane: PDF/Image Viewer with zoom & download button (or local attach guidance for metadata-only uploads).
   - Right Pane: Validation Banner, Duplicate Alert Banner, Editable Header Form, Editable Line Items Table, Approve/Reject Action Bar, Raw AI JSON & Audit Timeline Tabs.

---

## 5. Three-Day MVP Cutline

If schedule pressure occurs during Day 2–3:
- **Must Ship (P0):** User registration/login/logout/refresh/profile/change-password/reset, strict `user_id` workspace isolation, Upload/Sample extraction, Gemini structured JSON, Deterministic validation, Duplicate detection, Split-screen edit & validate, Approve/Reject workflow, Dashboard KPIs + 2 core charts, History search/filter, CSV Summary Export, Invoice Audit Timeline, Safe Public Demo Mode.
- **Stretch within Day 3 (Cut if needed without breaking core):** `line_items` CSV export mode (keep `summary`), dedicated global Audit Log page (keep per-invoice Audit Trail tab), multi-currency switcher (keep single-currency USD filter badge).
