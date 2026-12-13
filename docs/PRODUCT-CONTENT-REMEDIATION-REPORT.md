# Product content remediation — Step 10.6B

2026-12-13. Local, uncommitted candidate on `main`, based on `c188705fbfe641f01b1b455d24589c25a5609409`. The deployed application revision remains `bfe43db4c94c4984b3a6cd29d1f300caef173ed5`; none of these changes has been committed, pushed or deployed. Existing owner documentation/audit work is preserved.

## Executive summary

All six in-scope High findings (UX-001–006) are resolved and locally verified. Of the 61 confirmed findings, **57 are resolved and verified, three are partially resolved, and one is deferred to Step 10.6C**. The four additional design recommendations remain deferred. All **127 content occurrences** have individual dispositions: 122 rewritten, removed, relocated or deliberately retained after review; five internal identifiers/comments are not applicable to main customer copy.

**GO for an independently authorized Step 10.6C within the accepted portfolio scope.** This is not authorization to deploy, resume final release closure or claim commercial production readiness. The remaining tab accessibility and layout/interaction work is explicit below.

Complete ledgers:

- [Every finding and its status](qa/step10.6b/finding-status.md), with [machine-readable status](qa/step10.6b/finding-status.json).
- [All 127 before/after content occurrences](qa/step10.6b/content-dispositions.md), with [source excerpts and current line numbers](qa/step10.6b/content-dispositions.json).
- [Changed-file inventory](qa/step10.6b/changed-files.md), distinguishing preserved audit work from this implementation.

## Root causes and corrections

1. Feature claims were copied across auth, empty states and intake controls without consulting backend policy. The shared `useCapabilities` hook now handles loading, enabled, disabled, invalid and failed responses. Auth descriptions, empty states and the upload modal use it. Neutral **Invoice options** entry controls no longer promise a live upload; the actual upload form is only offered after an affirmative capability response. Enabled local processing and its genuine failure/retry behavior remain supported.
2. Dashboard attention aggregation used an OR predicate, while its link filtered only failed validation. The additive `flagged=true` list/export filter now uses the identical OR predicate. Existing owner/demo conditions remain mandatory. The client overlay, URL parsing, filter chip, cache key and CSV query carry it through.
3. UI components rendered machine-oriented messages directly. A presentation mapping now labels financial issues, known API failures and activity events. API codes/status/details and original diagnostic messages remain internal. Unexpected errors use safe operation-specific fallbacks. The shared error card no longer displays raw codes. Authentication and account forms retain real password requirements and session consequences without library/token details.
4. Implementation explanations were repeated as product copy. Curated changes replace them with task, result and next-action language. Sample processing is described as preparing a sample, not contacting Gemini. Privacy and file limits remain visible. Original-file absence and local-only attachments are explained accurately.
5. Provider/sample confidence values were unqualified. Dashboard averages, invoice-list badges (desktop/mobile), review-header percentages and processing-result scores are removed. API/model/CSV values remain unchanged; optional collapsed technical details and the export dialog explicitly state that a score is an unverified estimate or preset sample value, not measured accuracy. Sample success is labeled “Sample ready for review”; genuine processing success is “Invoice ready for review.”
6. Startup messaging promised a few seconds or 15–30 seconds despite the observed 42.922-second production start. It now explains inactivity and allows about a minute. Existing bounded timeouts, cancellation, recovery, reconciliation and duplicate-submission safeguards are preserved; no keep-alive or new retry loop was introduced.

## Financial correctness

“Needs attention” means an invoice with a blocking validation failure **or** a possible-duplicate warning. It counts invoice identities, not individual issues. Duplicate warnings remain separate from blocking financial failures, with existing override requirements. Approved/rejected records retain their existing flag semantics; the filter does not silently redefine attention as pending-only.

Dashboard total, pending and attention links retain invoice-date bounds and all-currency count scope. Approved monetary totals link to the active currency and date bounds. Amounts are labeled **Approved invoice total**, not cash paid. Existing Decimal calculations, tolerances, immutable decisions, ownership and database constraints are unchanged. There is no schema migration.

Regression evidence includes public count/set/pagination equality, possible duplicates, an invoice with both kinds of issue counted once, private cross-user exclusion, status and currency intersections, export filtering, URL parsing and dashboard date/currency destinations. The sample ledger's two attention invoices are both returned by its destination.

Financial descriptions use the returned expected, actual and difference values; they do not recalculate in display code. For example, the Apex fixture shows calculated **1,390.00 USD**, entered **1,440.00 USD**, difference **50.00 USD**. Tests additionally assert the independent 1,300.00 / 1,390.00 / 90.00 example and that the tax discrepancy refers to the sum of line-item taxes, matching the actual validator rather than inventing a tax-rate check. Missing values remain distinct from real zeroes. CSV machine column names and formula-neutralization rules are preserved for compatibility; the export dialog's labels and scope descriptions are customer-facing.

