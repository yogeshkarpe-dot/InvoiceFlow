# Business Requirements Document (BRD) — InvoiceFlow AI

**Version:** 1.0  
**Status:** Approved for Implementation  
**Delivery Target:** 3 Dedicated Development Days  
**Budget Ceiling:** \$0.00 (Zero Paid Services)

---

## 1. Executive Summary

Small businesses and independent accounting firms still process a substantial share of vendor bills arriving as PDF attachments or scanned images via manual data entry. Manual entry is slow, error-prone, and lacks systematic checks for arithmetic discrepancies or duplicate billing before payment approval.

**InvoiceFlow AI** solves this by combining **multimodal AI structured extraction** (Google Gemini API) with **deterministic financial verification** and a **human-in-the-loop review workbench**. It demonstrates production-minded full-stack engineering, strict financial data hygiene, and safe public portfolio accessibility on a \$0 cloud footprint.

---

## 2. Business Problem & Opportunity

### Current Pain Points
1. **Manual Keying Overhead:** Bookkeepers spend 3–8 minutes per invoice transcribing vendor details, dates, invoice numbers, and line items.
2. **Silent Arithmetic Errors:** Vendor PDFs occasionally contain rounding errors, missing taxes, or line-item sums that disagree with the stated total.
3. **Duplicate Payments:** Vendors re-send invoices via email or re-issue slightly altered scans (`INV-1042` vs `INV-1042 `), risking double payment.
4. **Weak Auditability:** Email approvals and spreadsheets lack immutable history linking the source document, original AI extraction, manual edits, and final sign-off.
5. **Unsafe Portfolio AI Demos:** Exposing an open AI upload endpoint on a public portfolio invites bot quota exhaustion and accidental PII uploads.

### Target Outcomes
- Reduce manual transcription to quick visual verification and correction in a split-screen UI.
- Catch **100%** of mathematical discrepancies deterministically before an invoice can be approved.
- Surface exact file duplicates, vendor/number duplicates, and near-duplicates automatically.
- Maintain a complete append-only audit trail and clean CSV export for bookkeeping import.
- Provide an immediately interactive **Public Demo Mode** using synthetic invoices without sacrificing security or incurring costs.

---

## 3. Stakeholders & User Personas

| Persona | Profile | Primary Goals |
| :--- | :--- | :--- |
| **Bookkeeper / AP Reviewer** *(Authenticated User)* | Registered small-business bookkeeper or accounting practitioner managing an isolated workspace | Register/sign in securely, upload PDFs/images, verify extracted line items side-by-side, resolve math/duplicate flags, approve/reject, manage profile/password, export CSV |
| **Small Business Owner / Finance Lead** *(Authenticated User)* | Reviews spend trends and high-risk exceptions inside their private workspace | Check dashboard spend & pending backlog, verify audit trail before paying vendors, rotate credentials safely |
| **Portfolio Evaluator / Prospective Client** *(Public Demo Visitor)* | Recruiter, engineering manager, or freelance client testing the live URL | Explore synthetic charts/invoices immediately in Public Demo Mode without signing up, or register a private workspace to test live Gemini uploads |

---

## 4. Scope Boundaries

### 4.1 In Scope (3-Day MVP)
- Executive spend & workflow dashboard (KPIs + Recharts charts).
- PDF and image (`PNG`, `JPEG`, `WEBP`) upload up to `5 MB`.
- Structured JSON extraction via Google Gemini API (`google-genai` SDK) for vendor metadata, invoice header fields, and individual line items.
- Deterministic Python `Decimal` calculation validation engine.
- Multi-signal duplicate invoice detection (exact file hash, normalized vendor + invoice number, near-duplicate vendor/amount/date heuristic).
- Side-by-side document viewer and editable human-review form (header + line items).
- Enforced approval and rejection workflows with required validation gates and rejection reasons.
- Invoice history with keyword search, multi-facet filtering, sorting, and pagination.
- Filtered CSV export (`summary` and `line_items` modes) with formula-injection protection.
- Append-only audit event timeline (per invoice and global log).
- Safe Public Demo Mode with synthetic pre-seeded invoices, interactive sample extraction, browser-local sandbox edits, and reset.
- Independent user accounts (`users`) and strict workspace isolation: self-serve email/password registration, login, logout, OWASP `Argon2id` password hashing, short-lived in-memory PyJWT Bearer access tokens, rotating `HttpOnly` cookie refresh tokens, CSRF protection, profile editing, change password, and single-use password reset flow.

