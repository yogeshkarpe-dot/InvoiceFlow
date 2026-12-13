# InvoiceFlow AI project handover

**Current status (2026-12-11): Step 10.1 preparation complete; Step 10.2 not started.** The historical Step 9 handover below is preserved. Current configuration/limitations and actual checks are in [preparation report](DEPLOYMENT-PREPARATION-REPORT.md), [runbook](DEPLOYMENT.md) and [checklist](DEPLOYMENT-CHECKLIST.md). Render Free blocks standard SMTP; recovery defaults to honest uniform503, live extraction stays off, originals are discarded. Latest committed CI is green at3bd04d5, but new changes require reviewed commit and green remote CI. No cloud resource, commit/push or deployment was performed.

Updated 2026-12-10. Step 9 local QA/security hardening is complete; release classification is **BLOCKED for durable/confidential private use**, with the synthetic public demo ready with documented limitations. See [release report](RELEASE-READINESS-REPORT.md), [deployment prerequisites](DEPLOYMENT-PREREQUISITES.md), [testing](TESTING.md), and preserved [Step 8 live results](INTEGRATION-TEST-REPORT.md). Step 10 has not started.

## Product and architecture

InvoiceFlow AI processes invoices through structured extraction, deterministic financial validation, duplicate detection, human review, approval/rejection, audit history, and CSV export. Anonymous visitors use synthetic fixtures and a browser-local sandbox; registered users have private workspaces.

The repository contains two deployable units: a React SPA in `frontend/` and one FastAPI modular monolith in `backend/`. PostgreSQL stores structured data. Gemini extracts fields; Python `Decimal` services decide arithmetic validity and enforce approval rules. No original invoice bytes are persisted in the MVP.

Installed stack: React 19, TypeScript 5.9, Vite 8, Tailwind 4, shadcn-style Radix primitives, Lucide, Recharts, and dynamically imported PDF.js; Python 3.12, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic, psycopg 3, and `google-genai`. The frontend uses custom hooks and a bounded workspace cache, **not TanStack Query**. Use the frontend lockfile as its version authority; backend requirements are ranges, with installed versions recorded in verification evidence.

## Progress

- Steps 1–6.8: requirements, design, backend, authentication, validation, duplicate detection, and approved brand/design handoff.
- Steps 7.1–7.10: frontend shell, auth, dashboard, invoice list/upload/review, decisions, audit/CSV, profile/security, and isolated public demo.
- Step 7.11: recovered route splitting, rendering/cache optimizations and UI polish; completed responsive/accessibility fixes and production-preview verification. Exact results and limitations are in the verification report.
- Step 8: real React/FastAPI/PostgreSQL integration; deterministic regression has 109 backend passes, 131 frontend passes and six grouped Chrome passes. All three migrations initialized an empty dedicated database. Live opt-in smoke and actual React upload also passed against Gemini and PostgreSQL: 14 header fields and both full line items exactly matched `samples/northstar_clean.pdf`, with zero deterministic validation issues. Two successful generations used `gemini-3.5-flash-lite`; two earlier legacy-model attempts were rejected. See the report for request accounting and evidence.
- Step 9: production configuration/proxy/CSRF/resource/file/schema/CSV/logging/recovery hardening; 148 backend passes + one live skip, 133 frontend passes, eight grouped Chrome passes, all static checks/build pass. Historical template/key scan found no exposure; model remains `gemini-3.5-flash-lite`, zero Step 9 real requests. One Moderate pytest development advisory remains mitigated. Original-document durability, confidential Free Tier use, production SMTP and deployed HTTPS behavior are explicit gates in the report.
- Next, separately authorized milestones: Step 10 free-tier deployment and resolution/verification of applicable release gates; Step 11 portfolio presentation. Neither was started.

## Environment and startup

