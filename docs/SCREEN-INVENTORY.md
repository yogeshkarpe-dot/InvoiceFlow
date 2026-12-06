# Complete Screen Inventory — InvoiceFlow AI

**Phase:** 2 — UX Architecture  
**Related Docs:** [UX-RESEARCH.md](UX-RESEARCH.md) | [USER-FLOWS.md](USER-FLOWS.md) | [API_CONTRACT.md](API_CONTRACT.md) | [FIGMA-HANDOFF.md](FIGMA-HANDOFF.md) | [FRONTEND-API-MAPPING.md](FRONTEND-API-MAPPING.md)

> **Capability Legend:**  
> - `[READY]` — Backend endpoint fully implemented in `backend/app/api/routes/`.  
> - `[MVP POLICY]` — Intentional MVP security constraint (`GAP-05`: `persisted_original_file=false`, `GET /invoices/{id}/document` returns `501 DOCUMENT_PERSISTENCE_DISABLED`; `ObjectURL` preview + optional local file re-attach).  
> - `[DEMO NUANCE]` — Client-side demo sandbox workaround (`GAP-07` duplicate checks on `/demo/extract-sample`; `GAP-08` `demo_asset_key` preview fallback when seeded asset key omits `DEMO_FIXTURES`).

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

| ID | Screen / Overlay | Route / Viewport | Primary Purpose | Figma Frame | Backend Readiness |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A-01** | Sign In | `/login` (`1440px`) | Email + password login, error feedback, Forgot Password & Create Account links, Demo exit | [30:271](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-271) | `[READY]` (`POST /auth/login`) |
| **A-02** | Create Account | `/register` (`1440px`) | Self-serve registration (`full_name`, `email`, `password` strength check), creates isolated workspace | [30:308](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-308) | `[READY]` (`POST /auth/register`) |
| **A-03** | Forgot Password | `/forgot-password` (`1440px`) | Request single-use password reset with uniform anti-enumeration feedback | [30:356](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-356) | `[READY]` (`POST /auth/forgot-password`) |
| **A-04** | Reset Password | `/reset-password` (`1440px`) | Token verification (`?token=...`) + strong new password form revoking all prior sessions | [30:382](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-382) | `[READY]` (`POST /auth/reset-password`) |
| **A-05** | Profile & Security Settings | `/settings/profile` (`1440px`) | View/edit `full_name`, inspect login timestamps, Change Password, Sign Out All Devices | [30:413](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-413) | `[READY]` (`GET/PATCH /auth/profile`, `/auth/change-password`, `/auth/logout-all`) |
| **S-01** | Executive Dashboard | `/` (`1440px`) | Spend overview, pending queue, validation/duplicate risk visibility (Demo vs User scoped) | [7:3](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=7-3) | `[READY]` (`/dashboard/summary` + `/demo/dashboard/summary`) |
| **S-02** | Invoice History & Management | `/invoices` (`1440px`) | Search, multi-filter, sort, paginate, delete, and export invoices (Demo vs User scoped) | [7:148](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=7-148) | `[READY]` (`/invoices`, `/invoices/export.csv` + `/demo/invoices`) |
| **S-03** | Upload & Sample Extraction Modal | Overlay (`+ Upload / Try Sample`) | Upload live PDF/PNG/JPEG (Authenticated) or run zero-cost synthetic demo extraction | [9:196](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-196) | `[READY]` (`/invoices/upload`, `/demo/samples`, `/demo/extract-sample`, `[DEMO NUANCE]` `GAP-07`) |
| **S-03b** | AI Extraction Progress & Failure State | Overlay State (`480×256`) | Multi-step Gemini extraction spinner + failure/retry retaining uploaded `File` in client memory | [9:227](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-227) | `[READY]` / `[MVP POLICY]` (`GAP-05` re-upload retry) |
| **S-04** | Invoice Review, Correction & Details Workbench | `/invoices/:id` (`1440px`) | Side-by-side preview, edit fields & line items, validation/duplicate resolution, approve/reject, audit timeline | [7:306](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=7-306) | `[READY]` (plus `/demo/invoices/:id`, `[MVP POLICY]` `GAP-05` & `[DEMO NUANCE]` `GAP-08`) |
| **S-04b** | Near-Duplicate Flagged State | Workbench State (`740×396`) | Displays `near_duplicate` / `vendor_invoice_number_duplicate` alert and override trigger | [9:275](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-275) | `[READY]` (`detect_duplicates` signals + `POST /invoices/{id}/approve`) |
| **S-04c** | Historical Record (No Stored File) | Workbench State (`740×254`) | Explains `persisted_original_file=false` and lets user attach local file as ephemeral `ObjectURL` | [9:288](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-288) | `[MVP POLICY]` (`GAP-05`, `501 DOCUMENT_PERSISTENCE_DISABLED`) |
| **S-04d** | Approved Terminal State | Workbench State (`740×239`) | Read-only lock banner, approval timestamp/reason, `409 Conflict` `PATCH` protection | [9:296](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-296) | `[READY]` (`PATCH -> 409 Conflict`, audit timeline) |
| **S-04e** | Corrected & Validated Ready State | Workbench State (`680×371`) | Green `validation_status=valid` summary after `Save & Re-validate`, enables Approve CTA | [20:284](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=20-284) | `[READY]` (`PATCH /invoices/{id}`, `POST /invoices/{id}/validate`) |
| **S-04f** | Failed Recovery, Audit Diff & Raw AI JSON | Workbench State (`840×318`) | Failed extraction recovery banner, structured field diff history, collapsible `raw_extraction_json` | [20:321](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=20-321) | `[READY]` (`GET /invoices/{id}`, `GET /invoices/{id}/audit-events`) |
| **S-04g** | Rejected Terminal State | Workbench State (`680×253`) | Crimson immutable banner displaying rejection reason and locked editor state | [20:308](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=20-308) | `[READY]` (`POST /invoices/{id}/reject`, `PATCH -> 409 Conflict`) |
| **S-05** | Global Audit Log | `/audit` (`1440px`) | Workspace-wide chronological invoice & account security audit stream (`user_id` or `is_demo` scoped) | [7:428](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=7-428) | `[READY]` (`/audit-events` + `/demo/audit-events`) |
| **M-01** | Session Timeout & Re-Auth Prompt | Modal (`480×246`) | Displayed when refresh token expires or triggers replay revocation; links to `/login` or Demo fallback | [9:235](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-235) | `[READY]` (`401 AUTH_TOKEN_INVALID` / `AUTH_REFRESH_REUSE_DETECTED`) |
| **M-02** | Duplicate Override Approval Confirmation | Modal (`480×313`) | Explicit acknowledgement + `>= 5` char reason for flagged duplicates | [9:245](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-245) | `[READY]` (`POST /invoices/{id}/approve`) |
| **M-03** | Rejection Reason Dialog | Modal (`480×229`) | Mandatory `>= 5` char rejection reason + terminal lock warning | [9:257](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-257) | `[READY]` (`POST /invoices/{id}/reject`) |
| **M-04** | CSV Export Options Popover / Dialog | Overlay (`460×260`) | Choose `Summary` vs `Line Items` export respecting active filters (`CWE-1236` safe) | [9:266](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-266) | `[READY]` (`GET /invoices/export.csv` + Client Sandbox CSV) |
| **R-01** | Tablet Review Workbench | `/invoices/:id` (`768px`) | Two-tier stacked/split tablet layout for document viewer + validation editor | [8:108](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-108) | `[READY]` (Responsive breakpoint of `S-04`) |
| **R-02** | Mobile Review Workbench | `/invoices/:id` (`390px`) | Segmented tab toggle (`Fields` / `Document` / `Audit`) with sticky bottom approve/reject bar | [8:171](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-171) | `[READY]` (Responsive breakpoint of `S-04`) |
| **R-03** | Mobile Invoice History Queue | `/invoices` (`390px`) | Stacked `InvoiceCard` queue with swipe/filter drawer + export action | [8:206](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-206) | `[READY]` (Responsive breakpoint of `S-02`) |
| **R-04** | Mobile Executive Dashboard | `/` (`390px`) | Single-column KPI cards, compact chart, priority review queue, bottom/drawer nav | [8:245](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-245) | `[READY]` (Responsive breakpoint of `S-01`) |
| **R-05** | Mobile Sign In & Register | `/login`, `/register` (`390px`) | Centered single-column Brand card with full-width form controls (`16px` padding) | [30:486](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-486) | `[READY]` (Responsive breakpoint of `A-01`/`A-02`) |
| **R-06** | Mobile Profile & Change Password | `/settings/profile` (`390px`) | Stacked workspace security profile cards and session revocation action | [30:512](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-512) | `[READY]` (Responsive breakpoint of `A-05`) |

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
  - `GET /api/v1/dashboard/summary?currency={code}` `[READY]` (or `/api/v1/demo/dashboard/summary?currency={code}` in Public Demo Mode)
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
  - `GET /api/v1/invoices?...` `[READY]` (or `/api/v1/demo/invoices?...` in Public Demo Mode)
  - `GET /api/v1/invoices/export.csv?...` `[READY]` (or local CWE-1236 sanitized CSV in Demo Sandbox)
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
- **API Dependencies:** `GET /api/v1/audit-events` `[READY]` (or `/api/v1/demo/audit-events` + local Demo Sandbox actions).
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


