# Step 8 integration test report

Date: 2026-12-10. Status: **Step 8 complete, including actual live Gemini backend and React upload verification**. The missing-key and legacy-model blockers were resolved in the follow-up below. Earlier measurements are retained as historical evidence. Step 9 and deployment were not started.

## Step 9 preservation addendum (2026-12-10)

Step 8.1 live evidence and `gemini-3.5-flash-lite` configuration were preserved. Step 9 made zero real Gemini requests; secret audit found no current key in five historical template versions or 815 reachable text/config objects, and `.env` remains ignored/untracked. Final security/regression findings, actual results and release blockers are recorded separately in [RELEASE-READINESS-REPORT.md](RELEASE-READINESS-REPORT.md). Historical Step 8 counts and live request accounting below are unchanged. Deployment has not started.

## Environment and recovered state

Revision: `293afc2` plus the existing uncommitted Step 7.11 work and this Step 8 change set. All pre-existing modifications, untracked handover/evidence, and the deleted placeholder route were preserved. No commit, reset, push or deployment occurred.

Read `AGENTS.md`, `README.md`, `docs/PROJECT-HANDOVER.md`, `PRD.md`, `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `API_CONTRACT.md`, `SECURITY.md`, `FRONTEND_SPEC.md`, `FRONTEND-IMPLEMENTATION-PLAN.md`, `FRONTEND-API-MAPPING.md`, `SCREEN-INVENTORY.md`, `TEST_PLAN.md`, and `STEP-7.11-COMPLETION-REPORT.md`; inspected the existing backend tests and Step 7.11 browser reports/scripts. No `TESTING.md` previously existed; [TESTING.md](TESTING.md) now supplies repeatable commands and the fixture inventory.

Windows host; Python 3.12.13 in `backend/.venv`; Node 26.14.0; npm/`package-lock.json`; PostgreSQL 18; FastAPI 0.165.1; SQLAlchemy 2.1.10; Alembic 1.20.1; psycopg 3.3.9; google-genai 1.75.0; pytest 8.4.2; Vite 8.4.1; Vitest 5.1.2. Installed Chrome and the existing external Playwright installation were reused. No new dependency or paid service was introduced.

The previously documented ports 55432/8000/4173 were not listening. Created a separate loopback PostgreSQL cluster at `.integration/postgres`, port 55433, and a new `invoiceflow_step8_e2e` database. No development or remote database was reset or used for cleanup. Starting PostgreSQL needed sandbox escalation after its restricted-token launch failed. The dedicated test services run on backend 8001 and frontend production preview 4174. Environment files were neither printed nor modified.

Startup and reproduction: [TESTING.md](TESTING.md). Main commands are `scripts/integration.py prepare`, `scripts/integration.py serve`, `npm.cmd run build`, and `npm.cmd run preview -- --host localhost --port 4174 --strictPort`. Set `TEST_DATABASE_URL` explicitly and `E2E_BACKEND_URL=http://127.0.0.1:8001`; browser base URL is configurable through `E2E_BASE_URL`. Test signing secrets are generated in process; SMTP is disabled. Browser accounts are uniquely named synthetic accounts in the dedicated database.

## Provider strategies and persistence

Path A uses `tests/e2e_app.py` with a dependency override of the established provider adapter. `FixtureGeminiProvider` supplies SDK transport responses to the **production** `GeminiExtractionProvider`, including schema parsing, sanitization and domain validation. Browser registration/login, multipart HTTP upload, SQLAlchemy persistence, financial validation, duplicate detection, review, decisions, dashboard/audit reads and CSV are real. No successful private API response is fabricated in the browser. Controlled browser interception is labeled failure injection, or a promise gate releasing a real upload request.

Path B is separately selected by `RUN_LIVE_GEMINI=1` and `scripts/integration.py gemini`. The initial Step 8 attempt reported **one skipped test, 21 deselected**, because `GEMINI_API_KEY` was absent. No live generation was sent during that initial pass. The later successful live follow-up below supersedes this blocker. Mocked results alone do not prove live Gemini availability or accuracy.

All three Alembic migrations executed on the initially empty database, reaching `0003_user_auth_workspaces`. Reflection checks all eight domain tables, column nullability, expected server-default presence, Decimal precision/scale, indexes and uniqueness, foreign keys and unique constraint columns. Existing PostgreSQL tests also exercise actual cross-workspace FK failures and seed idempotency. Backend startup reported database `ok`.

