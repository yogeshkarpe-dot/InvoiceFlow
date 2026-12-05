# Test Plan — InvoiceFlow AI

**Version:** 1.0  
**Related Docs:** [PRD.md](PRD.md) | [API_CONTRACT.md](API_CONTRACT.md) | [SECURITY.md](SECURITY.md) | [TASKS.md](TASKS.md)

---

## 1. Testing Strategy (3-Day High-ROI Focus)

With a 3-day build budget, testing prioritizes **zero-flake unit and integration tests on the highest-risk accounting, security, and state-machine invariants**, paired with focused frontend tests and a structured manual end-to-end QA pass against real Neon + Gemini before Day 3 release.

| Layer | Tools | Scope & Mocking Policy |
| :--- | :--- | :--- |
| **Backend Unit Tests** | `pytest` | Pure Python `Decimal` validation, duplicate matching, file magic-byte check, CSV sanitization, HMAC token sign/verify (no DB or network) |
| **Backend API Integration Tests** | `pytest` + FastAPI `TestClient` | Full HTTP endpoints against isolated test DB; `gemini_extractor` mocked with deterministic fixture payloads |
| **Frontend Checks & Component Tests** | `tsc --noEmit`, `npm run build`, `Vitest` + React Testing Library | Type safety, line-item math editor, validation alert rendering, demo sandbox reset, CSV export sanitization |
| **Live E2E Smoke & Manual QA** | Real browser + real Neon + real Gemini API | End-to-end verification with actual PDF/PNG invoices, Render cold-start wake UX, and responsive layout |

---

## 2. Backend Unit Test Matrix

### 2.1 Deterministic Validation Engine (`tests/unit/test_validation.py`)
1. **Valid Clean Invoice:** Line items sum == subtotal, `subtotal + tax - discount == total`, required fields present → `validation_status = "passed"`, `issues = []`.
2. **Line Item Rounding Tolerance:** `qty=3, unit_price=33.33, line_total=100.00` (diff `0.01 <= 0.02`) → passes! `diff = 0.03` → fails with `LINE_MATH_MISMATCH`.
3. **Subtotal Mismatch:** Sum of lines differs from `subtotal_amount` by `> 0.05` → `failed`, `SUBTOTAL_MISMATCH` with exact `expected`, `actual`, `difference`.
4. **Total Reconciliation Mismatch:** `subtotal + tax - discount` differs from `total_amount` by `> 0.05` → `failed`, `TOTAL_MISMATCH`.
5. **Missing Required Fields:** Missing `vendor_name`, `invoice_number`, `invoice_date`, `currency`, or `total_amount` → `failed`, `MISSING_REQUIRED_FIELD`.
6. **Null Preservation (No Invented Values):** When Gemini returns `null` for `currency`, `tax_amount`, `discount_amount`, or `due_date`, stored fields remain `NULL` (never overwritten with fabricated defaults), while `validation_status` surfaces missing `currency` (`error`) and treats `NULL` tax/discount as `0.00` during math checks.
6. **Negative Monetary Input:** Negative `total_amount` or `tax_amount` → `failed`, `NEGATIVE_AMOUNT`.
7. **Non-Blocking Warnings:** `due_date < invoice_date` or `line_items = []` or missing `subtotal_amount` → `warning` (does **not** produce `failed`).

### 2.2 Duplicate Detector (`tests/unit/test_duplicate.py`)
1. **Exact File Hash Match:** Identical `file_sha256` against non-rejected invoice → `potential_duplicate`, `exact_file_duplicate` (`high`).
2. **Rejected Invoice Ignored for Exact Hash:** Rejected invoice with identical SHA-256 does **not** block/flag re-upload.
3. **Vendor + Invoice Number Normalization:** `"Acme Corp."` + `"inv-1001"` matches `"ACME CORP"` + `"INV 1001"` → `vendor_invoice_number_duplicate` (`high`).
4. **Near-Duplicate Heuristic:** Same normalized vendor + exact `total_amount` + `invoice_date` within `±3 days` → `near_duplicate` (`medium`). Outside `±3 days` (e.g., 4 days apart with distinct invoice numbers) → `none`.
5. **Demo vs. Live Isolation:** Demo record (`is_demo = true`) never triggers duplicate flag on live upload (`is_demo = false`), and vice versa.

### 2.3 Security & Export Utilities (`tests/unit/test_security_and_csv.py`)
1. **Magic-Byte Verification:** Valid `%PDF-`, PNG, JPEG, WEBP pass; `.exe` renamed `.pdf` or SVG renamed `.png` rejected (`415 UNSUPPORTED_MEDIA_TYPE`), empty 0-byte file rejected (`422 VALIDATION_ERROR`).
2. **Size Cap:** `5,242,880` bytes passes; `5,242,881` bytes raises `413`.
3. **CSV Injection Neutralization:** Values starting with `=cmd|...`, `+SUM()`, `-1+1`, `@SUM`, `\t=1` are prefixed with `'`; normal strings untouched.
4. **Auth Token Verification:** Valid token resolves `operator`; tampered signature, expired token, or missing token fails cleanly.

