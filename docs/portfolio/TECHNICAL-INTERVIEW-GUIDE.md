# Technical interview guide — Yogesh Karpe

Use this as a reading and explanation guide, not a script of unsupported claims. All answers describe published v1.0.0. Open the linked source, trace one request and explain its trade-off in your own words. No production credentials or private account access are needed.

## 60-second introduction

“InvoiceFlow is an independently developed accounts payable portfolio application. It takes invoice information through financial checks, possible-duplicate review, human correction and an explicit approval or rejection, with activity history and CSV export. I built a React and TypeScript interface and a FastAPI/PostgreSQL backend. The important design choice is that AI suggests information, while deterministic Decimal calculations verify amounts and a person makes the decision. Private records are scoped to their owner; the public demo uses fictional samples and keeps visitor changes in the browser tab. Real Gemini extraction was separately tested locally, but hosted live extraction is intentionally off. The project let me work through transaction consistency, rotating sessions, browser document handling and a constrained free-tier deployment.”

## Five-minute technical walkthrough

| Time | Open / explain |
|---|---|
| 0:00–0:45 | Show dashboard attention → two corresponding invoices. Explain the user task and demo/private distinction before the stack. |
| 0:45–1:30 | Open [system boundaries](ARCHITECTURE-OVERVIEW.md): SPA, same-origin proxy, backend, database and optional provider. Explain why there is no queue or object store. |
| 1:30–2:20 | Trace [extraction persistence](../../backend/app/services/extraction_persistence.py) and [validation](../../backend/app/services/validation.py). Separate provider output, schema checks, missing values and Decimal calculations. |
| 2:20–3:10 | Trace [approval](../../backend/app/services/invoice_approval.py): owner-scoped load/lock, stale-update check, current validation, duplicate controls and activity in the transaction. |
| 3:10–4:00 | Trace [auth service](../../backend/app/services/auth_service.py), [request dependencies](../../backend/app/api/deps.py) and [workspace filters](../../backend/app/services/workspace.py). Explain what the proxy secret does not replace. |
| 4:00–5:00 | Show test/CI evidence, runtime pool and rollback refs. State limits honestly: cold starts, originals discarded, recovery delivery unavailable and no enterprise/compliance claim. |

## Domain and request map

User owns private invoices and vendors; public records use the separate demo scope. Invoice has line items, document metadata and activity relationships. RefreshToken and PasswordResetToken reference User. InvoiceDocument is schema support, not a promise that originals are stored. Read [database design](../DATABASE_DESIGN.md), [model exports](../../backend/app/models/__init__.py) and [invoice model/constraints](../../backend/app/models/invoice.py).

In a configured private upload, the route authenticates the user, checks capabilities/budgets, validates bytes, calls the provider, validates structured fields and persists owner-scoped invoice data with history. HTTP responses serialize monetary values as strings. Review requests reload scoped data, check state/version and commit changes with history. The public sample provider returns prepared data; interactive demo edits do not call private persistence. [Routes](../../backend/app/api/routes/invoices.py), [provider](../../backend/app/services/extraction_provider.py), [demo provider](../../backend/app/services/demo_extractor.py).

## Twenty-five likely questions

### 1. What business problem does the application solve?

It demonstrates a single review workflow for invoice information, arithmetic exceptions, duplicate warnings, decisions and reporting. It does not execute payments or replace accounting judgment. Show a discrepancy and its blocked approval, rather than claiming measured time savings. [Case study](CASE-STUDY.md).

### 2. Why use a modular monolith?

One API and one SPA keep operating components small and transactions understandable within a zero-additional-cost portfolio scope. Domain services separate concerns without independent network services. This is a trade-off for simplicity, not evidence of unlimited scale. [Architecture](../ARCHITECTURE.md).

### 3. How does an upload reach the provider?

The private route requires authentication, availability and resource checks. File validation precedes the provider adapter. Structured output is parsed/sanitized before persistence; malformed or failed processing does not create a partially successful invoice. Read [invoice routes](../../backend/app/api/routes/invoices.py), [file validation](../../backend/app/services/file_validation.py) and [persistence](../../backend/app/services/extraction_persistence.py).

### 4. Why not let the model calculate totals?

Probabilistic field extraction is not a trustworthy approval gate. Python Decimal rules independently check lines, subtotal, tax, discount and final total. Passing these rules still requires human review. [Validation](../../backend/app/services/validation.py).