Original private bytes intentionally have **no storage location**: only filename/MIME/size/hash metadata persists, with no `invoice_documents` row. The browser renders its in-memory PDF/image immediately; after reload, the owner's document route returns documented `501 DOCUMENT_PERSISTENCE_DISABLED` and the UI offers local reattachment. Cross-account document requests return `404` before the storage policy is revealed. No document-storage feature was added.

## Journeys and observed outcomes

| Journey | Expected and observed result | Evidence layer |
|---|---|---|
| E2E-01 onboarding | Real `201`, persisted account, empty private dashboard, profile, secure session attributes, refresh restoration, logout; duplicate/invalid email, weak password and bad credentials rejected; private settings redirects to login. | Chrome + PostgreSQL probe + auth PG tests |
| E2E-02 upload/extraction | Real multipart PDF upload and processing feedback; duplicate click causes one upload; stored owner, extraction JSON, line items and audit. PNG preview and multipage PDF navigation pass. List shows new invoice. Original-memory/storage behavior matches policy. | Chrome + SDK parser + PostgreSQL |
| E2E-03 corrections | Header and line description correction saved; injected failed save retains edits; unsaved navigation offers stay/leave; reload restores persisted correction and original extraction JSON. | Chrome + PG review tests |
| E2E-04 financial validation | `25000.00 + 4500.00 - 0.00 != 30000.00` blocks approval; expected `29500.00` shown; correction revalidates and enables approval. Required nulls, invalid dates/field formats, Decimal inputs and tolerance boundaries covered. | Chrome + SDK/PG + existing validation unit tests |
| E2E-05 duplicates | Same workspace business identity returns `409`; distinct identity/same hash flags exact duplicate; override requires acknowledgment/reason. Near match, distinct dates, correction recomputation and account isolation pass. | Chrome + real PostgreSQL duplicate cases |
| E2E-06 approval | Cancel leaves `needs_review`; failed approval leaves state intact; confirm and reload persist approval; locked fields, idempotent repeat, blocking and invalid transitions preserved. | Chrome + PG lifecycle/concurrency |
| E2E-07 rejection | Reasoned rejection persists and is immutable; cross-account decisions rejected. | Chrome + PG lifecycle |
| E2E-08 audit/reporting | Global log reflects decisions; invoice audit IDs match DB; ordering and actor presence checked. Existing PG cases verify search/filter/pagination, tie-breaking and redaction. Dashboard aggregates/cache synchronization covered by existing frontend/PG suites. | Chrome + SQLAlchemy + existing regressions |
| E2E-09 CSV | Browser downloads canonical invoice ID/total; injected export failure retains recoverable dialog. Python CSV parser verifies real summary/line-items exports against stored values, ownership, dates, escaping, Decimal precision and formula neutralization; existing PG export cases broaden edge coverage. | Chrome + CSV parser + PG |
| E2E-10 account | Display name persists and menu synchronizes; password change restores active session, old password fails, new login succeeds. Safe in-memory reset outbox, single use, expiry and session invalidation pass in existing PG HTTP tests. Reset delivery was not exercised in Chrome and no real email was sent. | Chrome profile/password + PG reset |
| E2E-11 isolation | Account B gets `404` for A detail/document/audit/edit/validate/approve/reject; exports contain only B records; same bytes under B do not flag A; switching accounts clears cached private detail. Validation/duplicate information is part of the protected detail response. | Actual authenticated HTTP + Chrome + PG constraints |
| E2E-12 public demo | Anonymous sample → PDF → incorrect total → correction → approval → audit → CSV → reset; second browser cannot access first sandbox invoice. No private invoice/dashboard/audit requests; invoice/audit DB counts unchanged. | Independent Chrome contexts + before/after PostgreSQL counts |

The fixture inventory and expected values are in [TESTING.md](TESTING.md). Existing PDFs are reused; committed new JSON defines the required mismatch and missing-field cases; `prepare` deterministically generates PDFs/PNG/corrupt/unsupported files under ignored `.integration/fixtures`. Mock payload selection is independent of OCR, so these tests separate workflow/validation correctness from extraction accuracy.

## Failures, transactions and contract checks

Controlled SDK timeout (`504`), quota (`429`), malformed JSON and invalid domain fields (`422`) leave no partial invoices. The browser displays those provider errors and returns to selection. A later successful upload works. Corrupt document rejection, backend connection refusal with retry, failed refresh/session-expired recovery, failed save, approval and CSV recovery all pass without false success. Existing frontend tests additionally cover request-timeout/ambiguous-upload reconciliation; no wall-clock natural token-expiry wait was used.

