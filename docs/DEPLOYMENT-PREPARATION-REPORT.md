# Step 10.1 — Production deployment preparation report

Date: 2026-12-11. Base revision: `3bd04d5a1be80c3d09fa12a7757298709118f85f`. Entry working tree was clean. All changes remain local and uncommitted. No infrastructure provisioned, deployment, resource deletion/reset, local-data migration, commit/push, paid activation, email delivery or real Gemini request occurred.

## 1. Release prerequisites

Step 9 is complete for a synthetic public demo with documented limits. H01–H03 application blockers are resolved; no confirmed Critical/High defect remains for that mode. H04 original-document durability and H05 confidential Free Tier processing remain open for broader private-use promises; preparation does not misrepresent these as fixed.

Latest GitHub run verified through the public GitHub API: **completed/success**, run [48705987550](https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48705987550), head `3bd04d5a1be80c3d09fa12a7757298709118f85f`. Earlier run48699214614 failed; latest Node/fixture CI repair is genuinely green. This evidence predates Step 10.1 modifications. No claim that the new browser job has run on GitHub.

Reviewed AGENTS.md, README, PRD, architecture, database design, API/security/deployment docs, handover, testing/integration/release evidence, tasks and workflow. Git status/history/diff reviewed, existing work preserved. Secret audit: no current-key history matches, no worktree secret matches, no tracked .env; 910 reachable text/config objects and six historical templates checked. Scope excludes unreachable objects/remote refs absent locally and unrecognized secret forms. Current production Vite build passes.

## 2. Proposed architecture

Cloudflare Pages Free SPA + Pages Functions same-origin API proxy → Render Free Python modular monolith → Neon Free PostgreSQL. Existing Google Gemini integration remains backend-only and disabled for initial public release. GitHub Actions supplies release gates; provider Git integrations deploy manually from reviewed main SHA. Provider subdomains and managed HTTPS; no purchased domain, paid storage/queue/auth/email or third service.

Official restrictions and source links were checked in [DEPLOYMENT.md](DEPLOYMENT.md). Render's standard SMTP block and unavailable Free release jobs materially change the old runbook. Native Render Python can access outside service root; root `.` is selected to include samples explicitly, rather than claiming those files are categorically inaccessible.

## 3. Files created and modified

The inventory at the end lists every Step 10.1 changed/new file. No existing secret env or migration history was edited. Historical Step 8/9 QA evidence is preserved; new secret/test evidence uses qa/step10. Browser performance output now uses ignored .integration instead of overwriting Step 9 evidence.

## 4. Exact Render configuration

`render.yaml`: Free web service, Python3.12.13, branch main, root `.`, `autoDeployTrigger: "off"`, health `/api/v1/health`.

Build: `pip install -r backend/requirements.txt`

