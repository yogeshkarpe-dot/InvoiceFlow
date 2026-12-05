# User Flows & State Machine — InvoiceFlow AI

**Version:** 1.0  
**Related Docs:** [PRD.md](PRD.md) | [API_CONTRACT.md](API_CONTRACT.md) | [ARCHITECTURE.md](ARCHITECTURE.md)

---

## 1. Invoice Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> uploaded : File accepted (<=5MB, valid magic bytes)
    uploaded --> extracting : Begin Gemini JSON extraction
    extracting --> needs_review : Structured JSON + Validation + Duplicate check complete
    extracting --> failed : Gemini timeout / 429 / invalid response

    failed --> extracting : Operator clicks Retry Extraction
    failed --> needs_review : Operator manually fills fields & saves
    failed --> rejected : Operator rejects unreadable doc (reason required)

    needs_review --> needs_review : Operator edits fields / line items & re-validates
    needs_review --> approved : Operator approves (validation != failed; dup override if flagged)
    needs_review --> rejected : Operator rejects (reason >= 5 chars required)

    approved --> [*] : Terminal / Immutable
    rejected --> [*] : Terminal / Immutable
```

---

## 2. Flow 1: First-Time Visitor & Render Cold-Start Recovery

**Actor:** Public Portfolio Evaluator or Client  
**Goal:** Land on the live URL and explore the application smoothly even when Render Free Tier is asleep.

1. Visitor opens the Cloudflare Pages URL (`https://invoiceflow.pages.dev`).
2. Frontend loads immediately from Cloudflare's edge CDN and fires `GET /api/v1/health` + `GET /api/v1/dashboard/summary` in the background.
3. If the backend responds in `< 2.5 s`, the dashboard renders immediately in **Public Demo Mode** with the `"Public Demo Mode — Synthetic Invoices"` pill.
4. If the Render Free instance is sleeping (`> 2.5 s` pending), the header displays a subtle, non-blocking banner:
   `"Waking free-tier backend (~30–60s cold start)... Synthetic dashboard will load automatically."`
5. Once `/health` returns `200 OK`, the dashboard populates KPI cards, Monthly Spend chart, Status Breakdown, Top Vendors, and Attention Queue.

---

## 3. Flow 2: Public Demo Interactive Sandbox (No Login Required)

**Actor:** Public Demo Visitor  
**Goal:** Experience AI extraction, deterministic math detection, editing, approval/rejection, and CSV export safely without consuming Gemini quota or mutating Neon.

1. Visitor clicks **Upload / Try Sample** in the top bar.
2. Because visitor is unauthenticated, the modal highlights **Try Synthetic Sample Invoice** (documented synthetic fixtures: *Northstar Clean*, *Cascade Supply EUR*, *Metro Multipage*, *Apex Missing Tax*) while noting that custom uploads require Operator Sign-In.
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

## 4. Flow 3: Operator Sign-In & Live PDF/Image Upload

**Actor:** Bookkeeper / Operator  
**Goal:** Upload a real vendor PDF or photo and persist extracted accounting data.

1. Operator clicks **Operator Sign In** in the header and enters `OPERATOR_PASSCODE`.
2. Frontend calls `POST /api/v1/auth/login`. Backend verifies passcode in constant time and returns a short-lived Bearer token; frontend stores it in `sessionStorage`, switches badge to **Operator Workspace**, and reloads live data (`is_demo = false`).
3. Operator opens **Upload Invoice** and drags in `northstar_nov_2026.pdf` (`320 KB`, `<= 5` pages).
4. Client verifies extension + `<= 5 MB` size and submits `POST /api/v1/invoices/upload`.
5. Backend validates size, magic bytes + container structure, and PDF page count (`<= 5`), computes SHA-256, calls Google Gemini `generate_content` with `Part.from_bytes` + `GeminiWireInvoiceSchema`, validates with Pydantic `ExtractedInvoiceData`, and commits `Vendor`, `Invoice`, `InvoiceLineItem[]`, and `AuditEvent[]` in one transaction without storing raw file bytes.
6. Frontend redirects straight to `/invoices/:id` (Split-Screen Review Workbench).