PostgreSQL unavailability is tested with a separate engine pointing at a closed local port, preserving the shared test service. It returns a sanitized `503 DATABASE_UNAVAILABLE` envelope and recovers when the dependency is restored. Actual PostgreSQL transactions roll back extraction, correction and approval on required audit-write failure; existing tests cover rejection rollback. Concurrent approval/approval yields two idempotent successes and one terminal audit; approval/rejection yields one winner; correction/approval with the same version yields one winner and a `409`, never an approved incorrect total.

Generated FastAPI OpenAPI was inspected and checked for multipart upload/201, detail PATCH, approval POST and CSV GET. Browser requests exercise the documented auth cookies/CSRF, payloads and error envelopes. Existing PG suites verify pagination/filter validation and CSV headers. No breaking route/schema change was required.

Existing policies retained: currency validation requires three uppercase letters rather than a maintained ISO whitelist; selected-record CSV export is not implemented (exports use supported filters); normalized vendor/invoice uniqueness can return `409` rather than creating an overridable duplicate; duplicate resolution is approval override/rejection, with no separate resolution endpoint/event. Failed provider calls occur before invoice insertion, so tests assert absence of partial records rather than inventing a durable failed-processing row.

## Initial deterministic regression results

| Exact command (respective project directory) | Result | Duration |
|---|---|---|
| `npm.cmd run typecheck` | Passed | Not measured separately |
| `npm.cmd run lint` | Passed | Not measured separately |
| `npm.cmd test` | 20 files; 131 passed, 0 failed, 0 skipped | 11.32 s |
| `npm.cmd run build` | Passed, TypeScript build and production bundle | Vite phase 893 ms |
| `.venv/Scripts/ruff.exe check .` | Passed | Not measured separately |
| `.venv/Scripts/python.exe scripts/integration.py test` | 109 collected: 108 passed, 0 failed, 1 opt-in skip | 26.15 s |
| `npm.cmd run test:e2e` | 6 grouped tests passed, 0 failed/skipped | 40.4 s |
| `RUN_LIVE_GEMINI=1` + `.venv/Scripts/python.exe scripts/integration.py gemini` | Missing key: 1 skipped; no provider request | 0.03 s test phase |
| `node --check e2e/integration.spec.cjs`, `node --check e2e/playwright.config.cjs`, `node --check scripts/run-e2e.mjs` | Passed | Not measured separately |

Backend command invokes pytest over `tests` against the dedicated migrated PostgreSQL database. The 108 passes include all prior 87 backend tests and 21 added deterministic integration cases. The live smoke is separate from the six grouped Chrome tests and 131 Vitest tests. Upstream OpenTelemetry/Starlette deprecations, Vitest's optional worker performance suggestion, and Node color-environment warnings are not failing checks.

Local evidence: `.integration/backend-results.xml`, `.integration/gemini-results.xml`, `.integration/playwright-results.json`, `.integration/playwright-report/index.html`; failure screenshot/trace location `.integration/browser-results/<test>/`. The final successful browser run retains no failure trace. Sanitized committed summary: [qa/step8/summary.json](qa/step8/summary.json).

## Defects and changes

No new functional application defect was reproduced in the completed deterministic journeys. Confirmed documentation mismatch: README advertised WEBP although the upload contract/validator reject it; corrected to PDF/PNG/JPEG. No business rules, auth checks, services, migrations or designs were weakened or refactored.

New harness corrections made during verification: existing accessible button names include an arrow and recovery uses “Try again”; named-constraint assumptions were replaced by actual FK/unique-column comparisons; sample paths were corrected; Vitest discovery was restricted to `src` to keep Playwright separate; origins and automatic cookie security were corrected in the test environment; reports now resolve to the repository artifact directory. A run overlapped pytest cleanup with the browser demo row-count assertion and correctly failed its invariant; the final browser run was repeated after pytest finished, without changing the assertion. Earlier failing attempts are not represented as passes.

