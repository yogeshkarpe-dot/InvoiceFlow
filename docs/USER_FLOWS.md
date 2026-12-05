# User Flows & State Machine — InvoiceFlow AI

**Version:** 1.1 (Updated for Authentication MVP Extension)  
**Related Docs:** [PRD.md](PRD.md) | [API_CONTRACT.md](API_CONTRACT.md) | [ARCHITECTURE.md](ARCHITECTURE.md) | [USER-FLOWS.md](USER-FLOWS.md)

---

## 1. Invoice Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> uploaded : File accepted (<=5MB, valid magic bytes)
    uploaded --> extracting : Begin Gemini JSON extraction
    extracting --> needs_review : Structured JSON + Validation + Duplicate check complete
    extracting --> failed : Gemini timeout / 429 / invalid response

    failed --> extracting : User clicks Retry Extraction
    failed --> needs_review : User manually fills fields & saves
    failed --> rejected : User rejects unreadable doc (reason required)

    needs_review --> needs_review : User edits fields / line items & re-validates
    needs_review --> approved : User approves (validation != failed; dup override if flagged)
    needs_review --> rejected : User rejects (reason >= 5 chars required)

    approved --> [*] : Terminal / Immutable
    rejected --> [*] : Terminal / Immutable
```

---

## 2. Flow 1: First-Time Visitor & Render Cold-Start Recovery

**Actor:** Public Portfolio Evaluator or Client  
**Goal:** Land on the live URL and explore the application smoothly even when Render Free Tier is asleep.

1. Visitor opens the Cloudflare Pages URL (`https://invoiceflow.pages.dev`).
2. Frontend loads immediately from Cloudflare's edge CDN and fires `GET /api/v1/health`, `GET /api/v1/auth/session`, and `GET /api/v1/demo/dashboard/summary` in the background.
3. If the backend responds in `< 2.5 s`, the dashboard renders immediately in **Public Demo Mode** with the `"Public Demo Mode — Synthetic Invoices"` pill.
4. If the Render Free instance is sleeping (`> 2.5 s` pending), the header displays a subtle, non-blocking banner:
   `"Waking free-tier backend (~30–60s cold start)... Synthetic dashboard will load automatically."`
5. Once `/health` returns `200 OK`, the dashboard populates KPI cards, Monthly Spend chart, Status Breakdown, Top Vendors, and Attention Queue.

---

## 3. Flow 2: Public Demo Interactive Sandbox (No Login Required)

**Actor:** Public Demo Visitor  
**Goal:** Experience AI extraction, deterministic math detection, editing, approval/rejection, and CSV export safely without consuming Gemini quota or mutating Neon.

1. Visitor clicks **Upload / Try Sample** in the top bar.
2. Because visitor is unauthenticated, the modal highlights **Try Synthetic Sample Invoice** (documented synthetic fixtures: *Northstar Clean*, *Cascade Supply EUR*, *Metro Multipage*, *Apex Missing Tax*) while noting that custom uploads require signing in or registering a private account.
3. Visitor clicks **Apex Missing Tax** (or **Cascade Supply EUR**).
4. Frontend calls `POST /api/v1/demo/extract-sample` with `{ "sample_key": "apex-missing-tax" }`.
5. Backend invokes `DemoExtractionProvider` (documented synthetic fixture output, zero Gemini calls), ready for deterministic validation and duplicate checks in the visitor's browser `sessionStorage` Demo Sandbox.
6. Frontend saves the sample invoice into the visitor's browser `sessionStorage` Demo Sandbox and navigates to `/invoices/:id`.
7. In the Split-Screen Review Workbench:
   - Left pane renders the synthetic PDF/PNG from `/api/v1/demo/assets/...`.
   - Right pane shows the **Validation Failed** banner (`Expected $1,440.00, found $1,390.00`).
   - Notice the **Approve** button is disabled with tooltip `"Fix validation errors before approving"`.