---

## Detailed State & Responsive Frame Specifications (Figma Handoff Additions)

### `S-03b` — AI Extraction Progress & Failure State ([Figma 9:227](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-227))
- **Route / Context:** Modal state (`480×256`) inside `S-03 Upload & Sample Extraction Modal` during active upload or Gemini processing failure.
- **Auth Scope:** Live upload requires authenticated session (`Bearer` token); Demo Sample runs anonymously (`POST /api/v1/demo/extract-sample`).
- **Reusable Components:** `DialogContainer` (`5:117`), `ReviewStepHeader` (`5:39`), `SkeletonBlock` (`5:94`), `Button` (`4:65`), `EmptyErrorState` (`5:105`).
- **API Dependencies:** `POST /api/v1/invoices/upload` (`10/min` limit) or `POST /api/v1/demo/extract-sample`. `[MVP POLICY]` (`GAP-05`): no `/invoices/{id}/retry-extraction` endpoint; client holds uploaded `File` in modal state to retry upload cleanly.
- **States:** (1) Extracting (`Uploading` -> `Validating container <= 5MB` -> `Gemini JSON schema parse` -> `Deterministic validation`); (2) Failure (`422` validation error, `429 RATE_LIMITED`, `502`/timeout) with actionable retry preserving selected file; (3) Success auto-navigates to `/invoices/:id` (`S-04`) carrying ephemeral `sessionFileCache` `ObjectURL`.
- **Acceptance Criteria:** Displays Render cold-start hint after `> 2500ms`; cancels or cleans up cleanly on modal close without losing user file selection on transient error.

