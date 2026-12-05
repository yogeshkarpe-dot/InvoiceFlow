# Test Plan — InvoiceFlow AI

**Version:** 1.0  
**Related Docs:** [PRD.md](PRD.md) | [API_CONTRACT.md](API_CONTRACT.md) | [SECURITY.md](SECURITY.md) | [TASKS.md](TASKS.md)

---

## 1. Testing Strategy (3-Day High-ROI Focus)

With a 3-day build budget, testing prioritizes **zero-flake unit and integration tests on the highest-risk accounting, security, and state-machine invariants**, paired with focused frontend tests and a structured manual end-to-end QA pass against real Neon + Gemini before Day 3 release.

| Layer | Tools | Scope & Mocking Policy |
| :--- | :--- | :--- |
| **Backend Unit Tests** | `pytest` | Pure Python `Decimal` validation, duplicate matching, file magic-byte check, CSV sanitization, `Argon2id` (`19 MiB, t=2, p=1`) password hash/verify, password policy, PyJWT (`HS256`) claims/`token_version` verify (no DB or network) |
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
5. **Workspace Isolation:** Demo records (`is_demo = true, user_id IS NULL`) never trigger duplicate flags on any user's workspace (`is_demo = false, user_id = user_a`), and User A's invoices/vendors never trigger duplicate flags in User B's workspace.

### 2.3 Security, Auth Primitives & Export Utilities (`tests/unit/test_security_and_csv.py`)
1. **Magic-Byte Verification:** Valid `%PDF-`, PNG, and JPEG pass; `.exe` renamed `.pdf`, SVG renamed `.png`, WEBP, or 0-byte files are rejected (`415 UNSUPPORTED_MEDIA_TYPE` / `422 VALIDATION_ERROR`).
2. **Size Cap:** `5,242,880` bytes passes; `5,242,881` bytes raises `413`.
3. **CSV Injection Neutralization:** Values starting with `=cmd|...`, `+SUM()`, `-1+1`, `@SUM`, `\t=1`, `\r=1` are prefixed with `'`; normal strings untouched.
4. **Password Hashing & Token Security:**
   - OWASP `Argon2id` (`argon2-cffi`, `memory_cost=19456`, `time_cost=2`, `parallelism=1`) produces distinct hashes per call for identical passwords and verifies in constant time.
   - Password policy rejects `< 8` chars, `> 128` chars, missing letter, or missing digit.
   - PyJWT (`HS256`) round-trips `{ typ, sub, tv, jti, iss, aud, iat, nbf, exp }`; algorithm confusion, tampered signature, wrong `iss`/`aud`, expired token, or mismatched `token_version` fails verification cleanly.
   - SHA-256 refresh/reset token digests are deterministic hex64 without leaking raw secret strings.

---

## 3. Backend API Integration Test Matrix (`tests/integration/`)

