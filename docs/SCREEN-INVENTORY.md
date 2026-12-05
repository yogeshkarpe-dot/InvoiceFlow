# Complete Screen Inventory — InvoiceFlow AI

**Phase:** 2 — UX Architecture  
**Related Docs:** [UX-RESEARCH.md](UX-RESEARCH.md) | [USER-FLOWS.md](USER-FLOWS.md) | [API_CONTRACT.md](API_CONTRACT.md)

> **Capability Legend:**  
> - `[READY]` — Backend endpoint fully implemented today.  
> - `[GAP-XX]` — Depends on missing backend endpoint documented in [UX-RESEARCH.md](UX-RESEARCH.md) §4 (must be built or backed by Demo Sandbox until API lands).

---

## Global Persistent Chrome (`AppShell`)

Present across all workspace views (excluded on standalone `/login`, `/register`, `/forgot-password`, `/reset-password` auth cards):
- **Navigation Shell:** Primary destinations (`Dashboard`, `Invoices`, `Audit Log`, plus `Profile & Security` when authenticated).
- **Workspace Mode Indicator & Account Controls:**
  - Public Demo Mode: `"Demo Sandbox · Synthetic Invoices"` pill + **Reset Demo** button + **Sign In / Register** links (`/login` / `/register`).
  - Authenticated User Workspace: `"Private Workspace · <Full Name>"` pill + **Profile** link (`/settings/profile`) + **Sign Out** button (`POST /auth/logout`).
- **Primary Global Action:** `+ Upload / Try Sample` button.
- **Backend Wake Indicator:** Driven by `GET /api/v1/health` `[READY]` (triggers non-blocking wake banner if latency `> 2.5 s`, plus subtle status dot showing DB / Gemini readiness).

---

## Screen & Modal Matrix

| ID | Screen / Overlay | Route | Primary Purpose | Backend Readiness |
| :--- | :--- | :--- | :--- | :--- |
| **A-01** | Sign In | `/login` | Email + password login, error feedback, Forgot Password & Create Account links, Demo exit | `[AUTH-EXT]` (`POST /auth/login`) |
| **A-02** | Create Account | `/register` | Self-serve registration (`full_name`, `email`, `password` strength check), creates isolated workspace | `[AUTH-EXT]` (`POST /auth/register`) |
| **A-03** | Forgot Password | `/forgot-password` | Request single-use password reset with uniform anti-enumeration feedback | `[AUTH-EXT]` (`POST /auth/forgot-password`) |
| **A-04** | Reset Password | `/reset-password` | Token verification (`?token=...`) + strong new password form revoking all prior sessions | `[AUTH-EXT]` (`POST /auth/reset-password`) |
| **A-05** | Profile & Security Settings | `/settings/profile` | View/edit `full_name`, inspect login timestamps, Change Password, Sign Out All Devices | `[AUTH-EXT]` (`GET/PATCH /auth/profile`, `/auth/change-password`) |
| **S-01** | Executive Dashboard | `/` | Spend overview, pending queue, validation/duplicate risk visibility (Demo vs User scoped) | `[GAP-01]` + `/demo/dashboard/summary` |
| **S-02** | Invoice History & Management | `/invoices` | Search, multi-filter, sort, paginate, and export invoices (Demo vs User scoped) | `[GAP-02, GAP-03]` + `/demo/invoices` |
| **S-03** | Upload & Sample Extraction Modal | Overlay (`+ Upload / Try Sample`) | Upload live PDF/PNG/JPEG (Authenticated) or run zero-cost synthetic demo extraction | `[READY]` (`/invoices/upload`, `/demo/samples`, `/demo/extract-sample`) |
| **S-04** | Invoice Review, Correction & Details Workbench | `/invoices/:id` | Side-by-side preview, edit fields & line items, validation/duplicate resolution, approve/reject, audit timeline | `[READY]` (plus `/demo/invoices/:id`, `[GAP-05]` & `[GAP-08]`) |
| **S-05** | Global Audit Log | `/audit` | Workspace-wide chronological invoice & account security audit stream (`user_id` or `is_demo` scoped) | `[GAP-04]` + `/demo/audit-events` |
| **M-02** | Duplicate Override Approval Confirmation | Modal | Explicit acknowledgement + `>= 5` char reason for flagged duplicates | `[READY]` (`POST /invoices/{id}/approve`) |
| **M-03** | Rejection Reason Dialog | Modal | Mandatory `>= 5` char rejection reason + terminal lock warning | `[READY]` (`POST /invoices/{id}/reject`) |
| **M-04** | CSV Export Options Popover / Dialog | Overlay | Choose `Summary` vs `Line Items` export respecting active filters | `[GAP-03]` (User Workspace) / Client Sandbox (Demo) |

