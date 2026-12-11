# Integration testing

## Step 9 release/security verification

Current results and limitations: [release report](RELEASE-READINESS-REPORT.md), [deployment prerequisites](DEPLOYMENT-PREREQUISITES.md), and redacted [evidence](qa/step9/test-summary.json). Reuse Step 8.1 live Gemini evidence; ordinary regression makes no real provider requests and preserves the verified `gemini-3.5-flash-lite` configuration.

The existing commands below now include `test_step9_security.py` and `test_step9_security_pg.py`: production fail-closed configuration/proxy boundary, forwarded-IP spoofing, missing-origin CSRF, malformed/expired tokens, mass assignment, decimal bounds, image structure/dimensions, streamed body/admission limits, atomic quota accounting, expanded CSV bounds, safe logs/errors and SMTP-outage anti-enumeration. Existing transactional, race, account isolation, migration and recovery tests remain intact.

`frontend/src/lib/pagesProxy.test.ts` verifies proxy headers/cookies/configuration/errors without contacting any upstream host. `frontend/e2e/release-security.spec.cjs` adds two Chrome groups: actual local responses under checked-in Pages CSP (lazy PDF/mobile keyboard/performance) and backend-offline public-demo recovery. It does not fabricate successful extraction responses. Raw screenshots/traces stay ignored; only a synthetic performance summary is written to `docs/qa/step9/`.

The deterministic runner configures a bounded **20 provider attempts/minute** for the fast multi-failure matrix (the application default remains10; security tests independently test smaller minute/day limits). Browser visitors attach the synthetic test proxy secret with independent addresses, matching the new authenticated-forwarding contract. Never use this synthetic secret in production. No limiter-reset HTTP endpoint was added. Run with one worker; in-memory limits are not shared between processes.

To avoid disturbing existing services, Step 9 used `E2E_BACKEND_PORT=8003`, `E2E_BACKEND_URL=http://127.0.0.1:8003`, `E2E_BASE_URL=http://localhost:4176` consistently in API/preview/browser terminals, with the same dedicated `_e2e` database. Start preview with `--port 4176 --strictPort --bypass-lock`. No need to create or reset another existing cluster.

Secret inspection, from `backend/`, makes no network/provider request and emits counts/path labels only:

```powershell
.venv/Scripts/python.exe scripts/scan_secret_history.py
```

It checks all locally reachable text/config Git blobs for the configured Gemini key (if present), each historical template for non-placeholder keys, current candidate Git files for configured/common secret signatures, and ignored/untracked `.env`. It cannot establish absence from unreachable objects, remote refs not fetched, or every possible unknown secret format. Do not print `.env` or raw matching values to investigate. Rotate a credential if actual exposure is found; history rewriting requires separate permission.

Dependency checks: `npm.cmd audit --json` from `frontend/`; use an existing/disposable `pip-audit` installation to scan `backend/.venv/Lib/site-packages` via `--path`, not install audit tools into production runtime. Step 9 used `.integration/audit-venv/Scripts/python.exe -m pip_audit --path backend/.venv/Lib/site-packages --format json --output .integration/pip-audit-step9.json --progress-spinner off --cache-dir .integration/pip-audit-cache` from root. Advisory database access may require network approval. Preserve nonzero advisory results; the pytest development-tool finding is documented, not suppressed. CI creates a private owner-only temp parent and passes `pytest --basetemp` to mitigate the shared UNIX temp-root issue. This host's Windows tests do not prove the Linux GitHub workflow has run.

Additional fixtures: `backend/tests/fixtures/security/synthetic.jpg` is a deterministic 16×16 white JPEG created locally from a browser canvas (no customer data). Tests generate a huge-dimension PNG header, truncated containers and an adversarial text PDF in memory. Expected results are rejection before extraction for malformed/oversized images, successful validation for the JPEG, and adapter/schema authority isolation for the mocked adversarial response. These are security/parser tests, not live OCR accuracy assertions.

Step 8 uses the real production-built React SPA, FastAPI routes, SQLAlchemy, and PostgreSQL. Only the Gemini SDK transport is replaced in deterministic tests. Production code never imports the test app. See [results](INTEGRATION-TEST-REPORT.md), [test plan](TEST_PLAN.md), and [previous verification](STEP-7.11-COMPLETION-REPORT.md).

## Prerequisites and safety

Use Python 3.12 and `backend/.venv`, Node compatible with the installed Vite, npm and the existing lockfile, PostgreSQL, Chrome, and an existing `@playwright/test` installation. This host reuses `D:/BulkBuy/frontend/node_modules/@playwright/test` through `PLAYWRIGHT_MODULE`; no dependency was added. Other machines can point that variable at their existing installation, or use normal module resolution when already installed locally. The checked-in runner does not download browsers or packages.