### 5. How is financial precision represented?

Money uses NUMERIC(14,2), unit prices NUMERIC(14,4), quantities NUMERIC(12,4), with Decimal in backend calculations and decimal strings in JSON. Charts may convert values at the presentation boundary; that is not financial calculation authority. Read the actual [model](../../backend/app/models/invoice.py) and [database contract](../DATABASE_DESIGN.md).

### 6. What happens to missing invoice fields?

Extraction preserves null for absent/illegible information. It does not invent a due date or invoice number. Required-field and financial rules determine what needs review; an optional blank is not automatically a blocker. [Extraction schemas](../../backend/app/schemas/extraction.py), [validation](../../backend/app/services/validation.py).

### 7. How are duplicates detected?

Signals include identical file hash, normalized vendor/invoice identity and same vendor plus exact total within a three-day invoice-date window. Queries are workspace-scoped and exclude rejected candidates. These are duplicate heuristics, not fraud or semantic document verification. [Duplicate service](../../backend/app/services/duplicate.py).

### 8. Can a duplicate always be overridden?

No. An existing normalized business identity can fail a uniqueness rule with conflict, while detected duplicate warnings use explicit review controls. Approval reevaluates signals; required acknowledgment/reason is not silently bypassed. Explain the specific code path rather than promising one universal duplicate-resolution endpoint. [Approval](../../backend/app/services/invoice_approval.py), [constraints](../../backend/app/models/invoice.py).

### 9. What prevents two reviewers corrupting a decision?

Decision paths load with a row lock, validate the current state and compare expected_updated_at when supplied. Stale edits receive a conflict. Terminal states prevent later edits; repeated approval has explicit idempotent handling. Concurrency tests cover competing transitions. [Workflow](../../backend/app/services/invoice_workflow.py), [approval](../../backend/app/services/invoice_approval.py).

### 10. How is the audit trail consistent with the invoice?

Financial changes and their activity are written in the same transaction. If required activity persistence fails, the operation rolls back rather than reporting an undocumented decision as successful. Activity is append-only under the application workflow. This is not a cryptographically tamper-proof external ledger. [Audit service](../../backend/app/services/audit_service.py), [workflow](../../backend/app/services/invoice_workflow.py).

### 11. How are passwords handled?

Passwords are hashed with Argon2id rather than encrypted for later recovery. Authentication validates against the hash; secrets are runtime configuration. Explain salt/work factor conceptually and inspect actual parameters instead of claiming absolute security. [Security helpers](../../backend/app/core/security.py).

### 12. Where are session credentials stored?

Short-lived access tokens stay in React memory, not localStorage/sessionStorage. Refresh credentials use HttpOnly cookies; only their hashes persist server-side. Production adds Secure and a first-party Pages host. [Auth context](../../frontend/src/contexts/AuthContext.tsx), [auth service](../../backend/app/services/auth_service.py).

### 13. How does refresh rotation stop replay?

A refresh operation locks the token row, verifies expiry/revocation and replaces the single-use credential. Reuse of a revoked credential is detected and its family is revoked. Session restoration after reload uses the cookie, with CSRF protections. [rotate_refresh_session](../../backend/app/services/auth_service.py).

### 14. Does logout invalidate every access token immediately?

Distinguish policies: ordinary logout revokes its refresh session; access tokens are short-lived. Logout-all and password reset/change use the user's token version plus refresh revocation. Request dependencies check that version. Do not promise ordinary logout globally invalidates all previously issued access JWTs. [Auth service](../../backend/app/services/auth_service.py), [dependencies](../../backend/app/api/deps.py).

### 15. Why are Origin and CSRF checks both needed?

Cookies are sent automatically. Cookie-authenticated refresh/logout require trusted Origin/Referer and a matching double-submit CSRF value. HttpOnly hides the refresh credential from JavaScript but is not itself a CSRF defense. Bearer ownership checks are a different layer. [Auth routes](../../backend/app/api/routes/auth.py).

### 16. How is another user's invoice protected?

Queries require private scope and current owner; public scope is separate. Database constraints reinforce relationships so cross-owner rows cannot be combined freely. Foreign records are not returned simply because a UUID is known. [Workspace conditions](../../backend/app/services/workspace.py), [scoped loaders](../../backend/app/services/invoice_workflow.py), [models](../../backend/app/models/invoice.py).