---

## Detailed Screen Specifications

### S-01: Executive Dashboard (`/`)

- **Purpose:** Give bookkeepers and business owners immediate situational awareness of total volume, review backlog, approved spend (strictly per currency), flagged math/duplicate issues, and spend trends.
- **Components:**
  - **Currency Scope Selector** (e.g., `USD` | `EUR` — prevents invalid cross-currency addition).
  - **4 KPI Summary Cards:**
    1. `Total Invoices`
    2. `Pending Review` (count + total value in active currency)
    3. `Approved Spend` (count + total value in active currency)
    4. `Flagged Issues` (validation errors + potential duplicates)
  - **Monthly Spend Trend Chart** (Recharts bar/area chart by invoice month).
  - **Invoice Status Breakdown** (Recharts donut/bar across `Pending Review`, `Approved`, `Rejected`, `Failed`).
  - **Top Vendors by Spend** (Recharts horizontal bars, top 5 canonical vendors).
  - **Needs Attention Queue** (top flagged/pending invoices linking straight to `/invoices/:id`).
- **API Dependencies:**
  - `GET /api/v1/health` `[READY]`
  - `GET /api/v1/auth/session` `[READY]`
  - `GET /api/v1/dashboard/summary?currency={code}` `[GAP-01]`
- **Available Actions:** Switch currency, click KPI card or Attention row to open filtered `/invoices` or `/invoices/:id`, click `+ Upload / Try Sample`, click `Reset Demo` (in Demo Mode).
- **UI States:**
  - *Loading:* Skeleton KPI cards and chart placeholders; if initial `/health` exceeds `2.5 s`, shows cold-start wake banner.
  - *Empty:* Clean onboarding card (`"No invoices in this workspace yet"`) with `+ Upload Invoice` / `Try Sample Invoice` CTA.
  - *Success:* Live KPI figures and Recharts visualizations; Demo Mode clearly displays `"Synthetic Data"` caption.
  - *Error:* Inline error alert with `Retry` button preserving shell navigation.
- **Acceptance Criteria:**
  - Monetary totals never sum multiple currencies together.
  - Clicking any invoice in Needs Attention navigates directly to `/invoices/:id`.
  - Cold-start delay displays wake guidance instead of blank failure.

---

### S-02: Invoice History & Management (`/invoices`)

- **Purpose:** Search, filter, inspect, and export all invoices in the active workspace (`is_demo` scoped).
- **Components:**
  - **Search Input (`q`):** Matches vendor name, invoice number, PO number, or line descriptions.
  - **Filter Bar:** `Status` (`Pending Review`, `Approved`, `Rejected`, `Failed`), `Validation` (`Passed`, `Warning`, `Failed`), `Duplicate` (`None`, `Potential Duplicate`), `Currency`, `Date Range (from–to)`, `Amount Range (min–max)`, plus `Clear Filters`.
  - **Toolbar Actions:** `Export CSV` button (`M-04`), `+ Upload / Try Sample`.
  - **Sortable Data Table:** Columns: `Invoice #`, `Vendor`, `Invoice Date`, `Due Date`, `Total` (right-aligned `tabular-nums` + currency), `Status` badge, `Validation` badge, `Duplicate` badge, `Confidence`, `Action` (`Review` / `View`).
  - **Pagination Bar:** `Page X of Y`, item count, `Previous` / `Next` controls.
- **API Dependencies:**
  - `GET /api/v1/invoices?...` `[GAP-02]`
  - `GET /api/v1/invoices/export.csv?...` `[GAP-03]` (or local sanitized CSV in Demo Sandbox)
- **Available Actions:** Search, toggle filters, sort columns, paginate, open `/invoices/:id`, export filtered CSV.
- **UI States:**
  - *Loading:* Table row skeletons retaining column widths.
  - *Empty (no invoices):* Prompt to upload or load sample invoice.
  - *Empty (no filter matches):* `"No invoices match your active filters"` with 1-click `Reset Filters`.
  - *Success:* Accurate paginated rows with inline issue/duplicate badges.
  - *Error:* Table error banner with `Retry` action.