## Representative wording

| Before | After / behavior |
|---|---|
| OWASP Argon2id password hashing | Password-protected access to your account |
| Gemini extraction queue and persistent audit ledger | Capability-aware processing description; no queue promise |
| Provision your isolated private workspace | Create account; sample invoices remain in demo mode |
| Upload Invoice on an unavailable workflow | Invoice options; no live form until capability is verified |
| due_date=null | Payment due date missing |
| TOTAL_MISMATCH | Invoice total does not match, followed by calculated/entered/difference values |
| Public Demo Sandbox | Demo mode |
| Revoke token/version implementation | Password changed; other signed-in devices have been signed out |
| Shared seed/database mutation explanations | Changes stay in this tab; your account data is unchanged |
| Raw AI JSON primary tab | Collapsed Technical extraction details, with score limitations |
| AI Confidence / Avg AI Confidence | Removed from primary review and dashboard |
| AI percentage badges in invoice lists / result score | Removed from desktop/mobile lists and processing results; export scores explicitly disclosed as estimates |
| invoice.updated / invoice.approved on activity cards | Human-readable Edited / Approved labels; internal event identifiers are preserved in the API |
| AI Extracted activity filter | Details added (does not imply a model request for sample data) |
| Append-Only Immutable Compliance & State Transition Log | Activity history |
| Search Invoice UUID / # / vendor | Search invoice number, vendor or activity |
| Free-tier API/serverless database waking | Service starting after inactivity; may take about a minute |
| Raw service exception or error-code badge | Safe, operation-specific explanation and recovery |

The linked 127-row inventory is the complete source-level before/after record, not just these examples. Necessary processor/data-use disclosures remain in the enabled upload privacy notice. Internal variable names, API codes, database fields, cache keys, comments and test identifiers remain available to engineers.

## Local verification

Environment: Windows, Python 3.12.13; installed Node 26.14.0 for final checks, with an additional successful Node 22.24.0 frontend run earlier in the iteration. Existing lockfile/dependencies were used; no dependency added. Chrome channel through the repository's external Playwright installation. Fixture SDK responses only; **zero live Gemini requests**.

The explicit test target was loopback PostgreSQL `127.0.0.1:55433`, database `invoiceflow_step8_e2e`. The guarded runner overrides runtime/migration settings, clears the real Gemini key and uses the deterministic provider. No production connection was used for tests or migration/seed operations. Existing production and local-development environment files were not edited.

| Check / exact command | Actual result |
|---|---|
| In `backend`: set `TEST_DATABASE_URL` to the dedicated `_e2e` database; `.venv/Scripts/python scripts/integration.py test` | **158 passed, 1 intentional live-Gemini skip**; two existing dependency deprecation warnings |
| `backend/.venv/Scripts/ruff check backend` | PASS |
| `npm.cmd --prefix frontend test -- --maxWorkers=2` | **150 passed**, 22 files; bounded workers avoid host contention, no assertion/time-limit relaxation |
| `npm.cmd --prefix frontend run typecheck` | PASS |
| `npm.cmd --prefix frontend run lint` | PASS |
| `npm.cmd --prefix frontend run build` | PASS; production chunks and PDF worker emitted |
| In `frontend`, with the same `TEST_DATABASE_URL`, `E2E_BACKEND_URL=http://127.0.0.1:8001`, `E2E_BASE_URL=http://localhost:4174`, `PLAYWRIGHT_MODULE=D:/BulkBuy/frontend/node_modules/@playwright/test`: `npm.cmd run test:e2e` | **8 grouped tests passed** |
| `git diff --check` | PASS |
| `git ls-files backend/.env backend/.env.production`; `git check-ignore backend/.env backend/.env.production` | Neither tracked; both ignored |
| Private known-secret comparison over proposed source/docs/screenshots and built assets | PASS; [sanitized scope/results](qa/step10.6b/secret-scan.json) |

Backend and browser database suites ran sequentially. New tests cover capability/recovery policy, failed/invalid/loading availability, disabled and enabled messaging, exact decimal discrepancy data, hidden internal diagnostics, attention union filtering and dashboard scope. Existing tests retain approval, duplicate override, ownership, CSV escaping, original discard, session, CSRF, ObjectURL and PDF assertions. Assertions intentionally expecting old technical copy now check the business message and, where relevant, absence of the internal code. No test was skipped to make remediation pass; no arbitrary sleeps were added.

The supplemental confidence sweep checked lists and processing results as well as headers. Tests assert those surfaces do not render unqualified scores and that the export disclosure says they are not measured accuracy. Recovery-after-interruption copy now describes whether an invoice was found/saved, without claiming server persistence details or guaranteeing an ambiguous request cannot complete later. The existing reconciliation and duplicate-submission logic is unchanged. [Sanitized verification summary](qa/step10.6b/verification.json) and [local QA-session cleanup](qa/step10.6b/local-session-cleanup.json) are retained; the named local QA accounts have no active refresh sessions. Production accounts were not touched.