Step 8 files created/modified (separate from preserved Step 7.11 changes): `.gitignore`; `backend/scripts/integration.py`; `backend/scripts/integration_probe.py`; `backend/tests/e2e_app.py`; `backend/tests/e2e_support.py`; `backend/tests/test_step8_integration_pg.py`; `backend/tests/fixtures/integration/{mismatch,missing}.json`; `frontend/e2e/{playwright.config,integration.spec}.cjs`; `frontend/scripts/run-e2e.mjs`; `frontend/package.json`; `frontend/vite.config.ts`; `README.md`; `docs/TESTING.md`; this report; `docs/PROJECT-HANDOVER.md`; `docs/FRONTEND-IMPLEMENTATION-PLAN.md`; `docs/TASKS.md`; `docs/qa/step8/summary.json`.

## Live Gemini follow-up — 2026-12-10

The user supplied a fresh key and confirmed its project is **Free Tier with billing disabled**. Initial safe boolean checks showed it had been entered into tracked `backend/.env.example`, while `backend/.env` still had an empty key. Moved the value into ignored `backend/.env`, restored the template's original placeholder, and verified settings load the local key without printing it. `git check-ignore backend/.env` matches; `git ls-files -- backend/.env` is empty. A byte comparison found no copy of the key in tracked working files. The only intentional final template change is the supported model ID; no credential was staged or committed.

Read-only model metadata initially returned `models/gemini-2.5-flash` with `generateContent`, but the opt-in smoke failed and the actual browser upload exposed provider `404 NOT_FOUND`. The sanitized provider diagnostic stated that this model was unavailable to new users and recommended `gemini-3.5-flash-lite`. This is a configuration compatibility defect, not a schema or database failure. Google's [deprecation guidance](https://aistudio.google.com/docs/deprecations#gemini-2.5-flash-models) identifies the replacement; its [model reference](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) confirms PDF inputs and structured output, and [pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite) confirms free-tier availability. Metadata advertising an operation was not sufficient evidence of key-specific generation access.

Set local `GEMINI_MODEL`, the settings default, and the sanitized example to `gemini-3.5-flash-lite`. Added a default/environment-override regression and strengthened the existing opt-in smoke to check all requested financial/header fields and line values. Removed hardcoded model-version wording from four upload components; updated the corresponding progress-text test while retaining its processing-state assertion. Historical deterministic provider fixtures remain unchanged.

The rerun of `RUN_LIVE_GEMINI=1` with `.venv/Scripts/python.exe scripts/integration.py gemini` **passed: 1 passed, 21 deselected in 4.72 s** at that revision. The real provider returned a schema-parsed `201`; SQLAlchemy persisted the expected totals, line items and raw extraction JSON, and deterministic validation passed. The smoke fixture cleans up only its own synthetic account after assertions.

Then started the normal production FastAPI app through `scripts/integration.py serve-gemini`, with no provider override, one worker, retries disabled, and the dedicated `invoiceflow_step8_e2e` database. A separate production-preview React instance on 4175 proxied to backend 8002. `RUN_LIVE_GEMINI=1` plus `node scripts/verify-live-gemini.mjs` created a synthetic account through the UI and made **one real multipart upload**, without browser interception. It returned `201`, opened review, rendered the PDF canvas, and showed the extracted invoice number and total. A read-only PostgreSQL probe verified ownership, `needs_review`, two line items, original raw extraction, and `invoice.extracted` / `invoice.validated` audit events. Original document bytes remained browser-memory-only, as required. The live backend was stopped after verification; the existing deterministic services were preserved.

A subsequent read-only SQLAlchemy verification compared all 14 persisted header columns and both complete persisted line-item rows to the captured real browser response. They matched exactly. It also verified the source SHA-256, raw extraction preservation, invoice/audit ownership and absence of stored original bytes, then rebuilt validation input from those database values and reran the production deterministic validator: `passed`, zero issues. This made no additional Gemini request.

| Field | Expected and actual in both successful extractions |
|---|---|
| Vendor | `Northstar Cloud Hosting LLC` |
| Invoice number | `INV-2026-1042` |
| Invoice date | `2026-11-15` |
| Currency | `USD` |
| Subtotal | `1400.00` |
| Tax | `140.00` |
| Total | `1540.00` |
| Line 1 | Managed Kubernetes Cluster (Nov 2026); quantity `1.0000`, unit price `1200.0000`, total `1200.00` |
| Line 2 | Automated Encrypted Backup Storage; quantity `4.0000`, unit price `50.0000`, total `200.00` |