The entry point requires an explicit `TEST_DATABASE_URL` whose database name ends in `_e2e`. It overrides both runtime and migration database targets without editing `.env`, generates an ephemeral signing secret, disables SMTP, and clears the Gemini key for ordinary tests. Cookie security stays automatic by environment, so production-cookie regressions still run unchanged. Only the explicit `gemini` and `serve-gemini` actions retain real provider configuration.

Do not run the pytest and browser suites simultaneously against the same database: pytest temporarily creates/deletes its own synthetic rows, while the browser demo test compares complete before/after row counts. Use separate dedicated databases if running them concurrently. Browser cases use unique accounts, separate contexts and independent synthetic proxy visitor addresses; existing rate limits remain enabled. Accounts and invoices remain only in the dedicated database. No reset, truncate or drop operation is part of the runner.

## Fresh local PostgreSQL setup (Windows)

The Step 8 cluster is separate from all existing development databases. From the repository root, these commands initialize a **new** cluster only; do not repeat `initdb` on an existing directory:

```powershell
& 'C:/Program Files/PostgreSQL/18/bin/initdb.exe' -D .integration/postgres -U invoiceflow_test --auth=trust --encoding=UTF8 --locale=C
& 'C:/Program Files/PostgreSQL/18/bin/pg_ctl.exe' -D .integration/postgres -l .integration/postgres.log -o '-h 127.0.0.1 -p 55433' start
& 'C:/Program Files/PostgreSQL/18/bin/createdb.exe' -h 127.0.0.1 -p 55433 -U invoiceflow_test invoiceflow_step8_e2e
$env:TEST_DATABASE_URL='postgresql+psycopg://invoiceflow_test@127.0.0.1:55433/invoiceflow_step8_e2e'
```

This passwordless cluster binds loopback only and holds synthetic test data. A normal existing dedicated PostgreSQL test database with credentials supplied privately through the environment is also supported. Windows sandbox restrictions may require approval to start PostgreSQL; no existing service should be stopped.

From `backend/`, with that environment variable set:

```powershell
.venv/Scripts/python.exe scripts/integration.py prepare
.venv/Scripts/ruff.exe check .
.venv/Scripts/python.exe scripts/integration.py test
```

`prepare` applies `alembic upgrade head`, idempotently seeds demo data, and generates documents in `.integration/fixtures`. On a new database this executes all three migrations. The pytest suite verifies reflected schema precision, nullability, defaults, indexes, foreign keys, unique constraints and revision. Existing PostgreSQL regressions additionally exercise constraints, ownership, authentication, reset outbox delivery and transactional workflows.

## HTTP/browser tests

Keep the backend test server running in a separate terminal, from `backend/`:

```powershell
.venv/Scripts/python.exe scripts/integration.py serve
```

It binds `127.0.0.1:8001`, with one worker. Override `E2E_BACKEND_PORT` when necessary. From `frontend/`:

```powershell
$env:E2E_BACKEND_URL='http://127.0.0.1:8001'
$env:E2E_BASE_URL='http://localhost:4174'
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run preview -- --host localhost --port 4174 --strictPort
```

From another terminal in `frontend/`, with `TEST_DATABASE_URL`, `E2E_BACKEND_URL`, and `E2E_BASE_URL` set consistently:

```powershell
$env:PLAYWRIGHT_MODULE='D:/BulkBuy/frontend/node_modules/@playwright/test'
npm.cmd run test:e2e
```

`E2E_BROWSER_CHANNEL` defaults to `chrome`. Tests use accessible labels/roles, condition waits, a promise gate for processing visibility and duplicate-click verification, and no sleep-based synchronization. Success responses come from the actual backend. Browser request interception is confined to controlled failure injection and holding/releasing the real upload request.

Failure screenshots and retained traces: `.integration/browser-results/`. JSON: `.integration/playwright-results.json`. HTML: `.integration/playwright-report/index.html`. Backend JUnit: `.integration/backend-results.xml`. These artifacts are ignored because traces can contain synthetic authentication traffic. Do not commit auth state or raw traces. The read-only Python probe compares browser results to PostgreSQL without exposing credentials.

## Separate opt-in Gemini smoke

From `backend/`, with a free-tier `GEMINI_API_KEY` configured privately, plus `TEST_DATABASE_URL`:

```powershell
$env:RUN_LIVE_GEMINI='1'
.venv/Scripts/python.exe scripts/integration.py gemini
```