- **Acceptance Criteria:**
  - Export CSV inherits active search and filter parameters.
  - Demo and live workspace rows never mix in table results.

---

### S-03: Upload & Sample Extraction Modal (`Overlay`)

- **Purpose:** Intake a real PDF/PNG/JPEG invoice (Operator / authorized Local Dev) OR trigger a safe synthetic sample extraction (Public Demo Mode).
- **Components:**
  - **Mode-Aware Intake Tabs / Sections:**
    - *Live File Upload (`Authenticated User Workspace` / enabled Local Dev):* Drag-and-drop dropzone accepting `.pdf`, `.png`, `.jpg`, `.jpeg`; displays explicit limits (`Max 5 MB · Max 5 PDF pages · Original file bytes not persisted in MVP`). Locked with clear CTA (`"Sign in or create an account to upload live PDFs/images"`) -> routes to `/login` or `/register` when unauthenticated in Public Demo Mode.
    - *Try Synthetic Sample (`Public Demo Mode`):* Cards populated from `GET /api/v1/demo/samples` (`Northstar Clean`, `Cascade Supply EUR`, `Metro Multipage`, `Apex Missing Tax`) clearly labeled `"Fixture-Backed Demo (No live AI call)"`.
  - **Extraction Progress Stepper:** `1. Validating file & SHA-256` → `2. Extracting structured data` → `3. Running math & duplicate checks`.
- **API Dependencies:**
  - `GET /api/v1/demo/samples` `[READY]`
  - `POST /api/v1/demo/extract-sample` `[READY]`
  - `POST /api/v1/invoices/upload` `[READY]`
- **Available Actions:** Select/drop file, trigger sample extraction, navigate to Sign In (`A-01`) / Register (`A-02`), cancel/close, retry on failure.
- **UI States:**
  - *Idle/Ready:* Dropzone + sample cards.
  - *Loading:* Stepper progress indicator (upload disabled during in-flight request).
  - *Success:* Toast confirmation (`"Invoice extracted — ready for review"`) + immediate navigation to `/invoices/:id` (passing the local `File` `ObjectURL` in router state so live preview works during the session!).
  - *Error:* Dedicated actionable error messages mapped from backend codes:
    - `413 PAYLOAD_TOO_LARGE` → `"File exceeds 5 MB limit."`
    - `415 UNSUPPORTED_MEDIA_TYPE` → `"Invalid or mismatched file format. Only PDF, PNG, and JPEG are accepted."`
    - `422 PDF_PAGE_LIMIT_EXCEEDED` → `"PDF has X pages; maximum allowed is 5 pages."`
    - `422 PDF_ENCRYPTED` → `"Encrypted PDFs are not supported."`
    - `409 CONFLICT` → `"An active invoice with this vendor and invoice number already exists."`
    - `429 RATE_LIMITED` / `504 EXTRACTION_TIMEOUT` / `422 EXTRACTION_INVALID_RESPONSE` → clear retry guidance.
- **Acceptance Criteria:**
  - Client validates extension & `<= 5 MB` before submitting; server enforces magic bytes & 5-page limit.
  - Public visitor never hits Gemini API and can test all 4 synthetic samples in `< 3` clicks.

---

### S-04: Invoice Review, Correction & Details Workbench (`/invoices/:id`)