8. Visitor edits the mistaken line item quantity/unit price, clicks **Validate / Save Changes** (calling `POST /api/v1/demo/validate-sandbox`), sees validation flip to **Passed**, and clicks **Approve**.
9. The sandbox invoice transitions to `approved`, appends synthetic audit events locally, and updates Dashboard KPIs and CSV Export.
10. Clicking **Reset Demo** clears `sessionStorage` overrides and restores the original seeded dataset.

---

## 4. Flow 3: Registration, Sign-In, Token Rotation, Profile/Password Management & Live Upload

**Actor:** Bookkeeper / Authenticated User  
**Goal:** Create or sign into an isolated workspace, maintain credentials securely, and upload real vendor PDFs/images.

### 4.1 Registration & Login (`/register`, `/login`)
1. Visitor clicks **Sign In / Register** in the header and chooses **Create Account** (`/register`) or **Sign In** (`/login`).
2. `POST /api/v1/auth/register` validates `full_name`, normalizes lowercase `email` (`409` if taken), enforces password policy (`>= 8` chars, letter + digit), hashes via OWASP `Argon2id` (`19 MiB, t=2, p=1`), and opens a clean empty workspace (`is_demo = false AND user_id = current_user.id`).
3. `POST /api/v1/auth/login` verifies credentials in constant time and issues a **PyJWT (`HS256`)** Bearer **access token** (`15 min` TTL, bound to `users.token_version`, held strictly in frontend memory—never `localStorage`/`sessionStorage`) plus an opaque SHA-256 hashed **refresh token** (`7 days` TTL) set strictly in an `HttpOnly; SameSite=Lax; Secure` cookie (`Path=/api/v1/auth`) paired with a readable CSRF cookie (`invoiceflow_csrf_token`).
4. While working, expired access tokens or page reloads trigger a single-flight silent `POST /api/v1/auth/refresh` rotation (enforcing `Origin`/`Referer` + `X-CSRF-Token`); refresh token replay durably revokes the token family (`401 AUTH_REFRESH_REUSE_DETECTED`).

### 4.2 Profile, Change Password & Password Reset (`/settings/profile`, `/forgot-password`, `/reset-password`)
1. On `/settings/profile`, authenticated users update `full_name` (`PATCH /api/v1/auth/profile`) or change password (`POST /api/v1/auth/change-password`), which increments `token_version`, revokes all prior refresh tokens, rotates active session tokens cleanly, and emits an `auth.password_changed` audit event.
2. Users who forget their password submit `POST /api/v1/auth/forgot-password` (receiving a uniform anti-enumeration `200 OK` notice; reset URL anchored to `TRUSTED_FRONTEND_BASE_URL`) and complete recovery on `/reset-password?token=...` (`POST /api/v1/auth/reset-password`), revoking all existing refresh tokens across devices.
3. Clicking **Sign Out** calls `POST /api/v1/auth/logout` (supporting `revoke_all: true`), revokes & clears `HttpOnly`/CSRF cookies, clears the in-memory access token, and returns the visitor cleanly to Public Demo Mode.

### 4.3 Live PDF / Image Upload Extraction (`/invoices/upload`)
1. Authenticated user opens **Upload Invoice** and drags in `northstar_nov_2026.pdf` (`320 KB`, `<= 5` pages).
2. Client verifies extension + `<= 5 MB` size and submits `POST /api/v1/invoices/upload` with `Authorization: Bearer <access_token>`.
3. Backend validates size, magic bytes + container structure, and PDF page count (`<= 5`), computes SHA-256, calls Google Gemini `generate_content` with `Part.from_bytes` + `GeminiWireInvoiceSchema`, validates with Pydantic `ExtractedInvoiceData`, and commits `Vendor`, `Invoice`, `InvoiceLineItem[]`, and `AuditEvent[]` scoped strictly to `user_id` without storing raw file bytes (`persisted_original_file = false`).
4. Frontend preserves the session `ObjectURL` preview in router state and redirects to `/invoices/:id` (Split-Screen Review Workbench).

---

## 5. Flow 4: Resolving a Math Mismatch in Human Review