### `S-04b` — Near-Duplicate Flagged State ([Figma 9:275](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-275))
- **Route / Context:** State inside `S-04` (`/invoices/:id`, `740×396` panel) when `duplicate_status === "potential_duplicate"` (surfacing `duplicate_details` signals: `near_duplicate`, `vendor_invoice_number_duplicate`, or `exact_file_duplicate`).
- **Auth Scope:** Both User Workspace (`Bearer`) and Public Demo (`DemoSandboxStore`).
- **Reusable Components:** `DuplicateBadge` (`4:135`), `DuplicateAlertCard` (`5:14`), `Button` (`4:65`).
- **API Dependencies:** `GET /api/v1/invoices/{id}`, `POST /api/v1/invoices/{id}/approve` (`M-02` override flow).
- **Acceptance Criteria:** Surfaces matched invoice ID, vendor, and `±3` days / file hash signal clearly; blocks 1-click approve and routes approval CTA to `M-02 Duplicate Override Confirmation`.

### `S-04c` — Historical Record (No Stored File) ([Figma 9:288](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-288))
- **Route / Context:** Left-pane preview state inside `S-04` (`/invoices/:id`, `740×254`) when `persisted_original_file=false` and no in-memory `File` exists in `sessionFileCache`.
- **Auth Scope:** Authenticated User Workspace (or seeded Demo asset `404` fallback `[DEMO NUANCE]` `GAP-08`).
- **Reusable Components:** `EmptyErrorState` (`5:105`), `Button` (`4:65`).
- **API Dependencies:** None for binary retrieval (`GET /api/v1/invoices/{id}/document` intentionally returns `501 DOCUMENT_PERSISTENCE_DISABLED` under `[MVP POLICY]` `GAP-05`).
- **Acceptance Criteria:** Clearly communicates zero-storage security policy (no misleading broken-image icon) and offers optional client-only **"Attach local file for side-by-side preview"** rendered via `URL.createObjectURL` and revoked on unmount.

### `S-04d` — Approved Terminal State ([Figma 9:296](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-296))
- **Route / Context:** Immutable workbench banner & locked form state (`740×239`) inside `S-04` when `status === "approved"`.
- **Auth Scope:** Authenticated User Workspace (`user_id` isolated) or Demo Sandbox (`sessionStorage`).
- **Reusable Components:** `StatusBadge` (`4:121`), `ValidationAlert` (`5:13`), `Button` (`4:65`).
- **API Dependencies:** `GET /api/v1/invoices/{id}`, `GET /api/v1/invoices/{id}/audit-events` (`PATCH` disabled client-side and rejected server-side with `409 Conflict`).
- **Acceptance Criteria:** Disables header/line-item inputs, hides Approve/Reject mutation triggers, displays approval timestamp/reason, and shows CSV export shortcut.