### 4.2 Explicitly Out of Scope (Phase 2 Backlog)
- Enterprise multi-tenancy (shared organization workspaces, team member invitations, seat management).
- Complex role-based access control (RBAC roles/permissions matrices) or subscription billing/metering.
- External OAuth/SSO identity providers (Google/Okta/SAML).
- Direct ERP/accounting integrations (QuickBooks Online, Xero, NetSuite API sync).
- Automated email inbox polling (IMAP/Gmail webhook ingestion).
- Payment execution (ACH, Stripe, Wise payouts).
- Multi-step approval chains (e.g., manager + controller two-tier sign-off).
- Batch ZIP upload or background queue workers (Celery/Redis).
- Credit memo / negative-total refund workflows (flagged as invalid/unsupported in MVP).
- Automated currency FX conversion across different invoice currencies.

---

## 5. Business Rules

| ID | Rule Definition |
| :--- | :--- |
| **BR-01** | **Financial Precision:** All monetary amounts use exact base-10 arithmetic (`Decimal`), stored to 2 decimal places (`NUMERIC(14,2)`); quantities and unit prices allow 4 decimal places (`NUMERIC(12,4)` / `NUMERIC(14,4)`). Binary floating-point math is prohibited for financial checks. |
| **BR-02** | **Line-Item Math Tolerance:** When `quantity` and `unit_price` are present on a line item, `|(quantity * unit_price) - line_total|` must be `<= 0.02` (in invoice currency) to pass; differences `> 0.02` trigger `LINE_MATH_MISMATCH` (`error`). |
| **BR-03** | **Subtotal Reconciliation:** When at least one line item exists and `subtotal_amount` is present, `|sum(line_total) - subtotal_amount|` must be `<= 0.05` (allowing cumulative multi-line cent rounding); otherwise trigger `SUBTOTAL_MISMATCH` (`error`). If `subtotal_amount` is missing while line items exist, trigger `MISSING_SUBTOTAL` (`warning`). |
| **BR-04** | **Tax, Discount & Total Reconciliation:** When line-level `tax_amount` values exist, `|sum(line_tax) - tax_amount| <= 0.05` (`TAX_MISMATCH` error otherwise). `discount_amount` must not exceed subtotal (`DISCOUNT_EXCEEDS_SUBTOTAL` error). `expected_total = subtotal_amount + tax_amount - discount_amount` (treating `NULL` `tax_amount` or `discount_amount` as `0.00` strictly inside arithmetic comparison without overwriting stored `NULL` fields, and falling back to `sum(line_total)` if `subtotal_amount` is null). `|expected_total - total_amount|` must be `<= 0.05`; otherwise trigger `TOTAL_MISMATCH` (`error`). |
| **BR-05** | **Required & Sanity Checks:** An invoice cannot pass validation if `vendor_name`, `invoice_number`, `invoice_date`, `currency`, or `total_amount` is missing (`error`), if dates fall outside `1970–2100` (`INVALID_DATE_RANGE` error), if any monetary total/subtotal/tax/discount is `< 0` (`error`), or if `due_date < invoice_date` (`warning`). |
| **BR-06** | **Approval Gate, Revalidation & Repeated Approvals:** Approval always revalidates current/edited fields inside the transaction. An invoice with `validation_status = 'failed'` (at least one `error`-severity issue) **cannot** be approved (`409 Conflict`). `warning`-severity issues do not block approval. Repeated approval requests on an already-`approved` invoice return idempotently without duplicating audit events or altering timestamps. |
| **BR-07** | **Duplicate Detection Signals & DB Uniqueness:** Three deterministic checks run strictly within the caller's authorized workspace (`(is_demo = true, user_id IS NULL)` in Public Demo or `(is_demo = false, user_id = auth.user_id)` in an authenticated user workspace): (1) **Exact File Hash** (`file_sha256` match against an existing non-rejected invoice, `high` severity); (2) **Vendor + Invoice Number** (case-insensitive trimmed normalized vendor name + normalized invoice number match, `high` severity; also enforced at the database layer via partial unique indexes scoped per `user_id` and `is_demo` for non-rejected invoices); (3) **Near-Duplicate** (same normalized vendor + exact `total_amount` + `invoice_date` within `±3 days`, `medium` severity). |
| **BR-08** | **Duplicate Override Control:** If `duplicate_status = 'potential_duplicate'`, approval requires explicit reviewer acknowledgment (`confirm_duplicate_override = true`) and a non-empty `duplicate_override_reason` recorded in the audit trail. |
| **BR-09** | **Rejection Requirement:** Rejecting an invoice requires a non-empty `rejection_reason` (`>= 5` characters) and moves status to `rejected`. |
| **BR-10** | **Terminal State Immutability:** Once an invoice reaches `approved` or `rejected`, its extracted fields, line items, and decision cannot be modified (`409 Conflict`), and `approved` invoices cannot be deleted. |
| **BR-11** | **Vendor Canonicalization:** Extracted vendor names are normalized (lowercase, whitespace collapsed, trailing legal punctuation stripped) to group spend accurately under a canonical `vendors` record while preserving `vendor_name_extracted` verbatim. |
| **BR-12** | **Currency Honesty on Dashboard:** Dashboard spend KPIs and monthly spend charts must never blindly add different currencies (e.g., `USD + EUR`). Spend aggregations are scoped to a selected currency (defaulting to `USD`, with a currency selector whenever multiple currencies exist). |
| **BR-13** | **Public Demo & Private Workspace Isolation:** Anonymous public traffic accesses only synthetic `is_demo = true` (`user_id IS NULL`) records and allowlisted static sample extractions via `/api/v1/demo/*` plus browser `sessionStorage`. All live workspace endpoints (`/api/v1/invoices/*`, `/api/v1/dashboard/summary`, `/api/v1/audit-events`, `/api/v1/auth/profile`, `/api/v1/auth/change-password`) require valid user authentication and enforce `is_demo = false AND user_id = current_user.id` on every read, write, duplicate check, and export. |
| **BR-14** | **Audit Completeness:** Uploads, extraction outcomes, manual edits (with changed field diffs), validation runs, duplicate flags, approvals, rejections, and account security events (registration, profile update, password change/reset) emit immutable `audit_events` scoped to the owning workspace. |
| **BR-15** | **Free-Tier Storage Guard:** Uploaded files are capped at `5 MB` each, and live stored documents in PostgreSQL are capped at a `500 MB` aggregate soft threshold so Neon's `1 GB` free tier cannot be exhausted silently. |
| **BR-16** | **No Fabricated Invoice Data:** AI extraction prompts and schemas must return `null` for any missing or illegible field (including `currency`, `tax_amount`, `discount_amount`, `due_date`, or `invoice_number`). Missing required fields are flagged for human completion rather than guessed. |