- **Purpose:** Core operational workspace where reviewers inspect the document alongside AI-extracted fields, review deterministic validation & duplicate findings, edit discrepancies, approve/reject, and audit every change.
- **Components (Split-Screen Desktop Layout: Left Document Pane / Right Workbench Pane):**
  1. **Context Header Bar:** Back to `/invoices`, Invoice `#` + Vendor title, `status_label` badge (`Pending Review`, `Approved`, `Rejected`), `AI Confidence` badge, `File SHA-256` short hash + copy button, Primary Action Bar (`Save & Revalidate`, `Approve`, `Reject`).
  2. **Left Pane — Document Preview:**
     - If `demo_asset_key` present → streams PDF from `GET /api/v1/demo/assets/{demo_asset_key}` `[READY]`.
     - If in-session live upload → renders browser `URL.createObjectURL(file)` passed from Upload modal.
     - If historical live upload without in-session file (`GAP-05`, `persisted_original_file=false`) → renders deliberate privacy-policy card (`"Original document bytes are not persisted in MVP"`) showing filename, MIME type, size, SHA-256 fingerprint, plus optional `"Attach Local File for Visual Reference"` client-only viewer!
  3. **Right Pane — Tabbed / Stacked Workbench (`Review & Math` | `Audit Trail` | `Raw Extraction JSON`):**
     - **Blocking Errors & Warnings Banner:**
       - Red blocking panel listing `error`-severity issues (`LINE_MATH_MISMATCH`, `SUBTOTAL_MISMATCH`, `TAX_MISMATCH`, `DISCOUNT_EXCEEDS_SUBTOTAL`, `TOTAL_MISMATCH`, `MISSING_REQUIRED_FIELD`, `INVALID_DATE_RANGE`, `NEGATIVE_AMOUNT`, `MISSING_LINE_TOTAL`) with `expected`, `actual`, and `difference`.
       - Amber non-blocking panel listing `warning`-severity issues (`DUE_BEFORE_INVOICE_DATE`, `NO_LINE_ITEMS`, `MISSING_SUBTOTAL`).
     - **Duplicate Detection Alert Card:** Displays `exact_file_duplicate`, `vendor_invoice_number_duplicate`, or `near_duplicate` matches with severity badge, reason, and clickable link to the matched invoice.
     - **Editable Vendor & Header Form:** Vendor Name, Tax ID, Email, Address, Invoice Number, Invoice Date, Due Date, Currency (3-char ISO), PO Number, Payment Terms, Subtotal, Tax, Discount, Grand Total, Review Notes. Inputs visually differentiate empty/`null` (`"Not extracted"` placeholder) from `"0.00"`.
     - **Editable Line Items Table:** `line_order`, `Description`, `Qty`, `Unit Price`, `Line Tax`, `Line Total`, per-row math status icon, `Add Line Item`, `Remove Row`, and client helper `Auto-Sum Lines` (helper only—authoritative validation always comes from server `PATCH` / `POST /validate` / `POST /demo/validate-sandbox`).
     - **Immutable Lock Banner:** When `status` is `approved` or `rejected`, displays reviewer label, timestamp, notes/rejection reason, and sets all inputs to read-only.
     - **Audit Trail Tab:** Chronological timeline from `GET /api/v1/invoices/{id}/audit-events` `[READY]`, showing `changed_fields` before/after diffs cleanly.
     - **Raw AI JSON Tab:** Read-only monospace viewer of `raw_extraction_json` (`[READY]`).
- **API Dependencies:**
  - `GET /api/v1/invoices/{id}` `[READY]`
  - `PATCH /api/v1/invoices/{id}` `[READY]`
  - `POST /api/v1/invoices/{id}/validate` `[READY]` (or `POST /api/v1/demo/validate-sandbox` `[READY]` in Demo Sandbox)
  - `POST /api/v1/invoices/{id}/approve` `[READY]`
  - `POST /api/v1/invoices/{id}/reject` `[READY]`
  - `GET /api/v1/invoices/{id}/audit-events` `[READY]`
  - `GET /api/v1/demo/assets/{asset_key}` `[READY]`
- **Available Actions:** Edit fields/line items, save & revalidate, explicitly trigger revalidate, approve (or override duplicate via `M-02`), reject (`M-03`), inspect audit events/JSON, attach local PDF preview if viewing historical live invoice.
- **UI States:**
  - *Loading:* Split-pane skeleton layout.
  - *Empty (e.g. `0` line items):* Friendly `"No line items extracted"` row with `+ Add Line Item` CTA + `NO_LINE_ITEMS` warning badge.
  - *Success:* Toast feedback (`"Changes saved & revalidated"`, `"Invoice approved"`, `"Invoice rejected"`) + immediate UI lock on terminal status.
  - *Error:* `404` not found state (e.g., workspace mismatch); `409 VALIDATION_GATE_FAILED` disables Approve button with explanatory tooltip and shows server error inline; `409 CONFLICT` on active duplicate number edit surfaces actionable conflict message.
- **Acceptance Criteria:**
  - `Approve` action cannot be completed while any `error`-severity issue exists.
  - Editing any field marks form dirty; clicking `Approve` with unsaved edits either saves (`PATCH`) first or prompts to save & revalidate before calling `POST /approve` (guaranteeing edited values are revalidated before approval).
  - Repeated clicks on `Approve` behave safely and idempotently without errors or duplicate audit entries.