This selects only the real smoke, removes the provider override, uploads `samples/northstar_clean.pdf`, and checks vendor, invoice number/date, currency, subtotal/tax/total, line quantities/prices/totals, deterministic validation and persisted values. Retries are disabled: at most one provider generation is requested. The test skips with a specific reason if the key is absent. Its JUnit report is `.integration/gemini-results.xml`, with synthetic field evidence in `.integration/gemini-smoke-observation.json`, separate from deterministic results. Ordinary regression runs always skip this test, even if a key exists in `.env`.

Configure the real key only in ignored `backend/.env` or process environment, never in the tracked `.env.example`. Restart the backend after environment changes because settings are cached in process. The verified default model is `gemini-3.5-flash-lite`. On 2026-12-10, the legacy `gemini-2.5-flash` metadata advertised generation, but actual generation returned `404` for the fresh key; metadata alone is not a compatibility test. Google documents the replacement's [PDF and structured-output support](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) and [free-tier pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite). Confirm the key's project is Free Tier with billing disabled before opt-in generation.

### Explicit live React upload

After the backend smoke, start the production app without the fixture provider, from `backend/`, with `TEST_DATABASE_URL` set:

```powershell
$env:RUN_LIVE_GEMINI='1'
$env:E2E_BASE_URL='http://localhost:4175'
.venv/Scripts/python.exe scripts/integration.py serve-gemini
```

This uses `app.main:app` on loopback port 8002, requires explicit opt-in and a loaded key, and uses the same isolated test DB. It does not install a provider override. In `frontend/`:

```powershell
$env:E2E_BACKEND_URL='http://127.0.0.1:8002'
npm.cmd run preview -- --host localhost --port 4175 --strictPort --bypass-lock
```

`--bypass-lock` allows this isolated second preview alongside the ordinary 4174 test preview; do not run concurrent builds. In another frontend terminal, set `TEST_DATABASE_URL` and the existing `PLAYWRIGHT_MODULE` path:

```powershell
$env:RUN_LIVE_GEMINI='1'
$env:E2E_BASE_URL='http://localhost:4175'
node scripts/verify-live-gemini.mjs
```

This makes exactly one browser upload without request interception, using a new synthetic account, and records the actual fields, validation, PostgreSQL probe and source preview. Evidence is `.integration/live-gemini-browser.json` and `.integration/live-gemini-browser.png`. It is never selected by ordinary Vitest/Playwright runs. Stop the live server after verification to avoid accidental extra quota consumption. The 2026-12-10 follow-up required two rejected legacy-model attempts and two successful replacement-model extractions; subsequent verification needs only the two successful-path requests, not model probing by repeated generation.

## Synthetic fixture inventory

| Fixture | Expected extraction and validation |
|---|---|
| `samples/northstar_clean.pdf` / upload name `valid.pdf` | Northstar USD, two lines, total `1540.00`; passes. Only the opt-in smoke measures real extraction against this source. |
| `samples/cascade_supply_eur.pdf` / `eur.pdf` | EUR `1011.50`; omitted optional values remain null. |
| `samples/metro_electrical_multipage.pdf` / `multipage.pdf` | Supported multipage PDF, Metro fixture, multiple lines; navigable PDF preview. |
| `samples/apex_freight_missing_tax.pdf` | Existing missing-tax fixture; extraction preserves null and validation detects the total mismatch. |
| `backend/tests/fixtures/integration/mismatch.json` → `.integration/fixtures/mismatch.pdf` | Subtotal `25000.00`, tax `4500.00`, discount `0.00`, total `30000.00`; `TOTAL_MISMATCH`, expected `29500.00`. Correcting resolves the block. |
| `backend/tests/fixtures/integration/missing.json` → `.integration/fixtures/missing.pdf` | Required invoice number/date/currency missing; nulls persist, validation blocks approval. |
| `.integration/fixtures/image.png` | Deterministically rendered synthetic PNG; mocked Apex response, real image validation/upload/preview. Not an image-extraction accuracy measurement. |
| Repeated valid bytes / changed business fields | Identical normalized vendor+number returns `409`; distinct identity with same hash flags an exact duplicate and requires override. Distinct bytes/vendor/total/date cases test near matching and correction recomputation. |
| `.integration/fixtures/corrupt.pdf`, `unsupported.txt` | Rejected before extraction. Existing boundary tests also cover spoofing, encryption, oversized and six-page PDFs, JPEG and unsupported formats. |
| Upload names `timeout.pdf`, `quota.pdf`, `malformed.pdf` | Valid synthetic bytes, controlled SDK timeout/429/malformed JSON; safe errors, no partial persisted invoice, successful later retry. |

The mock chooses a documented response by upload filename, independent of OCR. It invokes the production `GeminiExtractionProvider` parser and sanitization. Financial and authorization assertions are deterministic; mocked output is never evidence of live AI accuracy.