Step 9 used a fresh deterministic API on8003 and production preview on4176 to load the hardening changes without disturbing existing8001/4174 services. These Step 9-only HTTP services were stopped after verification; PostgreSQL and pre-existing services were preserved. Use the consistent port overrides in TESTING.md when reproducing, or restart your own chosen development services to load current code. Production configuration now also needs the server-only proxy shared secret and explicit HTTPS/TLS settings; follow DEPLOYMENT-PREREQUISITES.md rather than historical environment examples.

**Step 8 environment supersedes the recovered service details below:** the old 55432/8000/4173 services were stopped on recovery. Testing created a separate loopback PostgreSQL 18 cluster at `.integration/postgres` on 55433 with `invoiceflow_step8_e2e`; test API is 8001 and production preview is 4174. Use `TEST_DATABASE_URL` and `backend/scripts/integration.py {prepare,test,serve,gemini}` as described in [TESTING.md](TESTING.md), rather than relying on `.env`. The test app is not the live-Gemini app. Run pytest and browser tests sequentially against a shared test database. No existing development/remote database or environment file was changed. Test accounts remain only in the dedicated database; generated artifacts and traces are ignored.

**Live follow-up:** the fresh key was initially entered into the tracked template, not the loaded environment. It was moved into ignored/untracked `backend/.env`; the template contains only its placeholder and the verified replacement model. The old `gemini-2.5-flash` metadata advertised generation but actual requests returned `404` for this key. Default/example/local model now use `gemini-3.5-flash-lite`; historical mocked fixtures remain unchanged. The user confirmed Free Tier with billing disabled. Real HTTP testing used `scripts/integration.py serve-gemini` (explicit `RUN_LIVE_GEMINI=1`, production app, no provider override) on 8002 and an isolated preview on 4175. The live backend was stopped after verification. Ordinary `serve`/`test` actions still clear the key and never call Gemini. No existing database or deployment was changed; only the local environment configuration was deliberately corrected.

Preserve existing `.env` files. `backend/.env` is read automatically, and process variables override it. It may target Neon even when local PostgreSQL is running. Choose the intended database explicitly before running integration tests. Do not copy `.env.example` over an existing configuration.

Requirements: Python 3.12, Node 22+ compatible with installed Vite (verification host: Node 26.14), PostgreSQL 16+ (local verification used PostgreSQL 18), existing dependencies, a valid `DATABASE_URL`, and an `AUTH_SECRET`. Live extraction additionally requires server-side `GEMINI_API_KEY`. `DIRECT_DATABASE_URL` is optional locally. For cookie refresh, include the exact frontend origin in `TRUSTED_ORIGINS` and `CORS_ORIGINS`; production requires secure cookies and the same-origin proxy. See [security](SECURITY.md) and [deployment configuration](DEPLOYMENT.md).

Two terminals from the repository root, using the existing environment:

```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --workers 1
```

```powershell
cd frontend
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open `http://localhost:4173`. Preview and dev both proxy `/api` to port 8000. For development use `npm.cmd run dev` (port 5173) and optionally Uvicorn `--reload`. Check `http://localhost:8000/api/v1/health`: `database=ok`, `demo_seeded=true` before testing. During takeover the existing services were reused without restarting them.

For a new environment only, install dependencies with `.venv/Scripts/pip install -r requirements-dev.txt` and `npm.cmd ci`. Apply existing migrations with `.venv/Scripts/alembic upgrade head`, then seed synthetic data with `.venv/Scripts/python -m app.demo.seed`. Do not reset an existing database. Migrations `0001`–`0003` remain unchanged.

## Directories and testing

| Path | Purpose |
|---|---|
| `frontend/src/pages`, `components`, `hooks` | Routes, UI, and request/state lifecycles |
| `frontend/src/contexts`, `lib` | Memory-only auth, demo sandbox, exact decimal helpers, workspace cache |
| `frontend/functions/api/[[path]].ts` | Production Cloudflare Pages same-origin proxy |
| `frontend/scripts/verify-step711*.mjs` | Scoped production-preview polish audits; existing external Playwright/axe tooling |
| `backend/app/api`, `services`, `models`, `schemas` | Routes, domain rules, persistence, API validation |
| `backend/alembic`, `backend/tests` | Schema history and backend/integration regressions |
| `samples`, `backend/app/demo` | Synthetic documents and deterministic fixtures/assets |
| `docs/qa/step711` | Screenshots and measured verification artifacts |