---

## 5. Flow 4: Resolving a Math Mismatch in Human Review

**Actor:** Operator  
**Trigger:** Extraction completed with `validation_status = "failed"` (e.g., Gemini misread `"8"` as `"3"` on a line item quantity, or vendor PDF subtotal didn't add up).

1. Operator inspects the source PDF on the left pane and spots `Qty = 8`, whereas extracted form shows `Qty = 3`.
2. Validation Summary highlights `LINE_MATH_MISMATCH` (`expected 800.00` vs `actual 300.00`) and `SUBTOTAL_MISMATCH`.
3. Operator updates `quantity` to `8.0000` and clicks **Auto-Calculate Line / Totals** (or edits `line_total` to `800.00`), then clicks **Save Changes**.
4. Frontend sends `PATCH /api/v1/invoices/{id}` with updated header + `line_items`.
5. Backend computes field-level before/after diff, re-runs deterministic `Decimal` validation, updates `validation_status = "passed"`, logs `invoice.updated` + `invoice.validated`, and returns updated `InvoiceDetail`.
6. Operator clicks **Approve Invoice** → `POST /api/v1/invoices/{id}/approve` → invoice locks as `approved` and appears in Approved Spend KPIs.

---

## 6. Flow 5: Duplicate Invoice Handling (Override vs. Reject)

**Actor:** Operator  
**Trigger:** New invoice matches an existing invoice via `exact_file_duplicate`, `vendor_invoice_number_duplicate`, or `near_duplicate` (`same vendor + exact total + ±3 days`).

1. Split-screen review displays an amber **Potential Duplicate Detected** banner linking directly to the matched invoice (`View Matched Invoice` opens comparison in a new tab or side link).
2. **Branch A — Genuine Duplicate Billing:**
   - Operator clicks **Reject Invoice**, enters `"Duplicate submission of INV-2026-1042 already approved on Nov 16"`, and confirms (`POST /api/v1/invoices/{id}/reject`).
   - Status becomes `rejected` (terminal); future uploads will ignore rejected invoices for exact-file blocking while keeping audit history intact.
3. **Branch B — Legitimate Re-Issued / Separate Milestone Invoice:**
   - Operator confirms the two bills are distinct, clicks **Approve Invoice**.
   - UI prompts for duplicate override confirmation (`confirm_duplicate_override: true` + `duplicate_override_reason`), records the override in `review_notes` and `audit_events`, and marks `approved`.

---

## 7. Flow 6: Extraction Failure & Recovery

**Actor:** Operator  
**Trigger:** Gemini API hits a transient `429`/`503` rate limit or unreadable scan.

1. Upload saves the binary file in `invoice_documents` with `status = "failed"` and `extraction_error` message.
2. UI shows the document viewer on the left and a clear error card with two actions:
   - **Retry AI Extraction** (`POST /api/v1/invoices/{id}/retry-extraction`) — re-runs Gemini on stored bytes without re-uploading.
   - **Enter Fields Manually** — allows filling header/line items and saving (`PATCH`), transitioning `failed` → `needs_review`.
   - **Reject / Delete Draft** — discards bad scan cleanly.

---

## 8. Flow 7: Invoice History Search & Accounting CSV Export

**Actor:** Bookkeeper / Demo Visitor  
**Goal:** Locate specific invoices and export clean records to Excel/QuickBooks/Xero.

1. User navigates to **Invoices** (`/invoices`).
2. User enters `"Northstar"` in search `q`, filters `status = approved`, `date_from = 2026-10-01`, `date_to = 2026-11-30`.
3. Table updates via `GET /api/v1/invoices?...`.
4. User clicks **Export CSV** and selects **Summary (1 row per invoice)** or **Line Items (1 row per item)**.
5. Browser downloads `invoiceflow-export-YYYYMMDD.csv` with formula-injection neutralization applied to all text fields.