---

## 3. Backend API Integration Test Matrix (`tests/integration/`)

1. **Auth Flow:**
   - `GET /api/v1/auth/session` returns `{ authenticated: false, mode: "demo" }`.
   - `POST /api/v1/auth/login` with wrong passcode → `401`.
   - `POST /api/v1/auth/login` with valid passcode → `200` + bearer token; `/auth/session` returns `{ authenticated: true, mode: "operator" }`.
2. **Public Demo Isolation:**
   - Unauthenticated `POST /api/v1/invoices/upload` → `401 UNAUTHORIZED`.
   - Unauthenticated `PATCH /api/v1/invoices/{demo_id}` → `401 UNAUTHORIZED`.
   - Unauthenticated `GET /api/v1/invoices` returns **only** `is_demo = true` rows.
   - Unauthenticated `POST /api/v1/demo/extract-sample` returns `200` for valid `sample_key`, `404`/`422` for unknown key, and zero Gemini calls occur.
3. **Upload → Extract → Review → Approve Lifecycle (Operator):**
   - Upload valid PDF with mocked Gemini extraction → `201`, status `needs_review`, `vendors` row created/matched, `invoice_line_items` saved, `invoice_documents` saved, `audit_events` (`uploaded`, `extracted`, `validated`) recorded.
   - Download `GET /api/v1/invoices/{id}/document` returns exact bytes + `nosniff`.
   - `PATCH` updates line item and recalculates validation + writes `invoice.updated` diff in `audit_events`.
   - `POST /approve` succeeds → status `approved`, `reviewed_at` populated.
   - Subsequent `PATCH` or `DELETE` on `approved` invoice → `409 CONFLICT`.
4. **Workflow Guardrails:**
   - `POST /approve` on `validation_status = "failed"` → `409 VALIDATION_GATE_FAILED`.
   - `POST /approve` on `duplicate_status = "potential_duplicate"` without `confirm_duplicate_override=true` + reason → `409 DUPLICATE_OVERRIDE_REQUIRED`.
   - `POST /approve` with `confirm_duplicate_override=true` + valid reason → `200`, `approved`, audit log captures override reason.
   - `POST /reject` with empty reason → `422`; with valid reason → `200`, `rejected`.
5. **Failed Extraction & Retry:**
   - Mocked Gemini raises error during upload → `201` with `status = "failed"`, `invoice_documents` preserved.
   - `POST /retry-extraction` with mocked Gemini succeeding → transitions to `needs_review`.
6. **Search, Filters & CSV Export:**
   - Search `q` matches vendor name and line-item description safely via parameterized `ILIKE` (adversarial inputs like `' OR 1=1 --`, `%`, `_` do not break query or inject SQL).
   - Date, status, validation, amount filters narrow both `/invoices` and `/invoices/export.csv` (`summary` and `line_items` modes).
7. **Storage Quota Guard:**
   - Simulated document storage at `500 MB` threshold rejects new upload with `507 STORAGE_QUOTA_REACHED`.
8. **AI Schema Validation Failure:**
   - Mocked Gemini returning invalid JSON or missing schema structure fails cleanly (`status = "failed"` or `422` without inventing values or leaking stack traces).

---

## 4. Frontend Automated Checks

1. `npx tsc --noEmit` passes with zero errors.
2. `npm run build` produces clean Vite bundle with zero warnings on missing env/types.
3. `Vitest` component/unit suite covering:
   - `formatDecimal` / currency formatting helper.
   - Client CSV formula neutralization helper.
   - Demo Sandbox `sessionStorage` state transitions (edit, validate, approve, reject, reset).
   - `ValidationPanel` rendering pass/warn/fail issue details accurately.
   - Loading, empty, success, and error states on primary views (`DashboardPage`, `InvoicesPage`, `InvoiceReviewPage`).

---

## 5. Manual End-to-End QA Checklist (Before Final Sign-Off)

- [ ] Deploy fresh Neon DB via `alembic upgrade head` and run `python -m app.demo.seed` twice (verify idempotency).
- [ ] Visit deployed Cloudflare Pages URL in an **incognito window**:
  - Verify cold-start banner appears cleanly if Render was sleeping, then clears automatically.
  - Verify all 4 KPI cards and Recharts charts render with synthetic demo data.
  - Run **Try Sample Extraction** on all 3 samples (clean, math-mismatch, duplicate).
  - Edit the math-mismatch sample, fix its math, approve it, verify Dashboard & CSV update, then click **Reset Demo**.
- [ ] Sign in as **Operator** and upload:
  - One real multi-line PDF invoice (`application/pdf`).
  - One smartphone/scanned PNG or JPEG invoice (`image/png` / `image/jpeg`).
  - Re-upload the same PDF to verify **Duplicate Detection** triggers and test both **Reject** and **Override + Approve**.
- [ ] Export CSV in both `summary` and `line_items` modes and open in Excel/LibreOffice/Google Sheets to confirm columns, decimals, and clean formatting.
- [ ] Check mobile viewport (`375px`) and desktop (`1440px`) for zero clipped tables or broken split-pane layouts.
