# UX User Flows — InvoiceFlow AI

**Phase:** 2 — UX Architecture & Interaction Flows  
**Related Docs:** [UX-RESEARCH.md](UX-RESEARCH.md) | [SCREEN-INVENTORY.md](SCREEN-INVENTORY.md) | [API_CONTRACT.md](API_CONTRACT.md)

---

## 1. End-to-End Navigation & Mode Topology

```mermaid
flowchart LR
    Entry["Visitor Lands at /"] --> Health{"GET /api/v1/health\n& /auth/session"}
    Health -->|"> 2.5s"| Wake["Show Cold-Start Wake Banner"] --> Ready
    Health -->|"< 2.5s"| Ready["Ready"]

    Ready --> Demo["Public Demo Mode\n(is_demo = true + Browser Sandbox)"]
    Ready -->|"Operator Sign In\nPOST /auth/login"| Op["Operator Workspace\n(is_demo = false)"]

    Demo -->|"Try Sample"| SampleModal["S-03 Sample Picker\nPOST /demo/extract-sample"]
    Op -->|"Upload PDF/PNG/JPEG"| UploadModal["S-03 Live Upload\nPOST /invoices/upload"]

    SampleModal --> Review["S-04 Split-Screen Review\n/invoices/:id"]
    UploadModal --> Review
    Demo -->|"View History / Dashboard"| Review
    Op -->|"View History / Dashboard"| Review
```

---

## 2. Invoice Lifecycle & Status Transitions (UX View)

```mermaid
stateDiagram-v2
    [*] --> PendingReview : Extraction + Validation + Duplicate Check succeed\n(status = 'needs_review', label = 'Pending Review')
    [*] --> FailedError : File rejected (413/415/422) or AI failure (422/429/504)\n(No partial invoice stored on upload error)

    PendingReview --> PendingReview : Save & Revalidate (PATCH /invoices/:id)\nRe-runs Decimal validation + duplicate check
    PendingReview --> Approved : Approve (POST /invoices/:id/approve)\nRevalidates in lock; requires override if duplicate flagged
    PendingReview --> Rejected : Reject (POST /invoices/:id/reject)\nRequires rejection_reason >= 5 chars

    Approved --> Approved : Repeated Approve request\nIdempotent 200 OK (no duplicate audit event)
    Approved --> [*] : Immutable / Locked
    Rejected --> [*] : Immutable / Locked
```

---

## 3. Core User Journeys

### Journey 1: First-Time Visitor & Render Cold-Start Recovery
1. User opens the app at `/` (`S-01 Dashboard`).
2. Frontend immediately loads app shell and calls `GET /api/v1/health` and `GET /api/v1/auth/session`.
3. If `/health` takes longer than `2.5s`, the top utility bar displays a calm, non-blocking wake indicator: *"Waking free-tier backend (~30–60s cold start)..."* alongside skeleton KPI placeholders.
4. Once `200 OK` arrives, the wake banner clears and the workspace enters **Public Demo Mode** (`"Demo Sandbox · Synthetic Invoices"`).

---

### Journey 2: Public Demo Interactive Sandbox (Sample Extraction → Fix Error → Approve)
1. Visitor clicks **+ Upload / Try Sample** (`S-03`).
2. Upload dropzone shows a lock notice (*"Sign in as Operator to upload custom files"*), while the **Try Synthetic Sample** section displays the 4 fixtures from `GET /api/v1/demo/samples`:
   - `northstar-clean` (clean USD invoice)
   - `cascade-supply-eur` (EUR invoice with omitted `due_date`, `po_number`, `discount_amount` demonstrating `null` preservation)
   - `metro-multipage` (2-page USD electrical invoice)
   - `apex-missing-tax` (`subtotal=1300.00`, `tax=null`, `total=1390.00` → triggers `TOTAL_MISMATCH`)
3. Visitor clicks **Apex Missing Tax**.
4. Frontend calls `POST /api/v1/demo/extract-sample`, saves the returned `ExtractionResponse` into the visitor's browser `sessionStorage` sandbox, and navigates to `/invoices/:id` (`S-04`).
5. **Split-Screen Review (`S-04`):**
   - Left pane streams `apex_freight_missing_tax.pdf` via `GET /api/v1/demo/assets/apex-missing-tax`.
   - Right pane shows a red **Blocking Validation Error** card (`TOTAL_MISMATCH`: `Expected 1300.00 · Actual 1390.00 · Δ 90.00`) and disables **Approve**.
   - `tax_amount` and `discount_amount` display `"Not detected (null)"` rather than `"0.00"`.
6. Visitor edits `total_amount` from `1390.00` to `1300.00` (or corrects line items) and clicks **Save & Revalidate**.
7. Frontend calls `POST /api/v1/demo/validate-sandbox`, receives `validation_status = "passed"`, updates the sandbox state, and enables **Approve**.
8. Visitor clicks **Approve** → invoice transitions locally to **Approved**, appends a local synthetic audit entry, and enables **Reset Demo** in the header to restore the pristine initial state anytime.

---

### Journey 3: Operator Sign-In & Live Upload Extraction
1. Operator clicks **Operator Sign In** (`M-01`), enters `OPERATOR_PASSCODE`, and submits `POST /api/v1/auth/login`.
   - On `401`, inline error shows *"Invalid operator passcode"*.
   - On `429` (`> 5` attempts/min), shows rate-limit cooldown guidance.