1. **User Registration, Login, Refresh Rotation & Logout (`tests/test_auth_and_isolation_pg.py`):**
   - `GET /api/v1/auth/session` returns `{ authenticated: false, mode: "demo", user: null }` unauthenticated.
   - `POST /api/v1/auth/register` normalizes mixed-case email, rejects duplicate email with `409 EMAIL_ALREADY_REGISTERED`, enforces password policy (`422`), stores `Argon2id` hash (never plaintext), logs `auth.registered`, sets `HttpOnly` refresh cookie + CSRF cookie, and returns short-lived PyJWT `access_token` (no refresh token in JSON body).
   - `POST /api/v1/auth/login` rejects bad password, missing email, or inactive user (including legacy archive) with uniform `401 INVALID_CREDENTIALS`; valid credentials return `200` + `HttpOnly` rotating cookie pair + `/auth/session` `{ authenticated: true, mode: "user" }`.
   - `POST /api/v1/auth/refresh` enforces `Origin`/`Referer` + Double-Submit `X-CSRF-Token` checks (`403`), atomically row-locks (`FOR UPDATE`) and rotates the cookie token; **concurrent or sequential replay triggers durable family revocation BEFORE returning `401 AUTH_REFRESH_REUSE_DETECTED`** (locking out even the race winner's token).
   - `POST /api/v1/auth/logout` revokes submitted refresh cookie (and `revoke_all=true` bumps `token_version` + invalidates existing access tokens immediately) and clears cookies.
2. **Profile, Change Password & Password Reset (`tests/test_auth_api.py`):**
   - `GET / PATCH /api/v1/auth/profile` updates `full_name` (`email` immutable in MVP) and records `auth.profile_updated` audit event.
   - `POST /api/v1/auth/change-password` rejects wrong `current_password` (`401`), rejects matching password (`422`), bumps `token_version`, invalidates prior access & refresh tokens from other sessions immediately, and returns a fresh session token pair.
   - `POST /api/v1/auth/forgot-password` returns identical `200 OK` message for existing & non-existing emails (anti-enumeration) without returning reset tokens in the HTTP payload.
   - `POST /api/v1/auth/reset-password` validates single-use unexpired token via dev/test outbox, updates password hash, increments `token_version`, revokes all active refresh tokens, rejects second use of same reset token (`400 INVALID_OR_EXPIRED_RESET_TOKEN`), and enables login only with the new password.
3. **Strict User-Level & Demo Workspace Isolation (`tests/test_workspace_isolation.py`):**
   - Unauthenticated calls to `/api/v1/invoices/*`, `/api/v1/dashboard/summary`, `/api/v1/audit-events`, `/api/v1/auth/profile`, and `/api/v1/auth/change-password` return `401 AUTH_REQUIRED`.
   - Public Demo routes (`/api/v1/demo/invoices`, `/api/v1/demo/dashboard/summary`, `/api/v1/demo/extract-sample`, `/api/v1/demo/validate-sandbox`, `/api/v1/demo/audit-events`) return **only** `is_demo = true, user_id IS NULL` rows and never touch live user data or call Gemini.
   - **User A vs. User B Cross-Access Guard:** User B querying dashboard, list, CSV export, audit events, detail (`GET`), edit (`PATCH`), validate, approve, reject, delete, or document on User A's invoice ID receives `404 INVOICE_NOT_FOUND` (zero metadata or error differentiation) and User B never sees User A's vendor records or duplicate flags.
   - Same `vendor + invoice_number` and identical `file_sha256` can exist independently in User A's workspace, User B's workspace, and the Public Demo workspace without colliding (`uq_invoices_user_vendor_invnum`), while colliding cleanly within a single user's workspace.
4. **Upload → Extract → Review → Approve Lifecycle (Authenticated User):**
   - Upload valid PDF with mocked Gemini extraction → `201`, `user_id` set, `is_demo=false`, status `needs_review`, `vendors` row scoped to `user_id`, `invoice_line_items` saved, `persisted_original_file=false` (MVP policy), `audit_events` (`uploaded`, `extracted`, `validated`) recorded.
   - `PATCH` updates line item and recalculates validation + writes `invoice.updated` diff in `audit_events`.
   - `POST /approve` succeeds (and second `POST /approve` is idempotent) → status `approved`, `reviewed_at` & `reviewed_by` populated.
   - Subsequent `PATCH` or `DELETE` on `approved` invoice → `409 CONFLICT`.
5. **Workflow Guardrails, Failed Extraction & Search/CSV:**
   - `POST /approve` on `validation_status = "failed"` → `409 VALIDATION_GATE_FAILED`.
   - `POST /approve` on `duplicate_status = "potential_duplicate"` without `confirm_duplicate_override=true` + reason → `409 DUPLICATE_OVERRIDE_REQUIRED`.
   - `POST /approve` with `confirm_duplicate_override=true` + valid reason → `200`, `approved`.
   - `POST /reject` with short/empty reason → `422`; with valid reason → `200`, `rejected`.
   - Search `q` matches vendor name and line-item description safely via parameterized `ILIKE` (adversarial inputs like `' OR 1=1 --`, `%`, `_` do not break query or inject SQL), strictly scoped to `current_user.id`.
   - `/invoices/export.csv` (`summary` and `line_items`) neutralizes `CWE-1236` payloads and exports only caller's invoices.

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
  - Verify registration, login, silent token refresh, profile update, change password, logout -> return cleanly to Public Demo Mode.
  - Sign in as **User A** and upload one real PDF (`application/pdf`) + one PNG/JPEG (`image/png` / `image/jpeg`); sign in as **User B** in a separate private window and confirm zero cross-visibility of User A's invoices, vendors, or audit logs.
  - Re-upload the same PDF to verify **Duplicate Detection** triggers and test both **Reject** and **Override + Approve**.
- [ ] Export CSV in both `summary` and `line_items` modes and open in Excel/LibreOffice/Google Sheets to confirm columns, decimals, and clean formatting.
- [ ] Check mobile viewport (`375px`) and desktop (`1440px`) for zero clipped tables or broken split-pane layouts.