Frontend commands, from `frontend/`:

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

`npm run typecheck` checks the application project; bare `npx tsc --noEmit` targets a references-only root and is less useful. The build also checks the Vite/Node TypeScript project.

Backend commands, from `backend/`, with `DATABASE_URL` pointing to the intended migrated **test** database:

```powershell
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\pytest.exe -q -p no:cacheprovider
```

For the browser audits, set `PLAYWRIGHT_MODULE` to an existing `@playwright/test` installation, and `AXE_CORE_PATH` to an existing `axe-core/axe.min.js`. Chrome must be installed. From `frontend/`, run `node scripts/verify-step711.mjs` and `node scripts/verify-step711-flows.mjs`. `QA_ORIGIN` defaults to `http://localhost:4173`. The flows create disposable synthetic QA accounts and use demo fixtures. The live upload check expects Gemini to be unconfigured; do not run it against a deployment with live Gemini enabled. No new npm dependencies were introduced.

## Security decisions to preserve

Access tokens stay in application memory. Refresh tokens use rotating HttpOnly cookies; CSRF origin and double-submit checks remain enforced. Every private query is scoped to the authenticated user. Auth changes clear private cache entries and document blobs. Protected previews use authorized fetch and Blob URLs, never query-string tokens. CSV output neutralizes formula injection. Terminal decisions are immutable and audited transactionally. Public demo edits/reset are per-visitor `sessionStorage` overlays and do not mutate seeded rows or call Gemini.

## Design and limitations