### 17. Does the Pages proxy replace authentication?

No. It forwards only permitted routes/methods to a fixed trusted origin, injects a server-only shared secret and strips spoofed forwarding credentials. Backend endpoints still enforce user authentication, ownership and resource policy. It streams supported files/CSV and preserves cookies. [Proxy source](../../frontend/functions/api/[[path]].ts).

### 18. Can public demo edits affect the shared ledger?

The frontend overlays visitor changes in sessionStorage and uses nonpersistent sample/validation operations. Shared database reads remain demo-scoped. Browser-local state is intentionally distinct from private persistence, and Reset Demo clears that visitor's overlay. [Demo state](../../frontend/src/lib/demoSandboxInvoices.ts), [review hook](../../frontend/src/hooks/useInvoiceReview.ts).

### 19. Why are original documents unavailable after refresh?

Original upload bytes are not retained in MVP. Metadata and structured fields persist, while in-memory document references disappear with browser/process memory. The owner document route reports the documented unavailable policy; local reattachment is visual reference, not live processing. Blob URLs must be revoked on replacement/unmount. [Document contract](../API_CONTRACT.md), [review hook](../../frontend/src/hooks/useInvoiceReview.ts).

### 20. How is AI failure handled and tested?

Provider output is schema constrained and sanitized. Timeouts, quota errors and malformed responses produce structured errors without raw provider/SQL details; retries are bounded, not unlimited. Deterministic tests replace the SDK transport while retaining production parsing and domain workflows. Live Gemini tests are explicitly opt-in. [Gemini adapter](../../backend/app/services/gemini_extractor.py), [test procedure](../TESTING.md).

### 21. Is the hosted sample result real-time AI output?

No. It is prepared fictional data. Local live extraction was independently verified at the recorded milestone, without implying perpetual model availability or measured extraction accuracy. The capability-aware UI prevents account creation being presented as unlocking hosted live AI. [Integration evidence](../INTEGRATION-TEST-REPORT.md), [health schema](../../backend/app/schemas/health.py).

### 22. How are error messages and CSV exports protected?

API errors retain structured codes for clients/tests while customer mapping avoids raw diagnostics. CSV text fields neutralize formula prefixes; financial numeric fields preserve their numeric meaning. Export filters remain owner-scoped. These measures do not establish every spreadsheet consumer is safe. [Errors](../../backend/app/core/errors.py), [CSV service](../../backend/app/services/csv_export.py).

### 23. What testing evidence can you defend?

Recorded local results are 158 backend passes/one intentional opt-in skip, 153 frontend passes and eight browser groups. Production acceptance has 14 public and 16 authenticated groups. Final tagged-main CI has three successful jobs. Mocks verify workflow correctness, not live OCR accuracy; production reads are not load testing. [Testing](../TESTING.md), [acceptance](../PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md), [final CI](https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/49232841152).

### 24. How does the free-tier deployment recover and roll back?

One backend worker uses pool_size=2/max_overflow=1, pre-ping and bounded connections. A failed connection can be replaced; a failed transaction is not silently replayed. Dashboard reads allow 60 seconds and the proxy 65 seconds, accommodating observed cold starts without automatic write retries. Releases are manual after CI. Restore matching backend/frontend rollback revisions with existing database, not a destructive schema downgrade. [Engine](../../backend/app/db/session.py), [runbook](../OPERATIONS-RUNBOOK.md).

### 25. What would you change before commercial use?

Start with agreed privacy, approval and operational requirements. Priorities include tested backup restoration, account recovery delivery, document retention policy, durable quotas/audience controls and client-specific integration. Review the accepted pytest development-tool advisory, currently mitigated not resolved. Multi-role approval, accounting sync, compliance and production-scale capacity are not completed claims. [Security review](../SECURITY-REVIEW.md), [client discovery](CLIENT-DEMO-GUIDE.md).

## Practice exercise

Choose one fictional invoice. Explain its exact total check, one duplicate signal, the owner-scoped read and approval transaction by locating the relevant functions above. Then explain one failed request and rollback outcome. If you cannot locate a claimed behavior, narrow the claim rather than memorize it. Production exact Render revision/settings are owner-confirmed; do not describe them as independently runtime-attested.