Start: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-proxy-headers --no-access-log`

Runtime application directory remains backend. Root includes repository samples without moving/duplicating assets. No migration/seed/reload in build/start. Migrations are a single-operator trusted-local-checkout release operation over direct Neon TLS because Free lacks pre-deploy/shell/one-off jobs. Bounded upload/password/provider slots, connection pool and exports suit the512MB design target, but Linux RSS/CPU/OOM and hostile-PDF worst-case memory remain deployment acceptance, not proven capacity.

## 5. Exact Cloudflare configuration

Pages Git integration: branch main, root frontend, Node22.24.0, `SKIP_DEPENDENCY_INSTALL=true`, build `npm ci && npm run build`, output dist. `VITE_API_BASE_URL=/api/v1` only public app setting. Server-only `BACKEND_ORIGIN` and secret `PROXY_SHARED_SECRET`. Manual production deployment, previews disabled/isolated, Functions fail closed on quota exhaustion.

API-only `_routes.json`; no top-level404 so Pages SPA fallback works. Hash assets immutable, HTML revalidated, CSP/HSTS/frame/nosniff/no-referrer policy retained. PDF worker1,271,915 bytes, all emitted assets under25MiB; lazy route/chart/PDF chunks remain self-hosted. Actual Pages deep-link/edge deployment checks are pending; Vite preview and Chrome direct navigation work locally.

## 6. Neon requirements

Clean dedicated Free DB; PostgreSQL16 matches CI,18 matches local verification (Neon changelog confirms both). TLS pooled URL for runtime, TLS direct URL for migrations; psycopg3 scheme normalization, reserved-password URL encoding. Runtime pool2 + overflow1, checkout/connect timeout10s, pre-ping, recycle300s, prepare_threshold=None. Alembic NullPool and direct override remain; head0003_user_auth_workspaces. No schema changes or copying development records.

Pre-ping recovers stale checkout connections; in-flight failures require deliberate retry rather than blind mutation replay. Free scale-to-zero/storage/compute/egress apply. Explicitly approve repository synthetic seed, then run `python -m app.demo.seed` after migration. AUTO_SEED_DEMO_ON_STARTUP is unused by startup; it must not be relied upon.

## 7. Environment checklist

Actual names/values/purpose are fully listed in [production template](../backend/.env.production.example) and [runbook](DEPLOYMENT.md): application/logging, pooled/direct DB, independent AUTH_SECRET/PROXY_SHARED_SECRET, JWT issuer/audience/HS256/TTLs, Secure/Lax cookie names, exact trusted/CORS/frontend HTTPS origins, verified Gemini model/key/live switch/attempt/concurrency/timeouts, upload/page limits, disabled dev bypass, unused storage/seed settings and existing SMTP configuration. No invented storage or email provider variables. Pages settings distinguish VITE public values from server-only bindings. Production secrets remain separate and absent from Git.

## 8. API proxy

Implemented and corrected. Finite implemented routes/methods, fixed validated HTTPS upstream, preserved encoded query parameters and request/response streams, multipart/JSON/binary/CSV, authentication/CSRF/origin/cookies, status/download headers and distinct multiple cookies via modern getSetCookie or Workers getAll. Redirects not followed; hop-by-hop/Connection-nominated/spoofed forwarding and secret headers removed. Server supplies trusted IP/shared secret. Private no-store enforced, sanitized502/config/timeout failures, no mutation retries. Unknown404/method405. Tests cover these boundaries without real upstream calls. Actual edge runtime/multi-cookie behavior is a future deployed smoke gate.

## 9. Documents

Original bytes intentionally not retained in DB or filesystem. Existing BYTEA model is unused; metadata/extraction/audits persist in PostgreSQL. Browser Blob preview requires reattachment after lost session memory. Owned retrieval501, foreign404; this remains unchanged after restart/redeploy. No dependence on Render ephemeral disk for durable data. MAX_LIVE_STORAGE_BYTES is not an enforced working storage quota. Durable review remains a separate blocked promise, not an excuse to add paid storage.

## 10. Authentication

Production Settings construction and FastAPI lifespan exercised with HTTPS ASGI and actual isolated PostgreSQL. Registration, Secure host-only refresh/CSRF cookies, CSRF denial, refresh restoration, Bearer session, change password, logout/login and fixture review/CSV pass. Access tokens remain memory-only; PostgreSQL refresh rotation/isolation/race regressions pass. No weakened security. ASGI HTTPS is not provider TLS/certificate/browser proof: test engine is the existing dedicated loopback DB while production Settings use TLS-valid URL syntax. Actual deployed same-origin HTTPS cookie/CSRF verification remains mandatory.

## 11. Gemini safeguards

Model gemini-3.5-flash-lite preserved, existing live evidence retained, zero new real requests. Initial deployment has LIVE_EXTRACTION_ENABLED=false and no key; actual adapter rejects private extraction. Demo replay consumes no provider quota. Per-account10 uploads/minute, app attempts10/minute100/rolling24h, concurrency1,30-second timeout, bounded<=1 retry (deployment0); failures/retries counted. Global limits are per process/reset on restart, so no unrestricted public live usage is approved. Free Tier data/age/geography terms require synthetic/non-confidential input and audience controls before any future activation. Existing UI disclosure retained.

## 12. Recovery

Default **unavailable** on Render Free, which blocks standard SMTP25/465/587. Production with empty SMTP_HOST now returns uniform503 PASSWORD_RECOVERY_UNAVAILABLE before user lookup/token creation; existing UI shows the honest error, not inbox confirmation. Local dev/test outbox and existing configured SMTP outage anti-enumeration behavior retained. No raw tokens in production logs/responses. No real mail sent, free relay selected or paid subscription added. Nonstandard-port no-cost TLS delivery could fit existing settings but is not verified. Functional account recovery remains blocked until such delivery is proven or limited portfolio-account use explicitly accepted/disclosed.

## 13. Exact checks and observed results

Windows host: Python3.12.13, local Node26.14.0; CI/Pages pinned22.24.0 (prior committed compatibility fix green). Tests use only dedicated invoiceflow_step8_e2e at127.0.0.1:55433 and synthetic accounts/documents. Existing cluster started without reset or deletion. Backend/browser suites run sequentially. Task-started API/preview services were stopped after verification; the isolated PostgreSQL cluster was restored to its initial stopped state.

| Command (working directory) | Observed result |
|---|---|
| `.venv/Scripts/python.exe scripts/integration.py prepare` (backend; explicit TEST_DATABASE_URL) | Migration/seed/fixture preparation passed; head0003. |
| `.venv/Scripts/ruff.exe check .` (backend) | Pass. Initial long-line error corrected, final pass. |
| `.venv/Scripts/python.exe scripts/integration.py test` (backend; explicit TEST_DATABASE_URL) | **151 passed, 1 intentional live skip**, two existing upstream deprecation warnings. Production rehearsal included. |
| `npm.cmd run typecheck` (frontend) | Pass. |
| `npx.cmd tsc --noEmit` (frontend) | Pass; build also checks project references. |
| `npm.cmd run lint` (frontend) | Pass. |
| `npm.cmd test` (frontend) | **137 passed,21 files**; includes6 proxy tests. |
| `npm.cmd test -- --run src/lib/pagesProxy.test.ts` (frontend, before final legacy-cookie addition) |5 passed; final full suite covers sixth test. |
| `npm.cmd run build` (frontend) | Pass; final build531ms after typecheck; PDF worker/chunks/assets emitted. |
| `npm.cmd run preview -- --host localhost --port 4176 --strictPort` (frontend, E2E_BACKEND_URL8003) | Built SPA served; direct route/browser workflows pass. |
| `.venv/Scripts/python.exe scripts/integration.py serve` (backend, E2E_BACKEND_PORT8003/E2E_BASE_URL4176/TEST_DATABASE_URL) | Deterministic API startup/DB check pass. |
| `npm.cmd run test:e2e` (frontend with PLAYWRIGHT_MODULE existing1.63.0, E2E URLs8003/4176, explicit TEST_DATABASE_URL) | **8/8 groups passed in40.1s**. Browser warns only inherited NO_COLOR/FORCE_COLOR conflict. |
| `.venv/Scripts/python.exe scripts/scan_secret_history.py --output-dir ../docs/qa/step10` (backend) | Exit0, no known-key/worktree matches or tracked secret env; redacted evidence saved. |
| `npm.cmd audit --audit-level=high` (frontend) | Exit0, zero vulnerabilities. |
| `.integration/audit-venv/Scripts/python.exe -m pip_audit --path backend/.venv/Lib/site-packages --format json --output .integration/pip-audit-step10.json --progress-spinner off --cache-dir .integration/pip-audit-cache --timeout 10` (root) | **Exit1 retained**: two duplicate feed records for one known pytest8.4.2 development-only advisory PYSEC-2026-1845/GHSA-6w46-j5rx-g56g/CVE-2025-71176; fix9.0.3. No runtime-package finding. Existing CI private mktemp/basetemp mitigation retained; no claim of clean Python audit. |
| PyYAML safe_load of render.yaml and ci.yml + free/manual/one-worker/no-migration command assertions (root Python inline check) | Pass; syntax/invariant check, not remote provider schema validation. |
| `git diff --check` (root) | Pass; harmless local LF/CRLF notices. |

Initial production-rehearsal failures were test setup issues: inherited non-TLS DIRECT_DATABASE_URL in the production helper and stale pre-password-change access token used for logout. Fixtures now explicitly isolate migration settings and use rotated token, matching actual frontend behavior. Production security was not weakened. First sandbox Python-audit attempt could not read cache and was interrupted; approved rerun completed with the nonzero advisory finding above. No swallowed test error/relaxed assertion.

Not exercised: actual Cloudflare runtime/CPU, provider network TLS, Neon pooler/cold activation, Render Linux build/memory, real deployment cookies/SMTP, Firefox/Safari. Local Node22 re-run of these new tests was not performed; remote same-SHA CI is a release gate. Backend requirements remain existing ranges, so actual resolved deployment dependencies must pass checks; no reproducibility claim beyond current environment/frontend lockfile.

## 14. Remaining blockers

1. Reviewed local changes need authorized commit/push and all three green GitHub checks on that exact new SHA. Current green run is the starting revision only; no unauthorized push was made.
2. Step 10.2 needs explicit authorization, exact provider names/credentials/free-plan review and synthetic seed approval. No secret/account settings are invented or created by preparation.
3. Unavailable recovery, discarded originals and no confidential/live public AI must be accepted/disclosed for limited portfolio scope; otherwise resolve them before account-bearing/private-use launch.
4. Actual deployed HTTPS/proxy/cold-start/memory/free-usage acceptance remains to be performed during Step 10.2 before public sharing. These cannot honestly be certified from local tests.

No new confirmed Critical/High application defect for the restricted synthetic mode. Existing dev pytest advisory is mitigated/retained, not silently fixed or suppressed.

## 15. Recommendation

**NO-GO to execute Step 10.2 now:** new deployment changes have not passed remote CI on a release commit, and limited launch scope/recovery/seed decisions require explicit authorization. **Step 10.1 preparation is complete.** After review, authorized commit/push, three same-SHA green checks and acceptance of the synthetic-only limitations, the prepared plan can proceed to separately authorized Step 10.2. Durable/confidential private production remains NO-GO. Do not provision/deploy automatically.

## Complete file inventory

Generated below from final Git status; all are local changes for this milestone.

- `.github/workflows/ci.yml`
- `.gitignore`
- `README.md`
- `backend/app/api/routes/auth.py`
- `backend/app/core/config.py`
- `backend/app/db/session.py`
- `backend/scripts/scan_secret_history.py`
- `backend/tests/test_step9_security.py`
- `docs/API_CONTRACT.md`
- `docs/DEPLOYMENT-PREREQUISITES.md`
- `docs/DEPLOYMENT.md`
- `docs/PROJECT-HANDOVER.md`
- `docs/SECURITY.md`
- `docs/TASKS.md`
- `docs/TESTING.md`
- `frontend/.env.example`
- `frontend/e2e/integration.spec.cjs`
- `frontend/e2e/playwright.config.cjs`
- `frontend/e2e/release-security.spec.cjs`
- `frontend/functions/api/[[path]].ts`
- `frontend/public/_headers`
- `frontend/src/lib/pagesProxy.test.ts`
- `backend/.env.production.example`
- `backend/tests/test_step10_deployment_pg.py`
- `docs/DEPLOYMENT-CHECKLIST.md`
- `docs/DEPLOYMENT-PREPARATION-REPORT.md`
- `docs/qa/step10/browser-performance.json`
- `docs/qa/step10/dependency-scan.json`
- `docs/qa/step10/secret-history-scan.json`
- `docs/qa/step10/test-summary.json`
- `frontend/.dev.vars.example`
- `frontend/public/_routes.json`
- `render.yaml`