Approved Figma: [InvoiceFlow AI](https://www.figma.com/design/B5MJC8igZp2LsCZFlr4Lc7). Exact frames: dashboard `7:3`, invoices `7:148`, review `7:306`, audit `7:428`, sign-in `30:271`, registration `30:308`, profile `30:413`, tablet review `8:108`, mobile review `8:171`, mobile list `8:206`, dashboard `8:245`, auth `30:486`, profile `30:512`. See [handoff](FIGMA-HANDOFF.md), [tokens](DESIGN-TOKENS.md), and [brand](BRAND-GUIDELINES.md). The Stream Fold identity, fonts, and palette were retained.

Step 7.11 originally had no live Gemini verification; that limitation is resolved by the Step 8 follow-up above. Live accuracy evidence covers two extractions of one synthetic PDF, not a broad benchmark. Session expiry in the browser was induced with failed API/refresh responses, rather than waiting 15 minutes. Browser checks used Chrome on Windows; Safari/Firefox, screen-reader testing, production cold starts, real mobile keyboards, and deployed Cloudflare proxy behavior remain later QA work. Automated accessibility results are not a claim of full WCAG compliance. Original private document previews intentionally disappear after session memory is lost.

Historical Step 7.11 context: the then-recovered local test cluster ran on 55432 and its verified database was `invoiceflow_e2e`; the separate `invoiceflow` database was not a valid test target in that cluster. Its data directory was outside the repository under Antigravity scratch storage. Step 8 did not remove or modify that directory; it initialized the separate cluster described above. No environment file, commit, push or deployment was changed.

Step 10.1A (2026-12-11): release review/local verification recorded in [RELEASE-GATE-REPORT.md](RELEASE-GATE-REPORT.md). Owner limitation acceptance, commit/push authorization and candidate remote CI remain pending. Step10.2 remains NO-GO; no staging, commit, push or deployment.

Final authorization update (2026-12-11, uncommitted reporting only): owner accepted portfolio limitations; approved 35-file release committed as 927bdce62e042ad35e3340ad65de2d4f66445886. Push blocked by missing GitHub credentials; no new remote CI run. All three jobs remain unverified for this SHA. Step10.2 NO-GO pending authenticated push and green same-SHA CI. See RELEASE-GATE-REPORT.md. No cloud provisioning/deployment.

Verified release update (2026-12-11; uncommitted reporting only): 927bdce62e042ad35e3340ad65de2d4f66445886 pushed to origin/main. All three required jobs completed successfully in https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48726932582. Owner accepted portfolio limitations; GO for separately authorized Step10.2 synthetic portfolio scope. No CI corrections needed; no cloud provisioning/deployment. Earlier authentication/NO-GO status is superseded. These final reports are not part of the CI-verified SHA; no recursive evidence commit.

Step10.2 (2026-12-11): authorized Neon-only provisioning is BLOCKED, not complete. Browser/native dashboard access unavailable; no project created or existing project identity verified, no credentials saved, no cloud migrations/seed/connectivity performed. Manual setup and pending gates: [NEON-DEPLOYMENT-REPORT.md](NEON-DEPLOYMENT-REPORT.md). Release927bdce preserved; Step10.3 NO-GO. No deployment/commit/push.

Step10.2 resumed (2026-12-11): Neon invoiceflow/PostgreSQL18.7 direct and pooled client TLS verified; migrations at0003_user_auth_workspaces, second upgrade no-op; synthetic counts6 vendors/8 invoices/14 lines/22 audits, idempotence and rollback pass; no users/private records/originals. Development env byte-identical, production credentials ignored/untracked. GO for separately authorized Step10.3 subject to dashboard Free/region/branch metadata confirmation. No deployment/commit/push. See [NEON-DEPLOYMENT-REPORT.md](NEON-DEPLOYMENT-REPORT.md); earlier blocked status superseded.

Step10.3 (2026-12-11): BLOCKED before Render service creation; dashboard/native control unavailable and production signing/proxy secrets missing. Exact manual config/env checklist and pending approved-SHA/origin/Neon dashboard gates in [RENDER-DEPLOYMENT-REPORT.md](RENDER-DEPLOYMENT-REPORT.md). Current HEADb3215cf changes docs only since approved927bdce; no application changes. No deployment/DB mutation/Gemini/commit/push. Step10.4 NO-GO.

Resumed Step10.3 configuration check (2026-12-11): secrets present/distinct/length-valid; runtime validation PASS, but exact non-placeholder frontend origin still unresolved. Release branch release/portfolio-v1 at approved927bdce proposed; NOT pushed, awaiting explicit authorization. Remote main=b3215cf documentation-only successor. No backend URL/deployment evidence; Step10.4 NO-GO. See RENDER-DEPLOYMENT-REPORT.md for complete non-secret settings and branch procedure.

Step10.3B (2026-12-11): authorized release/portfolio-v1 pushed and remote-verified at927bdce62e042ad35e3340ad65de2d4f66445886; main unchanged. Owner attests independent secure secrets; presence/distinctness/length pass. Pages project/origin not provisioned/verified: authenticated access unavailable; investigate creation without initial deploy, stop before Save and Deploy. Production origin file unchanged. Initial Render deployment NO-GO pending assigned-origin evidence/validation. See RENDER-DEPLOYMENT-REPORT.md. No app deployment/DB mutation/Gemini/new commit.

Step10.3C (2026-12-11): initial owner-performed Pages deployment now authorized and preflight-safe at approved927bdce/release/portfolio-v1. Build passed without backend bindings; five fail-closed cases502/zero upstream requests;13 targeted tests pass,65 assets secret-scanned clean. Manual settings/expected temporary API502 in RENDER-DEPLOYMENT-REPORT.md. No actual Pages URL/deploy evidence yet; production origins unchanged; Render NO-GO pending hostname/project/SHA verification. No Render/Neon/Gemini/code push.

Step10.3 resumed (2026-12-11): Pages https://invoiceflow-b6x.pages.dev HTTPS200 and approved927bdce provider check/deployment association verified. Only three ignored production origins updated; runtime/strict origin validation pass. Neon read-only TLS/head0003/counts6/8/14/22 unchanged. GO for owner manual Render release/portfolio-v1 Free Singapore deployment; dashboard control unavailable, backend URL/logs/smoke unverified. Step10.4 NO-GO pending backend success. See RENDER-DEPLOYMENT-REPORT.md. No DB mutation/Gemini/commit/push.

Step10.4 (2026-12-11): actual Render HTTPS health/DB/demo/proxy+B??earer denials/negative CSRF/recovery smoke pass; Neon unchanged. Pages same-origin health502 PROXY_MISCONFIGURED; owner must configure production BACKEND_ORIGIN and existing shared-secret binding then redeploy approved SHA. Render exact SHA/Python/start/log/account and positive browser/cookie evidence pending. See PRODUCTION-INTEGRATION-REPORT.md; Step10.5 NO-GO. No dataset writes/Gemini/commit/push.

Step10.4 resumed (2026-12-11): same-origin proxy/demo/PDF/public Chrome navigation now PASS,30 live assets scanned clean. Owner-authorized one synthetic auth account registration succeeded, session restoration blocked: deployed backend rejects actual Pages Origin403 Untrusted origin. Test sessions revoked; original financial/demo data unchanged. Owner reports Renderb3215cf, not approved927bdce. Exact Render origin correction, approved-SHA/runtime evidence, successful auth cookies and actual cold start pending. Step10.5 NO-GO; see PRODUCTION-INTEGRATION-REPORT.md. No code push/Gemini/paid change.

Step10.4B (2026-12-11): corrected legitimate origin acceptance now PASS (matching CSRF/no session401; foreign403). Health/demo/browser/proxy barrier and unchanged financial-data checks pass. Existing synthetic account reuse awaits credentials/reset permission; Render exact SHA/runtime/account metadata and idle cold start unverified. Reports updated; Step10.5 NO-GO. No new account/financial writes/Gemini/commit/push.

Step10.4C final (2026-12-11): production positive auth/cookie/CSRF/session rotation/logout/revocation PASS using same authorized synthetic user after private reset; financial/demo counts preserved, active sessions0. Actual930s idle wake observed42.922s then Pages health0.547s. Owner supplied live927bdce status and confirmed Python3.12.13/start/Free/Singapore/live-off (owner evidence, not direct platform inspection). GO for separately authorized Step10.5, NOT started. Details: PRODUCTION-INTEGRATION-REPORT.md. No code/security changes/Gemini/commit/push.

**Step 10.5 · 2026-12-12.** Production UAT verified the demo sandbox, PDFs, CSV, private authentication and session revocation in Chrome. Neon head and synthetic counts remained at baseline. Zero active test sessions or Gemini requests. The live-disabled upload message is misleading and a full cold start can require Retry. Private invoice workflows were blocked by the empty ledger and disabled intake. Direct access to the Figma canvas was unavailable. **NO-GO for Step 10.6.** See [evidence and remaining gates](PRODUCTION-UAT-REPORT.md).


Step 10.5A candidate adds backend policy discovery, fail-closed live intake, explicit synthetic sample access and a bounded 60-second dashboard read. Local PostgreSQL regression passed 151 tests with one intentional skip, frontend 140 tests and browser eight groups passed. See [remediation review](UAT-REMEDIATION-REPORT.md) for release inventory, production write proposal and remaining gates. Candidate is uncommitted and undeployed. Step 10.6 remains blocked.


Step 10.5B checkpoint ? remediation committed locally as `b684b0e160bb13f681e0df1c71f6600618cd4a0f`. Push blocked by GitHub credentials, exact-SHA CI and deployment pending. Two-invoice production retention plan is authorized but unexecuted. No production records changed. Step 10.6 remains NO-GO. See [release checkpoint and resume steps](UAT-REMEDIATION-REPORT.md#step-105b-release-checkpoint). This checkpoint update is uncommitted.


Step 10.5B resume on 2026-12-12 remains blocked by unavailable Git credentials in this execution context; GitHub CLI also reports no login. Existing candidate SHA and rollback ref unchanged. Fresh Python audit completed with only the existing pytest 8.4.2 advisory, duplicated by the service, still mitigated and unresolved. CI, deployments and authorized two-invoice verification await a successful push. NO-GO Step 10.6. See [the updated release checkpoint](UAT-REMEDIATION-REPORT.md). This documentation is uncommitted.


Manual-push verification found b684b0e on GitHub and documentation-only child db17c3d on main. Child CI run 48945687355 has backend/browser PASS and frontend FAIL at the attachment-control test. Awaited label checks prepared locally; all 140 frontend tests, TypeScript and ESLint now pass. Local remediation release branch prepared at b684b0e; remote push still lacks credentials. Original rollback ref preserved. No production deployment or two-invoice writes performed. NO-GO Step 10.6. See [the remediation checkpoint](UAT-REMEDIATION-REPORT.md).


Step 10.5B CI investigation identified exhausted document-response fixtures and asynchronous attachment rendering. Focused follow-up 5f46fbbdd28d6c650e46e6036d0a21a8edcb149e prepared in .integration/privacy-ci-release. Ten repeated focused tests and full Node 22.24.0 suite passed, 140 tests; static checks/build passed. Push remains blocked by unavailable Git credentials. Remote CI/deployment/production writes pending. Rollback preserved. NO-GO Step 10.6. See [investigation](UAT-REMEDIATION-REPORT.md).


Verified release bfe43db4c94c4984b3a6cd29d1f300caef173ed5 matches the local corrective application tree. Required CI run 48950626894 passed all three jobs. Cloudflare success is a preview; production assets remain old, and Render health lacks the new capability field. Local release/portfolio-v1-verified prepared, remote push blocked by credentials. Native dashboard control unavailable. Read-only Neon integrity and session cleanup baseline pass. Manual deployment steps in [the release report](UAT-REMEDIATION-REPORT.md) are now actionable. GO for manual deployment; NO-GO Step 10.6 until matched production revisions and authorized two-invoice UAT are verified. Updates remain uncommitted.


Step 10.5B completed production verification on 2026-12-12 at approved bfe43db4c94c4984b3a6cd29d1f300caef173ed5. Production and cac5f46e deployment entry bytes match; new backend capability is false, database healthy. Owner-confirmed deployed SHA/settings are distinguished from HTTP evidence. Authorized invoices 052f2917-8c26-4904-8b1e-7ce3f2ccf54b approved and 3d58c1b5-5e04-41d8-a575-c929885af34b rejected after edit/validation/audit/CSV/isolation checks. Public ledger fingerprints and counts remain unchanged; no stored originals or active test sessions. Controlled 42.922s delayed dashboard recovered automatically after 43.512s. Frontend secret scan 35 responses clean. Rollback branch preserved. GO for separately authorized Step 10.6 within accepted portfolio limits, not started. See [full evidence](PRODUCTION-UAT-REPORT.md#step-105b-completed-production-reverification). No Gemini/paid resources/code changes. Report updates remain uncommitted.


Step 10.6 final review completed 2026-12-12. No new confirmed Critical/High security issue. Accepted pytest advisory and process-local budgets remain documented. Warm production API sample 20/20 successful, median 112?152 ms; one earlier chart-wait timeout retained as a limitation. Isolated local security/concurrency/rollback checks 12 passed. Production records preserved, sessions0, history known-secret scan clean. See [security review](SECURITY-REVIEW.md), [performance report](PERFORMANCE-REPORT.md) and [operations runbook](OPERATIONS-RUNBOOK.md). GO for separately authorized Step 10.7 within synthetic portfolio limits, not started. No source/config/deploy/Gemini/paid change or commit/push.


Step 10.7 engineering closure prepared for v1.0.0. Final README, changelog, documentation index and acceptance matrix are complete. Backend153 passed/one live skip, frontend140, browser8, TypeScript/ESLint/Ruff/build passed. Production and rollback refs and retained synthetic data preserved. Proposed docs-only commit and annotated documentation-inclusive tag await separate approval; no commit/push/tag/release created. See [final release report](FINAL-RELEASE-REPORT.md). GO for engineering closure within portfolio limits. Step 11 is not authorized or started.