### `S-04e` — Corrected & Validated Ready State ([Figma 20:284](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=20-284))
- **Route / Context:** Workbench confirmation banner (`680×371`) inside `S-04` after user edits trigger `PATCH /invoices/{id}` + `POST /invoices/{id}/validate` resulting in `validation_status === "valid"`.
- **Auth Scope:** Authenticated User Workspace or Demo Sandbox.
- **Reusable Components:** `ValidationBadge` (`4:128`), `ValidationAlert` (`5:13`), `LineItemRow` (`5:88`), `Button` (`4:65`).
- **API Dependencies:** `PATCH /api/v1/invoices/{id}`, `POST /api/v1/invoices/{id}/validate`, `POST /api/v1/invoices/{id}/approve`.
- **Acceptance Criteria:** All blocking error codes (`MISSING_REQUIRED_FIELD`..`TOTAL_MISMATCH`) clear; Approve button transitions from disabled/warning to enabled primary Emerald action.

### `S-04f` — Failed Extraction Recovery, Audit Diff & Raw AI JSON ([Figma 20:321](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=20-321))
- **Route / Context:** Tab/panel views (`840×318`) inside `S-04` for `status === "failed"` invoices, per-invoice audit diffs (`AuditEvent`), and read-only `raw_extraction_json` inspection.
- **Auth Scope:** Authenticated User Workspace or Demo Sandbox.
- **Reusable Components:** `ValidationAlert` (`5:13`), `StatusBadge` (`4:121`), `SkeletonBlock` (`5:94`).
- **API Dependencies:** `GET /api/v1/invoices/{id}`, `GET /api/v1/invoices/{id}/audit-events`.
- **Acceptance Criteria:** Renders safe sanitized `failure_reason` when `status === "failed"`, displays chronological field before/after audit diffs without leaking secrets, and formats `raw_extraction_json` inside a scrollable monospace panel.

### `S-04g` — Rejected Immutable Terminal State ([Figma 20:308](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=20-308))
- **Route / Context:** Terminal crimson banner & locked form state (`680×253`) inside `S-04` when `status === "rejected"`.
- **Auth Scope:** Authenticated User Workspace or Demo Sandbox.
- **Reusable Components:** `StatusBadge` (`4:121`), `ValidationAlert` (`5:13`).
- **API Dependencies:** `POST /api/v1/invoices/{id}/reject`, `GET /api/v1/invoices/{id}/audit-events` (`PATCH -> 409 Conflict`).
- **Acceptance Criteria:** Displays mandatory rejection reason (`>= 5` chars), timestamps decision, and permanently locks editable inputs.

### `M-01` — Session Timeout & Re-Auth Prompt ([Figma 9:235](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=9-235))
- **Route / Context:** Global modal (`480×246`) triggered when `POST /api/v1/auth/refresh` fails (`401 AUTH_TOKEN_INVALID` / `AUTH_REFRESH_REUSE_DETECTED`) during an active workspace session.
- **Auth Scope:** Triggered on authenticated session expiry; clears in-memory PyJWT and user state.
- **Reusable Components:** `DialogContainer` (`5:117`), `Button` (`4:65`).
- **API Dependencies:** `POST /api/v1/auth/refresh`.
- **Acceptance Criteria:** Offers clear primary CTA **"Sign In Again"** (`/login?next=...`) and secondary option **"Continue in Public Demo Mode"** (`/`), never leaving stale private workspace data rendered behind the dialog.

### `R-01`–`R-06` — Responsive Tablet (`768px`) & Mobile (`390px`) Viewports
- **`R-01` Tablet Review Workbench (`768×1024`, `/invoices/:id`, [Figma 8:108](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-108)):** Collapses sidebar to drawer trigger, renders document preview panel above/alongside structured invoice fields with sticky action header.
- **`R-02` Mobile Review Workbench (`390×844`, `/invoices/:id`, [Figma 8:171](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-171)):** Segmented view tabs (`Fields` / `Document` / `Audit`) preserving full validation banner readability and sticky bottom decision bar inside `390px` width without horizontal overflow.
- **`R-03` Mobile Invoice History Queue (`390×844`, `/invoices`, [Figma 8:206](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-206)):** Replaces dense desktop table rows with stacked `InvoiceCard` (`5:53`) items showing vendor, tabular total, status/validation/duplicate badges, and filter/export sheet triggers.
- **`R-04` Mobile Executive Dashboard (`390×844`, `/`, [Figma 8:245](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=8-245)):** Single-column `KpiCard` (`5:40`) stack, responsive Recharts container, priority pending invoice list, and top mobile navigation bar with Demo/Workspace mode indicator.
- **`R-05` Mobile Sign In & Register (`390×844`, `/login` & `/register`, [Figma 30:486](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-486)):** Centered single-column form card (`20px` side padding) with `Stream Fold` lockup, password policy guidance, and zero clipping across `390px` viewport.
- **`R-06` Mobile Profile & Change Password (`390×844`, `/settings/profile`, [Figma 30:512](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7?node-id=30-512)):** Stacked profile info, Change Password form, and "Sign Out All Devices" danger section requiring authenticated user session.