Offline comparison of the two captured **actual** responses against `DEMO_FIXTURES['northstar-clean']` verified all **14 non-confidence header fields** and both complete line-item objects exactly, including descriptions and nullable line taxes. Additional matched fields include vendor tax ID/email/address, due date, PO number, payment terms and discount. Both validation results were `passed`, with zero issues. Confidence was excluded from accuracy assertions. This demonstrates two successful extractions of one known synthetic PDF, not a general invoice-accuracy benchmark.

Request accounting: **two metadata GETs and four generation attempts total**. Two legacy-model attempts were rejected; two replacement-model extractions succeeded (backend smoke and React upload). Application retries were zero; the installed SDK uses one attempt when retry options are absent. No paid tier, billing activation, tools, grounding or paid fallback was used. No additional real requests were made during deterministic regression. Billing status was confirmed by the user, not inferred from the API key.

Reproduction commands are in [TESTING.md](TESTING.md). Actual sanitized evidence is [qa/step8/live-gemini-summary.json](qa/step8/live-gemini-summary.json); local screenshot/response are `.integration/live-gemini-browser.png` and `.integration/live-gemini-browser.json`; live JUnit is `.integration/gemini-results.xml`. Credentials and browser auth state are excluded from committed evidence.

Follow-up changed files: `backend/.env` (ignored local configuration only); `backend/.env.example` (model only); `backend/app/core/config.py`; `backend/scripts/integration.py`; `backend/tests/test_gemini_extractor.py`; `backend/tests/test_step8_integration_pg.py`; `frontend/scripts/verify-live-gemini.mjs`; `frontend/e2e/integration.spec.cjs`; `frontend/src/components/upload/{UploadSampleModal,FileDropzoneCard,ExtractionProgressPanel,DemoSampleFixtureList}.tsx`; `frontend/src/components/upload/UploadSampleModal.test.tsx`; `README.md`; `docs/TESTING.md`; this report; `docs/PROJECT-HANDOVER.md`; `docs/FRONTEND-IMPLEMENTATION-PLAN.md`; `docs/TASKS.md`; `docs/qa/step8/{summary,live-gemini-summary}.json`.

Follow-up regression results are recorded in the evidence summary. Backend deterministic suite: **109 passed, 1 intentional live skip in 24.50 s**; the added test covers the supported default and environment override. Typecheck, ESLint, Ruff and production build passed. The first frontend rerun caught the old model-specific progress-text expectation; it was corrected to the new truthful text and rerun, without removing the processing assertion. Live generation was not repeated for that copy-only correction.

| Follow-up command | Final observed outcome |
|---|---|
| `.venv/Scripts/python.exe scripts/integration.py gemini` with `RUN_LIVE_GEMINI=1` | 1 passed, 21 deselected, 4.72 s; actual Gemini |
| `node scripts/verify-live-gemini.mjs` with `RUN_LIVE_GEMINI=1` | Passed; one real React upload, actual Gemini and PostgreSQL |
| `.venv/Scripts/python.exe scripts/integration.py test` | 109 passed, 1 opt-in skip, 24.50 s; no real Gemini |
| `npm.cmd test` | 20 files, 131 passed, 12.56 s |
| `npm.cmd run test:e2e` | 6 passed, 39.0 s; deterministic provider |
| `npm.cmd run typecheck`, `npm.cmd run lint`, `.venv/Scripts/ruff.exe check .` | Passed |
| `npm.cmd run build` | Passed (`tsc -b`; Vite phase 888 ms) |
| `node --check scripts/verify-live-gemini.mjs`, `node --check e2e/integration.spec.cjs` | Passed |

An intermediate deterministic browser run failed because its logout helper assumed a workspace header would remain available after logout from protected settings. The observed login page was the existing authentication guard, not failed logout. The helper now verifies the actual `200` logout response and refresh-cookie removal, then explicitly opens the public dashboard and verifies Demo mode. No auth rule or application logout behavior was changed. The full six-case suite passed on rerun without retries. This correction is included in the changed-file list above.

## Remaining limits

No live Gemini verification blocker remains for this local configuration. Coverage is one synthetic PDF in local Chrome, not a general accuracy benchmark or verification of deployed Cloudflare/Render/Neon, other browsers or assistive technology. No original document survives browser memory loss by design. Password reset is covered through the safe backend outbox rather than browser email delivery. Step 9 security hardening/final QA and deployment remain separate work. Test data remains in the isolated test database; personal/development databases were unchanged. The ignored backend environment was deliberately corrected during this follow-up as described above.