---

### S-05: Global Audit Log (`/audit`)

- **Purpose:** Provide compliance visibility across all invoice events in the workspace (`is_demo` isolated).
- **Components:** Event type filter (`invoice.extracted`, `invoice.updated`, `invoice.validated`, `invoice.duplicate_detected`, `invoice.approved`, `invoice.rejected`), Invoice ID search, chronological timeline table expandable to inspect `metadata_json` diffs.
- **API Dependencies:** `GET /api/v1/audit-events` `[GAP-04]` (or local sandbox + invoice timelines).
- **UI States:** Loading skeleton, empty state (`"No audit events recorded yet"`), populated feed, error retry banner.

---

### Authentication & Account Screens (`A-01` – `A-05`)

#### `A-01`: Sign In (`/login`)
- **Purpose:** Authenticate returning users into their isolated private invoice workspace.
- **Components:** `AuthShell` centered card on `#FAF9F6`, Email input, Password input with show/hide toggle (`lucide-react` `Eye`/`EyeOff`), `"Forgot password?"` link (`A-03`), `"Sign In"` Cobalt primary button, `"Continue in Public Demo"` safe secondary action (`/`), and `"Create account"` link (`A-02`).
- **States:** Submitting spinner, uniform `401` inline alert (`"Invalid email or password"`), `429` cooldown banner, expired session notice (`"Your session expired — sign in again to continue"`).

#### `A-02`: Create Account (`/register`)
- **Purpose:** Self-serve registration creating an isolated user account (`users`) and empty private workspace.
- **Components:** `Full Name` input, `Work Email` input, `Password` input (with clear minimum rules checklist: `>= 8` characters, at least 1 letter & 1 digit), `Confirm Password` input, isolated workspace privacy callout (`"Invoices & vendors stay strictly private to your account"`), `"Create Private Workspace"` button, link to `/login`.
- **States:** Inline client validation, `409 EMAIL_ALREADY_REGISTERED` alert with `/login` shortcut, loading submit, instant redirect to `/`.

#### `A-03`: Forgot Password (`/forgot-password`)
- **Purpose:** Issue a single-use `30-minute` password reset link without leaking email existence.
- **Components:** Email input, `"Send Reset Instructions"` CTA, anti-enumeration confirmation card (`"If an account exists for <email>, reset instructions have been issued"`), explicit portfolio note regarding optional SMTP / local dev outbox, `"Back to Sign In"` link.

#### `A-04`: Reset Password (`/reset-password?token=...`)
- **Purpose:** Consume the single-use reset token, set a strong new password, and revoke all existing active sessions.
- **Components:** Masked token validation badge, `New Password` + `Confirm New Password` inputs, strength rules checklist, `"Update Password & Revoke Old Sessions"` button, invalid/expired `400` error recovery card (`"Request a new reset link"` -> `/forgot-password`), success confirmation (`"Go to Sign In"`).

#### `A-05`: Profile & Security Settings (`/settings/profile`)
- **Purpose:** Allow authenticated users to manage profile metadata, rotate their password safely, and terminate sessions cleanly.
- **Components (Protected `AppShell` Route):**
  1. **Profile Details Card:** Editable `Full Name`, read-only `Email` badge, read-only `Created At` & `Last Sign-In` timestamps, `Save Profile` button (`PATCH /api/v1/auth/profile`).
  2. **Change Password & Sessions Card:** `Current Password`, `New Password`, `Confirm New Password`, Warm Advisory notice (`"Updating your password invalidates all other active sessions immediately"`), `Change Password` CTA (`POST /api/v1/auth/change-password`), plus secondary danger-outline button `Sign Out All Sessions` (`POST /api/v1/auth/logout` with `revoke_all: true`).

---

### Supporting Modals (`M-02` – `M-04`)

- **M-02 Duplicate Override Confirmation:** Triggered when approving an invoice with `duplicate_status == "potential_duplicate"`; renders matched invoice summary + mandatory checkbox + `>= 5` char `duplicate_override_reason` before `POST /approve`.
- **M-03 Rejection Dialog:** Mandatory `>= 5` char `rejection_reason` textarea + explicit warning that rejection is permanent (`POST /reject`).
- **M-04 CSV Export Dialog:** Lets user select `Summary (1 row per invoice)` vs `Line Items (1 row per item)` and confirms active filters + formula-injection safety (`CWE-1236`).