---

## 6. Success Metrics (Portfolio & Functional Benchmarks)

| Metric | Target |
| :--- | :--- |
| **Time to Deployable Build** | Complete MVP deployed live within 3 dedicated development days |
| **Infrastructure Cost** | \$0.00/month across Cloudflare Pages, Render, Neon, Gemini, GitHub |
| **Deterministic Validation Accuracy** | 100% catch rate across unit-tested math discrepancies & duplicate rules |
| **End-to-End Extraction Latency** | `< 10 seconds` warm response for typical 1–3 page PDF/image invoice |
| **Cold-Start Resilience** | Clear UX wake-up banner when Render free instance resumes (~30–60s) |
| **Demo Accessibility** | Public visitor completes full review/edit/approve/CSV flow in `< 60 seconds` with zero signup |

---

## 7. Constraints, Assumptions & Unresolved Decisions

### Constraints
- **Budget:** Strictly \$0 — no paid object storage, no paid monitoring, no paid Render instance.
- **Render Free Tier:** 512 MB RAM, single-process concurrency, ephemeral local filesystem, 15-minute idle sleep.
- **Neon Free Tier:** 1 GB storage, 100 CU-hours/month, 5-minute scale-to-zero.
- **Gemini Free Tier:** ~10–15 RPM and ~500 RPD project cap.

### Key Assumptions
- **Independent User-Isolated Workspaces:** Registered users each own an isolated private invoice workspace (`1 user = 1 private workspace`) enforced via `user_id` foreign keys and query filters, without enterprise organization/team sharing, complex RBAC, or billing complexity.
- **Zero-Cost Password Reset Delivery:** Password reset dispatches single-use tokens through an optional free SMTP relay (`SMTP_HOST` when configured) or a non-production dev/test outbox helper, never leaking reset tokens in HTTP responses or production logs.
- **Synchronous Extraction:** Invoices are typical SMB documents (1–5 pages, `<= 5 MB`), making synchronous FastAPI request processing viable without a job queue.
- **English/Latin Invoices Primary:** Gemini handles multilingual text well, though normalization heuristics target standard Latin/ASCII invoice numbering and ISO dates.

### Unresolved Decisions (Tracked for Day 1 Sign-Off)
1. **Exact Default Gemini Flash Model String:** Config uses `GEMINI_MODEL` env var (defaulting to `gemini-2.5-flash` or the active free-tier Flash model verified in Google AI Studio on Day 1).
2. **Primary Dashboard Default Currency:** Defaults to `USD`; if an operator uploads primarily `EUR` or `INR` invoices, should the dashboard auto-select the most frequent currency? (Recommended: default to the workspace's highest-count currency if `USD` has 0 rows.)
3. **Retention / Pruning of Binary Blobs on Rejected Invoices:** `approved` and `rejected` invoices cannot be deleted via `DELETE` (`BR-10`), whereas `failed` or `needs_review` drafts can be deleted (cascading `invoice_documents`). Should a scheduled/manual maintenance action later prune `invoice_documents.content_bytes` on old `rejected` invoices while keeping metadata and `audit_events` if storage nears `500 MB`? (Recommended: evaluate after initial live usage; `500 MB` guard suffices for MVP.)