2. Token is stored in `sessionStorage`; header switches to **Operator Workspace** and queries reload under `is_demo = false`.
3. Operator opens **+ Upload / Try Sample** (`S-03`) and drops a PDF, PNG, or JPEG (`<= 5 MB`).
4. Client performs quick extension & size check, then submits `POST /api/v1/invoices/upload` while displaying the 3-step extraction progress state.
5. **Outcome Branching:**
   - **Success (`201 Created`):** Frontend keeps the browser `File` `ObjectURL` in session navigation state and opens `/invoices/:id` (`S-04`) showing the uploaded document on the left and extracted + validated fields on the right.
   - **Active Business Duplicate (`409 CONFLICT`):** Backend `uq_invoices_workspace_vendor_invnum` detected an existing non-rejected invoice with the same normalized vendor & invoice number. Modal shows a clear duplicate conflict card explaining the active collision so no duplicate record is created.
   - **Validation/File Error (`413` / `415` / `422`):** Shows exact cause (e.g., `> 5 pages`, encrypted PDF, spoofed format) with `Choose Another File`.
   - **AI Transient Error (`429` / `504` / `422`):** Preserves modal state with a **Retry Extraction** button (re-submitting the local `File` already held in the browser without re-picking!).

---

### Journey 4: Resolving Blocking Errors, Warnings & Unpersisted File Previews (`S-04`)
1. Operator opens an invoice in `Pending Review` (`needs_review`).
2. **Document Preview Check:**
   - If opened immediately after upload in the current browser session, the left pane renders the local `ObjectURL` preview.
   - If opened in a later browser session (`demo_asset_key == null`, `persisted_original_file == false`), the left pane displays the deliberate **"Source File Not Persisted (MVP Privacy Policy)"** panel with filename, byte size, and SHA-256 fingerprint, plus an optional **"Load Local Reference File"** picker to preview a local copy side-by-side.
3. **Resolving Validation Issues:**
   - Blocking `error` badges (`LINE_MATH_MISMATCH`, `SUBTOTAL_MISMATCH`, `TAX_MISMATCH`, `DISCOUNT_EXCEEDS_SUBTOTAL`, `TOTAL_MISMATCH`, `MISSING_REQUIRED_FIELD`) keep **Approve** blocked (`409 VALIDATION_GATE_FAILED`).
   - Non-blocking `warning` badges (`DUE_BEFORE_INVOICE_DATE`, `NO_LINE_ITEMS`, `MISSING_SUBTOTAL`) render in amber and allow approval with visibility.
   - When Operator edits fields or line items and clicks **Save & Revalidate**, `PATCH /api/v1/invoices/{id}` updates the DB, records `changed_fields` before/after diffs in `audit_events`, and refreshes `validation_status` and `duplicate_status`.
   - If Operator clicks **Approve** with unsaved form edits, the UI automatically runs `PATCH` first (revalidating edited values) and only proceeds to `POST /approve` if revalidation passes without blocking errors.

---

### Journey 5: Duplicate Detection & Resolution (`M-02` vs `M-03`)
1. Extraction or edit flags `duplicate_status = "potential_duplicate"` (via `exact_file_duplicate`, `vendor_invoice_number_duplicate`, or `±3` day `near_duplicate`).
2. **Duplicate Alert Banner** at the top of `S-04` lists each matched invoice (`signal_type`, `severity`, `reason`, `matched_invoice_number`) with a link to inspect the conflicting invoice.
3. **Path A — Confirm Duplicate & Reject (`M-03`):**
   - Operator clicks **Reject**, enters `"Duplicate submission of already-approved bill INV-2026-410"` (`>= 5` chars), and confirms `POST /reject`.
   - Invoice moves to `Rejected` (`rejected`, locked immutable); audit log records `invoice.rejected`; active uniqueness index ignores rejected rows so legitimate future revisions are never blocked.
4. **Path B — False Positive / Separate Milestone Override (`M-02`):**
   - Operator clicks **Approve**.
   - Because `duplicate_status == "potential_duplicate"`, `M-02` intercepts approval and requires checking *"I confirm this is not a duplicate payment"* and entering `duplicate_override_reason >= 5` chars.
   - Submitting sends `confirm_duplicate_override: true` + reason to `POST /approve`; audit log records both approval and override justification.

---

### Journey 6: Safe Repeated Approval Handling
1. Operator double-clicks **Approve** or retries after a slow network response.
2. Backend row-locks (`FOR UPDATE`) and sees `status == "approved"`, returning `200 OK` idempotently with the frozen `InvoiceDetailResponse` and zero extra `invoice.approved` audit rows.
3. Frontend updates cleanly to the locked **Approved** state without flashing false errors.

---

### Journey 7: History Search & Sanitized CSV Export (`S-02` + `M-04`)
*(Depends on `[GAP-02]` & `[GAP-03]` backend implementation before live Operator wiring; supported via sandbox in Demo Mode.)*
1. User opens `/invoices` (`S-02`), enters search `q` (`"Northstar"`), filters by `Status = Approved` and date range.
2. User clicks **Export CSV** (`M-04`), picks **Summary (1 row per invoice)** or **Line Items (1 row per item)**, and downloads `invoiceflow-export-YYYYMMDD.csv` with CWE-1236 formula neutralization (`'` prefix on leading `=`, `+`, `-`, `@`, `\t`, `\r` in text fields).