Earlier iterations exposed stale-copy selectors, ambiguous selectors after duplicate navigation labels, and a condition-query race in the reset test. These were corrected using scoped/condition-based queries. Expected injected errors remain failure scenarios with recovery assertions. The Moderate pytest development advisory remains mitigated, not resolved; no fresh dependency advisory-resolution claim is made.

## Browser and screenshot evidence

All ten customer routes were revisited locally: dashboard, invoices, invoice review, activity, sign-in, registration, forgot password, reset password, account settings and not-found. The historical Step 10.6A screenshots are preserved as before evidence. Core after captures are in [coverage](qa/step10.6b/coverage.json) and [additional states](qa/step10.6b/coverage-extra.json); capability and responsive checks are in [matrix](qa/step10.6b/matrix.json).

- [Disabled sign-in](qa/step10.6b/disabled-login.png), [registration](qa/step10.6b/disabled-register.png), [unavailable recovery](qa/step10.6b/disabled-forgot-password.png).
- [Private disabled invoice options](qa/step10.6b/private-disabled-add.png), [enabled fixture workflow](qa/step10.6b/enabled-upload.png), [processing](qa/step10.6b/extraction-progress.png).
- [Financial discrepancy](qa/step10.6b/financial-discrepancy.png), [possible duplicate](qa/step10.6b/duplicate-review.png), [local original-file policy](qa/step10.6b/private-privacy-reference.png).
- [Mobile review](qa/step10.6b/mobile-review.png), [loading](qa/step10.6b/controlled-loading.png), [safe error](qa/step10.6b/controlled-error.png).

All **37 core capture states were observed successfully** in the final run (31 route/workflow captures plus six additional states). An earlier capture used a stale “Reject Invoice” selector; correcting it to the existing “Reject…” control verified the dialog without changing application behavior or weakening its assertions. Production-only baseline views are represented by local disabled-capability fixtures, not a claim that production has changed. The **78-check matrix includes 70 responsive checks**, covering all ten routes at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 and 360×800. No document-level horizontal overflow or uncaught page exception was observed. Expected controlled service failures and anonymous refresh rejection are not classified as unexpected failures. The [final source terminology sweep](qa/step10.6b/source-sweep.json) retains only the material processor/privacy disclosure among its targeted technical terms. No full accessibility certification or direct Figma equivalence is claimed.

## Remaining work and release boundary

- **UX-018 partially resolved:** friendly demo labels are in place; repeated badges/context labels remain for the layout review.
- **UX-033 partially resolved:** trying samples while signed in still requires signing out. The consequence is explicit. Simplifying the transition and protecting unsaved work is deferred interaction work.
- **UX-063 partially resolved:** public local-file checking is clearly labeled and offers sample access; removing this redundant step is deferred.
- **UX-060 deferred:** implement the expected keyboard/selection relationships for custom tabs in Step 10.6C.
- **Four recommendations deferred:** UX-024, UX-042, UX-061 and UX-062 (hierarchy, repeated arithmetic, financial input density and mobile navigation/summary density).

Original files are still discarded, password recovery is unavailable without delivery, hosted live extraction remains disabled, and samples do not imply measured AI accuracy. These are accepted portfolio limits, not commercial capabilities. The dense invoice form and long inline feedback remain visible in evidence and belong to the deferred hierarchy/density work.

Any later release needs owner review, a new commit and remote CI. Backend first, then frontend, because the attention query and recovery capability are additive backend changes; older frontends are compatible, while an old backend would ignore the new attention filter. Preserve the original rollback revision and production secrets; no migration is needed. Production UAT must be rerun only under a separate release/deployment authorization.

## Pre-implementation work plan (preserved)

Implementation is local only. Existing audit and owner working changes are preserved.

| Task | Audit findings | Implementation / verification |
|---|---|---|
| A Capability honesty | UX-001–005, UX-009, UX-032–033, UX-063 | Shared backend capability hook, recovery availability, enabled/disabled/loading/error copy; capability matrix tests. |
| B Financial destinations | UX-006, UX-022–023 | One flagged OR filter through backend/demo/overlay/export and all KPI scope links; count/set/paging tests. |
| C Content and errors | UX-007–008, UX-010–031, UX-034–059, UX-064–065 | Curated copy changes, financial validation and safe API/event presentation, remove misleading confidence; preserve contracts. |
| D Evidence/status | All 61 confirmed findings and 127 occurrences | Explicit dispositions; defer larger layout/tab changes to 10.6C; complete local regression and screenshots. |

No schema migration, new dependency, live Gemini call, production write, commit, push or deployment is planned. Larger visual/interaction changes and the4 design recommendations remain deferred.