**Actor:** Authenticated User  
**Trigger:** Extraction completed with `validation_status = "failed"` (e.g., Gemini misread `"8"` as `"3"` on a line item quantity, or vendor PDF subtotal didn't add up).

1. User inspects the source PDF on the left pane (or attaches a local reference file if viewing in a new session where raw bytes are omitted per MVP policy) and spots `Qty = 8`, whereas extracted form shows `Qty = 3`.
2. Validation Summary highlights `LINE_MATH_MISMATCH` (`expected 800.00` vs `actual 300.00`) and `SUBTOTAL_MISMATCH`.
3. User updates `quantity` to `8.0000` and clicks **Auto-Calculate Line / Totals** (or edits `line_total` to `800.00`), then clicks **Save Changes**.
4. Frontend sends `PATCH /api/v1/invoices/{id}` with updated header + `line_items` (workspace-scoped to `user_id`).
5. Backend computes field-level before/after diff, re-runs deterministic `Decimal` validation, updates `validation_status = "passed"`, logs `invoice.updated` + `invoice.validated`, and returns updated `InvoiceDetail`.
6. User clicks **Approve Invoice** → `POST /api/v1/invoices/{id}/approve` → invoice locks as `approved` and appears in Approved Spend KPIs.

---

## 6. Flow 5: Duplicate Invoice Handling (Override vs. Reject)

**Actor:** Authenticated User  
**Trigger:** New invoice matches an existing invoice inside the caller's isolated workspace (`is_demo = false AND user_id = current_user.id`) via `exact_file_duplicate`, `vendor_invoice_number_duplicate`, or `near_duplicate` (`same vendor + exact total + ±3 days`).

1. Split-screen review displays an amber **Potential Duplicate Detected** banner linking directly to the matched invoice (`View Matched Invoice` opens comparison in a new tab or side link).
2. **Branch A — Genuine Duplicate Billing:**
   - User clicks **Reject Invoice**, enters `"Duplicate submission of INV-2026-1042 already approved on Nov 16"`, and confirms (`POST /api/v1/invoices/{id}/reject`).
   - Status becomes `rejected` (terminal); future uploads will ignore rejected invoices for exact-file blocking while keeping audit history intact.
3. **Branch B — Legitimate Re-Issued / Separate Milestone Invoice:**
   - User confirms the two bills are distinct, clicks **Approve Invoice**.
   - UI prompts for duplicate override confirmation (`confirm_duplicate_override: true` + `duplicate_override_reason`), records the override in `review_notes` and `audit_events`, and marks `approved`.

---

## 7. Flow 6: Extraction Failure & Recovery

**Actor:** Authenticated User  
**Trigger:** Gemini API hits a transient `429`/`503` rate limit or unreadable scan.

1. Unsuccessful live upload returns structured error guidance (`429`/`504`/`422`) allowing immediate **Retry** with the in-browser file, OR an invoice saved in `failed` status shows:
   - **Re-upload / Retry** guidance (`POST /api/v1/invoices/{id}/retry-extraction` when stored bytes exist or clean re-upload in MVP since `persisted_original_file = false`).
   - **Enter Fields Manually** — allows filling header/line items and saving (`PATCH`), transitioning `failed` → `needs_review`.
   - **Reject / Delete Draft** — discards bad scan cleanly.

---

## 8. Flow 7: Invoice History Search & Accounting CSV Export

**Actor:** Bookkeeper / Demo Visitor  
**Goal:** Locate specific invoices inside the caller's authorized workspace and export clean records to Excel/QuickBooks/Xero.

1. User navigates to **Invoices** (`/invoices`).
2. User enters `"Northstar"` in search `q`, filters `status = approved`, `date_from = 2026-10-01`, `date_to = 2026-11-30`.
3. Table updates via `GET /api/v1/invoices?...` (authenticated private workspace) or `/api/v1/demo/invoices?...` + `sessionStorage` (Public Demo Mode).
4. User clicks **Export CSV** and selects **Summary (1 row per invoice)** or **Line Items (1 row per item)**.
5. Browser downloads `invoiceflow-export-YYYYMMDD.csv` with formula-injection neutralization applied to all text fields.
