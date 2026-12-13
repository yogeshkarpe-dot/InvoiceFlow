# Product release candidate — Step 10.6D.1

## Current publication gate — owner confirmation received

2026-12-13: Owner explicitly confirmed the following live settings in chat. **Owner-confirmed evidence only; no authenticated dashboard inspection was performed.** Render connected branch `release/portfolio-v1-verified`, auto-deploy **Off**, deployed short SHA `bfe43db`; Cloudflare production branch `release/portfolio-v1-verified`, preview deployments **Disabled**. The short deployed SHA is consistent with the previously approved full bfe43db4c94c4984b3a6cd29d1f300caef173ed5; it is not an independent runtime attestation.

These settings establish isolation for publishing the new, unmerged `release/portfolio-v1-ux` branch: neither existing production branch/ref is moved; Render does not auto-deploy; Pages previews are disabled. Repository CI has test jobs only. No provider setting is changed and no production deployment is authorized. The owner has authorized the exact candidate commit/publication and matching remote CI. Prior isolation blockers below are historical and are superseded by this explicit confirmation.

The four checkpoint documentation updates are included intentionally: this report, deployment checklist, project handover and task tracker. Application/test/evidence contents remain unchanged from D.1 acceptance. The original manifest is preserved privately; only those four document hashes are refreshed in the 347-file/34-exclusion proposal. The two inventory files describe themselves without self-hashing. No extra paths are added.

Next: create the new candidate branch at current base c188705fbfe641f01b1b455d24589c25a5609409, stage exactly the reviewed paths, validate staged diff/whitespace/secrets/exclusions, then commit `fix: refine product usability, content and financial workflows`. Record the resulting full SHA afterward. GitHub CLI currently reports unauthenticated; Git push authentication is checked only after the authorized local commit. If it fails, preserve the commit and supply its exact push command. A new branch push alone does not trigger the main-only push workflow; an unmerged PR targeting main is needed for the three required jobs.

Production gate remains closed: no Render deployment, Pages promotion, main merge, environment/database change, paid resource or live Gemini request. No new candidate remote CI/preview success is claimed before publication. Step 10.6D.3 and 10.7 have not started. Immediate rollback ref remains release/portfolio-v1-verified at bfe43db4c94c4984b3a6cd29d1f300caef173ed5; original fallback remains release/portfolio-v1 at 927bdce62e042ad35e3340ad65de2d4f66445886.


## Step 10.6D.2 publication checkpoint

2026-12-13: **BLOCKED before staging/publication. NO-GO for Step 10.6D.3.** Owner's commit/publish/CI authorization is received, but the required deployment-isolation condition is not established. No commit, branch, PR, push or production deployment was made. No candidate SHA or new CI/preview result exists.

### Final inventory verification before metadata updates

All 347 included paths and 34 exclusions match the frozen D.1 inventory. Every applicable content hash matches (the two self-describing inventory files intentionally do not hash themselves). No unexpected changed/untracked path or staged path was found. File counts below are disjoint:

| Category | Files | Included bytes |
|---|---:|---:|
| Backend application | 5 | 63,206 |
| Frontend application | 66 | 661,817 |
| Automated tests | 23 | 311,934 |
| Configuration | 0 | 0 |
| Documentation | 12 | 402,419 |
| Screenshots and QA evidence | 241 | 34,080,227 |
| Other artifacts | 0 | 0 |
| **Total** | **347** | **35,519,603** |

Full included content is **33.87 MiB**, not the compressed Git pack/transfer size. Compared with HEAD file sizes, the uncompressed net increase is 34,403,074 bytes (32.81 MiB), subject to working-tree/HEAD line-ending normalization. New file content totals 34,361,187 bytes. Existing included HEAD file content totals 1,116,529 bytes; no tracked evidence was removed to reduce size.

Evidence includes **188 valid PNG files**, totaling 33,285,639 bytes. Largest files: `docs/qa/step10.6b/rejection.png` 502,040 bytes; `docs/qa/step10.6b/approval.png` 486,439 bytes; `docs/qa/step10.6a/activity.png` 464,651 bytes. None exceeds 1 MiB. Long full-page activity captures reach 1440×3076 pixels; these are compressed, readable workflow evidence rather than screen recordings, traces or dumps. Prior visual/sanitization review and a fresh bounded known-secret scan found no credential match or tracked real env file. This is not an exhaustive OCR or forensic privacy certification.

Byte-identical images/results occur across independently documented A/B/C/D checks and paired error states that intentionally display the same safe UI. They are retained as milestone-specific regression evidence with existing report links, not temporary duplicate exports. Git can reuse identical blobs; no exact pack-size claim is made. Intermediate `docs/qa/step10.6c/baseline.json` and all 33 status-only paths remain excluded. Actual environment files, auth artifacts/traces, databases, logs, dependency/build directories and ignored investigation tools remain excluded. No unrelated owner content was deleted or overwritten.

Preflight tooling/result is saved in ignored `.integration/rc-publication-preflight.py` / `.integration/rc-publication-preflight.json`; the public sanitized facts are recorded above. The original release manifest is deliberately not regenerated to silently absorb this checkpoint.

### Production isolation and authentication

| Check | Actual result |
|---|---|
| Repository / live remote refs | `https://github.com/yogeshkarpe-dot/InvoiceFlow.git`; main c188705fbfe641f01b1b455d24589c25a5609409; original rollback 927bdce62e042ad35e3340ad65de2d4f66445886; verified rollback bfe43db4c94c4984b3a6cd29d1f300caef173ed5. All preserved. |
| Proposed branch | `release/portfolio-v1-ux` absent locally/remotely; available, not created. |
| CI workflow | Required test jobs only; no production deployment job. New branch needs an unmerged PR targeting main to trigger this workflow. |
| Checked-in Render config | `autoDeployTrigger: off`, historical `branch: main`. Does not prove actual current dashboard branch or trigger. No blueprint applied. |
| Live Render settings | Not accessible; no authenticated connector. Current branch/auto-deploy value cannot be independently verified. |
| Live Pages production/preview settings | Not accessible; no authenticated connector. Production branch and preview runtime binding isolation cannot be independently verified. |
| Browser/native access | Both browser-control inventory and native computer-use window discovery fail with native pipe unavailable. No authentication or dashboard settings were automated. |
| GitHub CLI | `gh auth status`: not logged in. Remote ref reads succeed, but that does not establish write/PR authentication. No push attempted. |
| Index and commits | Empty index; no candidate commit/parent/change summary yet. Existing HEAD remains c188705fbfe641f01b1b455d24589c25a5609409. |
| Remote CI / Cloudflare preview | Not triggered; no matching candidate SHA/run/deployment URL to report. Older successful jobs are not candidate evidence. |

Read-only owner evidence needed to resume (no secrets, no settings changes):

1. Actual Render service `invoiceflow-api-k49h`: connected Git branch and auto-deploy value; confirm a push to the proposed new branch will not deploy production.
2. Pages project serving `invoiceflow-b6x.pages.dev`: actual production branch; confirm the candidate branch is not the production branch.
3. Preview branch controls: previews disabled, or the candidate preview lacks production backend/proxy bindings (or uses separately isolated non-production bindings). State variable names/status only; never supply secret values.
4. Restore GitHub CLI authentication locally with `gh auth login` for the authorized push and unmerged PR. Git transport write authentication may differ; no unauthenticated push test is used as an isolation check.

If those settings differ from the approved isolation policy, stop for a separately authorized settings decision; do not change them here. Once conditions are satisfied, resume the existing authorization, stage the exact reviewed paths, inspect staged diff/whitespace/secrets/exclusions, commit with `fix: refine product usability, content and financial workflows`, publish the new branch without changing either rollback branch, open an unmerged PR and verify all three exact-head CI jobs. The suggested branch supersedes the earlier naming pattern; it is not created until the commit workflow resumes. No manual push command with an invented SHA is supplied because no local candidate commit exists yet.

### Documentation provenance and next gate

This report, `docs/DEPLOYMENT-CHECKLIST.md`, `docs/PROJECT-HANDOVER.md` and `docs/TASKS.md` now contain owner-requested **post-preflight, uncommitted status metadata**. Their new hashes intentionally differ from D.1; application/test/evidence contents remain unchanged. The frozen manifest remains the original approval baseline. Review and refresh these four expected documentation hashes before staging; do not treat them as an unexpected application revision or claim any remote CI verification.

Fresh known-secret scan and unstaged whitespace check pass; **staged** review/scan remains pending because nothing is staged. No production calls, records, credentials or environment settings were changed. The accepted pytest advisory remains mitigated, not resolved. Local acceptance evidence remains valid for the unchanged application candidate.

**NO-GO for Step 10.6D.3** until deployment isolation, publication and exact-SHA CI gates pass. Production deployment is not authorized. Do not start Step 10.7 or request production execution on the basis of this blocked checkpoint.

Historical D.1 acceptance below remains valid for its stated local source snapshot.


## Review checkpoint and work plan

2026-12-13. Feature freeze; local acceptance/release preparation only. Preserve all owner and Step 10.6B/C work. No staging, commit, push, tag, deployment or production write is authorized here.

1. Review actual diff/inventory and remote refs, separate status-only/generated artifacts.
2. Run fresh deterministic backend, frontend, production-preview/browser, migration, dependency and secret checks.
3. Reconcile all 61 findings and four recommendations without counting rejected recommendations as implemented.
4. Record exact inclusion/exclusion manifest, compatible deployment/rollback plan and owner authorization gate.

### Acceptance correction identified before editing

**RC-01 — Medium, release acceptance blocker:** stale-update banner exposes `STALE_UPDATE` and its generic error text does not explain conflict recovery. Reproduction: edit an invoice after another update, save with the obsolete revision. Root cause: a hardcoded technical banner title and no specific presentation mapping for the existing conflict code. Proposed minimal correction: business-readable banner/recovery message, retain code/details and both existing recovery actions internally, add a no-code-leak assertion to the existing conflict regression. No change to revision checks, persistence, decision locking or schema.

### Initial test investigation

**RC-02 — Medium, release acceptance blocker:** the public sample dialog description still offers local file-format checking after C removed that chooser. Root cause: the top-level description was not updated with the body/control removal. Minimal correction: remove only the unavailable action promise; assert its absence alongside the existing no-public-file-chooser check. Sample processing and private upload stay unchanged.

The first fresh browser run passed five groups and failed three at uploads returning 429. The reused fixture API had accumulated prior verification requests in its process-local extraction budgets. Rerun on a fresh **isolated local** fixture process/preview; retain existing limits and assertions. This is not evidence of a production outage or a reason to weaken safeguards.

## Executive summary and scope

**Local acceptance candidate prepared for owner approval; publication and production deployment remain gated.** The combined B/C remediation contains capability-aware product copy, correct financial KPI destinations, safe error/validation/activity presentation, restrained authentication/review hierarchy, accessible tabs, guarded workspace changes and precise readable amounts. The two acceptance corrections above are presentation-only and regression-covered. No new feature, dependency, migration or hosting change was introduced in D.1.

The reviewed source snapshot is an **uncommitted working tree on `main`**, based on `c188705fbfe641f01b1b455d24589c25a5609409`. There is no candidate commit SHA or new release branch yet. No index mutation, commit, push, tag, PR or deployment occurred. Owner changes and the historical audit/evidence are preserved.

New D.1 application/test edits are limited to `frontend/src/pages/InvoiceReviewPage.tsx`, `frontend/src/lib/productMessages.ts`, `frontend/src/pages/InvoiceReviewPage.test.tsx`, `frontend/src/components/upload/UploadSampleModal.tsx` and `frontend/src/components/upload/UploadSampleModal.test.tsx`. RC-01 and RC-02 are **resolved and verified**; the rest of the application inventory is preserved B/C work.

## Release and rollback references

Live `git ls-remote origin` verified the repository `https://github.com/yogeshkarpe-dot/InvoiceFlow.git` and these branch tips:

| Reference | Full SHA | Assessment |
|---|---|---|
| Local `main`, remote `main` | `c188705fbfe641f01b1b455d24589c25a5609409` | Current source base; local B/C/D.1 changes not committed |
| `release/portfolio-v1-verified` | `bfe43db4c94c4984b3a6cd29d1f300caef173ed5` | Last approved production application; **immediate rollback target** |
| `release/portfolio-v1` | `927bdce62e042ad35e3340ad65de2d4f66445886` | Original older fallback; preserved unchanged |

The intervening `5295980f154bb64d820dc0a005aabc54c80bdecd` and `c188705…` commits contain documentation/evidence only. `git diff bfe43db… HEAD -- backend frontend render.yaml .github .nvmrc` is empty. The proposed application difference is therefore the current B/C/D.1 working diff plus explicitly listed new source/test files, not a previously deployed application change.

Read-only HTTPS checks found the production Pages HTML entry byte-identical to `https://cac5f46e.invoiceflow-b6x.pages.dev`, the previously verified deployment. Backend and same-origin health both return 200 with database `ok`, seeded demo true and live extraction false. The running backend has not acquired the new recovery capability field. **HTTP does not prove its Git SHA, Python version, plan or region:** the exact `bfe43db…`, Python 3.12.13, Free/Singapore and startup configuration remain prior owner-confirmed settings, not freshly inspected dashboard facts. [Sanitized observations](qa/step10.6d/production-readonly.json).

## Exact release inventory and review

The authoritative proposal is the [explicit inclusion/exclusion inventory](qa/step10.6d/release-inventory.md) and its [path/category/SHA-256 manifest](qa/step10.6d/release-inventory.json). It enumerates every actual changed or untracked candidate file, plus status-only exclusions. It supersedes historical B/C inventories for staging decisions; those inventories remain evidence of their own steps. No broad `git add .` is proposed.

Included scope:

- Application code: five backend capability/filter files, frontend capability/error presenters, scoped flagged-list/overlay handling, page/shared content, exact numeric display and review/context/tab refinements.
- Automated tests: the new PostgreSQL product regression, capability/presentation and UX tests, and existing frontend/browser tests updated for the changed UI. No test provider or test endpoint is added to production imports.
- Developer documentation: additive API contract and UX standards.
- Release documentation: A/B/C audit/remediation reports and current acceptance/handover/checklist/tracking changes, including this report.
- Sanitized QA evidence: historical A/B/C and fresh D.1 screenshots, explicit finding/content dispositions and safe JSON measurements/results. Sample documents/business identities are fictional; screenshots do not contain passwords or browser credentials.

Excluded scope:

- `docs/qa/step10.6c/baseline.json`, an intermediate investigation snapshot; retained locally.
- Files that appear modified in Git status but have no normalized `git diff HEAD` content change. These are individually listed as excluded, preserved owner/status-only paths, not silently restored or included.
- All actual `.env` files, secret stores, credentials, auth state/traces, database content/dumps, local logs, temporary investigation tools, `.integration`, virtual environments, caches, `node_modules` and `frontend/dist`.

No substantive unrelated owner content change was identified in the actual diff. No package manifest/lockfile, CI workflow, Pages Function, security core, auth service, database session implementation, model or migration content changed. Several shared primitive/auth files have status-only changes and are deliberately excluded.

Source review confirms the additive `flagged` predicate intersects mandatory workspace ownership filters and uses OR for calculation failures/possible duplicates. Client URL/cache/overlay/export filters preserve the same meaning. Health exposes booleans, not configuration values. API errors retain diagnostic fields internally but present known safe messages; the new conflict mapping keeps `STALE_UPDATE` internal. Capabilities fail closed when absent/invalid, without replacing the backend authorization gate. No debug console sink, unsafe HTML insertion or production import of the fixture SDK provider was found in the targeted source sweep.

## Audit reconciliation and product acceptance

The [61-finding/four-recommendation reconciliation](qa/step10.6d/finding-status.md) retains original IDs and final dispositions. All 61 original confirmed findings remain resolved within their audited scope and current regression coverage. RC-01/02 are additional acceptance misses, corrected here rather than hidden behind the previous counts. All **127** content occurrences retain their explicit [before/after dispositions](qa/step10.6b/content-dispositions.md), including five intentional internal-code/comment exceptions.

The four recommendations are **not** counted as additional resolved defects: UX-024 was selectively adopted (existing table retained; wholesale rewrite rejected), UX-042 calculation disclosure was implemented, UX-061 compact read-only decimals was implemented without rounding/edit precision changes, and UX-062 mobile tab hierarchy was implemented. No rejected part is described as verified implementation.

| Journey | Actual acceptance / evidence | Result |
|---|---|---|
| A Public visitor | Dashboard and two-record attention destination; sample review/correction/validation/approval; activity, CSV, independent visitor isolation and reset with before/after database-count equality. E2E-12 and attention-destination matrix. | PASS |
| B Authentication | New local synthetic account, empty workspace, login/invalid password, page-refresh restoration, profile/password navigation, logout and expired/revoked session handling. Recovery unavailable/invalid capability states checked separately. | PASS |
| C Private workspace | Deterministic upload, persistence, exact correction/revalidation, approval/rejection, audit and CSV, PDF/image/local reference, duplicate override, account switching and foreign-owner exclusion. E2E-02/03/04/05/06/07/08/09/10/11 groups. | PASS |
| D AI/capabilities | Enabled fixture SDK transport plus timeout/quota/malformed response cases; disabled/loading/malformed/missing/unavailable capability UI, truthful auth/empty/modal alternatives and explicit sample result. No live provider request. | PASS |
| E Financial correctness | Decimal precision/schema checks, required values distinct from zero, authoritative total discrepancy values, flagged OR set/pagination/count tests, date/currency intersections, duplicates, immutable decisions, concurrent/stale updates and rollback. | PASS |
| F UX/recovery | Linked keyboard tabs, dialog cancellation/focus return, dirty workspace cancel/confirm, one-request 43-second recovery, visible context, mobile/tablet routes and local 503 retry states. | PASS |

Current coverage includes **37 route/state captures**, **10 customer routes**, **seven viewports** (1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844, 360×800), and **78 responsive/capability checks**. The 78 comprise 70 route/viewport checks plus eight capability/private checks; they do not mean every state was tested at every viewport. [Core states](qa/step10.6d/coverage.json), [extra states](qa/step10.6d/coverage-extra.json), [matrix](qa/step10.6d/matrix.json). The screenshot capture waits for actual lazy dialogs/sample controls, rather than calling a dialog-loading placeholder the completed sample selection.

Visual inspection uses the existing identity/tokens and A/B/C evidence. Figma access was previously denied and was not retried without changed access. No pixel equivalence, comprehensive WCAG compliance, screen-reader certification, real customer research or new performance benchmark is claimed. Rare secondary copy preferences and further table-density tuning remain future improvements, not new release features.

## Fresh automated checks and production-build rehearsal

Environment: Windows, Python 3.12.13, supported installed Node 26.14.0; CI/Pages remain pinned to Node 22.24.0. Existing lockfile/dependencies used, no installation/upgrade. Remote Node 22/Linux compatibility is still a required **future exact-commit CI gate**, not inferred from this host. Backend installed versions are saved in the dependency audit; requirements remain the existing ranges, so byte-identical future Python resolution is not guaranteed by a lockfile.

The final frontend assets were built with `npm.cmd --prefix frontend run build`, then served through Vite **production preview** at `http://localhost:4178`, with the existing preview API proxy directed to the isolated deterministic backend `http://127.0.0.1:8004`. The backend uses `tests.e2e_app` only in the guarded test runner; runtime `app.main` never imports that provider. No real `.env` is rewritten. `TEST_DATABASE_URL` is explicitly the loopback `invoiceflow_step8_e2e` on 55433. Backend and browser database suites ran sequentially; final browser acceptance also runs without concurrent fixture writers.

| Working directory | Exact command/setup | Observed result |
|---|---|---|
| `backend` | Explicit isolated `TEST_DATABASE_URL`; `.venv/Scripts/python scripts/integration.py prepare` | Alembic upgrade head and idempotent local demo seed pass; no production target |
| `backend` | Same target; `.venv/Scripts/python scripts/integration.py test` | **158 passed, 1 intentional live-provider skip**, two existing dependency deprecation warnings; 23.12s |
| `backend` | `.venv/Scripts/ruff check .` | PASS |
| root | `npm.cmd --prefix frontend test -- --maxWorkers=2` | **153 passed**, 23 files; 35.12s after both corrections |
| root | `npm.cmd --prefix frontend run typecheck` | PASS |
| root | `npm.cmd --prefix frontend run lint` | PASS |
| root | `npm.cmd --prefix frontend run build` | PASS; lazy routes/charts/PDF worker emitted |
| `backend` | Same test DB; `E2E_BASE_URL=http://localhost:4178`, `E2E_BACKEND_PORT=8004`; `.venv/Scripts/python scripts/integration.py serve` | Fixture-only API startup and database readiness pass |
| `frontend` | `E2E_BACKEND_URL=http://127.0.0.1:8004`; `npm.cmd run preview -- --host localhost --port 4178 --strictPort --bypass-lock` | Actual production assets, direct routes/refresh and proxy exercised |
| `frontend` | Same test DB; `E2E_BACKEND_URL`, `E2E_BASE_URL` above; existing `PLAYWRIGHT_MODULE=D:/BulkBuy/frontend/node_modules/@playwright/test`; `npm.cmd run test:e2e` | **8 grouped tests passed in the final isolated run**, 52.3s |
| root | `node .integration/rc-browser.cjs`; `node .integration/rc-extra.cjs`; `node .integration/rc-matrix.cjs` | 31 + 6 states; 78 checks; zero matrix page errors |
| root | `node .integration/rc-interactions.cjs`; `node .integration/rc-conflict.cjs` | Keyboard/context/cold-start and safe conflict recovery pass |
| root | Isolated test DB; `backend/.venv/Scripts/python .integration/rc-local-schema.py` | Head/history/reflection/precision/ownership compatibility pass |
| root | `npm.cmd --prefix frontend audit --json` | Zero advisory findings |
| root | `.integration/audit-venv/Scripts/python -m pip_audit --path backend/.venv/Lib/site-packages --cache-dir .integration/pip-audit-cache --format json --output .integration/rc-pip-audit.json` | Existing pytest advisory only, returned twice by service; one unique affected package/advisory |
| root | `backend/.venv/Scripts/python backend/scripts/scan_secret_history.py --output-dir docs/qa/step10.6d` | Bounded local history/template/working-tree scan clean |
| root | `backend/.venv/Scripts/python .integration/rc-release-scan.py`; `git diff --check` | Known production secret/build scan and whitespace pass |
| root | `backend/.venv/Scripts/python .integration/rc-finalize.py` | New report/evidence links, finding/content counts and manifest checks pass |

The first stale fixture-server run had three expected-limit 429 failures; a subsequent concurrent capture caused the demo global-count assertion to detect that unrelated local fixture write. Both investigations are retained in ignored logs. Corrected sequencing/fresh local process, not weaker rate limits/assertions or skipped tests, produced the final green run. The initial audit command also needed a workspace cache and supported path-scan flags; the final audit above completed. These intermediate failures are not suppressed or represented as passing runs.

The controlled local dashboard response delay is **43 seconds**. The notice appears, one request completes, and the dashboard recovers automatically within its 60-second allowance. [Current interaction evidence](qa/step10.6d/interactions.json). This is a fault simulation, not a new measured Render cold start. No automatic mutation replay or keep-alive was introduced.

[Final verification summary](qa/step10.6d/verification-summary.json) consolidates the current run. The broader [evidence-link check](qa/step10.6d/evidence-links.json) covers all 19 proposed changed/untracked Markdown documents and 518 relative targets, with no missing files. It checks existence, not external URL availability or heading fragments.

Browser tests exercise lazy routes, refresh, authentication, demo/financial navigation, empty/error states, safe provider errors, PDF/image/Blob lifecycles and the checked-in CSP. Expected injected failures are distinguished from unexpected page errors. Local preview uses Vite's proxy; it is **not Cloudflare edge emulation**. Existing Pages Function unit tests separately verify allowlisting, streaming, status/download/cookie preservation, no-store, secret injection and unsafe-header stripping. Actual matching-release edge cookies/proxy need post-deployment verification later.

## Database and security compatibility

Expected and observed local/production Alembic head is `0003_user_auth_workspaces`; no migration/model diff exists from the deployed application. No new extension/schema requirement. Local reflection retains NUMERIC(14,2) amounts, NUMERIC(14,4) unit prices, NUMERIC(12,4) quantities and ownership/foreign-key/index constraints. [Schema verification](qa/step10.6d/local-schema.json). Existing transactional/concurrency/ownership regressions pass; financial calculations and approval restrictions were not changed.

One bounded production TLS connection used `SET TRANSACTION READ ONLY`, inspected head/counts/fingerprints and rolled back; no reset, migration, seed or application write. Observed demo counts **6 vendors, 8 invoices, 14 lines, 22 audit events**. Public vendor/invoice/audit fingerprints match Step 10.6; both private verification records match their prior IDs, terminal statuses and totals. Private count is two; no stored originals, active refresh sessions or invoice ownership violations. Development `.env` matches the prior byte hash. Production configuration explicitly loaded from the ignored production file passes `validate_runtime`, exact Pages origin and live-off checks; these local values are not represented as a fresh read of Render's environment.

Security review of the difference confirms unchanged Argon2id/JWT/session rotation/revocation, cookie flags, Origin/CSRF/proxy enforcement, ownership conditions, private cache restrictions, file limits, CSV protection and bounded AI policy. Existing HTTPS ASGI/PostgreSQL tests verify production security independent of the local preview's development cookies. Structured error codes remain internal. No server secret becomes a `VITE_*` build value. [Known-secret scan](qa/step10.6d/secret-scan.json), [history scan](qa/step10.6d/secret-history-scan.json), [local session cleanup](qa/step10.6d/local-session-cleanup.json). Scans are bounded known-value/pattern checks, not proof that every possible secret has never existed.

## Dependency advisory and residual risk

Fresh npm audit: zero reported vulnerabilities. Installed Python audit: **pytest 8.4.2**, `PYSEC-2026-1845` / `GHSA-6w46-j5rx-g56g` / `CVE-2025-71176`, **Moderate (CVSS 6.8)**. The service duplicates the entry; this is one unique advisory. [Official advisory](https://github.com/advisories/GHSA-6w46-j5rx-g56g) identifies a Unix temporary-directory attack and patch **9.0.3**. Current dev constraint is `<9.0.0`; the reported fix is not compatible with that range without a separate tested major-version decision. No dependency change was made under feature freeze.

pytest is installed in the development/test environment, not `backend/requirements.txt` used by Render. CI already uses a private `mktemp` directory, mode 700, and explicit `--basetemp`; this mitigates the documented shared default temp path. Windows local execution is not the Unix exploit environment. **Mitigated, not resolved.** Residual dev/CI risk remains if tests bypass that private-root procedure. This is the previously accepted portfolio exception, not a new clean-audit claim. [Fresh audit summary](qa/step10.6d/dependency-audit.json).

## Proposed commit, publication and deployment gates

Proposed exact commit message:

```text
fix: refine product usability, content and financial workflows
```

Owner approval must identify the included paths in the manifest and exclude its listed local/status-only artifacts. After approval, stage those exact paths only, inspect the staged diff and repeat the secret/whitespace checks before committing. If bytes differ from the reviewed manifest, investigate and reverify the affected scope rather than silently adding changes.

The exact release branch name **will be established only after the commit SHA exists**; proposed naming pattern `release/product-maturity-<12-character-new-SHA>`. Do not move either existing release branch. Do not push `main` or force-push. Existing CI triggers on pushes to `main` and PRs targeting `main`; pushing a new release branch alone does **not** prove it ran. Once separately authorized, publish the reviewed branch and open a PR targeting `main` to run all three required jobs. Verify the PR head full SHA and its check conclusions. Do not merge or deploy automatically. Confirm Pages automatic production/preview controls before publication so a Git push cannot accidentally deploy the candidate or expose production bindings to a preview.

Production remains a **separate owner gate after green exact-SHA CI**. Future authorized sequence:

1. Freeze the verified commit and retain the immediate `bfe43db…` rollback ref/deployments. No database migration or reseed.
2. Render: existing service only, Free/Singapore, root `.`, Python 3.12.13, one instance/worker, auto-deploy off, exact candidate SHA/branch. Build `pip install -r backend/requirements.txt`; start `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-proxy-headers --no-access-log`; health `/api/v1/health`. Preserve all secrets, pooled TLS Neon URL, source pool 2+1 and three exact frontend-origin settings. No migrations in build/startup.
3. Verify backend live-off/recovery capabilities, health/database readiness, direct bypass denial and new scoped attention filter before changing Pages. Old frontend works with the additive backend API.
4. Pages: existing project, exact same candidate SHA, root `frontend`, Node 22.24.0, build `npm ci && npm run build`, output `dist`, public API base `/api/v1`. Preserve server-only `BACKEND_ORIGIN=https://invoiceflow-api-k49h.onrender.com` and encrypted unchanged `PROXY_SHARED_SECRET`. Preserve `https://invoiceflow-b6x.pages.dev` as production origin; do not put backend credentials into frontend build settings. Confirm actual production promotion, not just a preview check.
5. Post-deploy: same-origin health, live-disabled/recovery-disabled copy, attention count/set, sample PDF/review/activity/CSV/reset, unauthorized/private/proxy denials, CSP/no-store and actual cookie/CSRF/session lifecycle where separately authorized. Compare production entry assets with the exact deployment URL. Read-only schema/public fingerprints and the two retained private records must remain unchanged. No new production synthetic writes are authorized by D.1.

Rollback: restore the matching **Pages frontend to `bfe43db…` first**, then Render to that exact revision if required, keeping all environment values and Neon data unchanged. The old frontend is compatible with the new additive backend during the rollback window. Use provider prior deployments when available, otherwise redeploy the unchanged `release/portfolio-v1-verified` ref. No downgrade/reset/reseed. Verify HTTPS, proxy/auth, demo counts and live-off again. `927bdce…` is an older fallback with known prior UX limitations, not the preferred immediate rollback. No provider setting or rollback was changed in this step.

## Owner acceptance and decision

No unresolved new code defect remains in the accepted synthetic portfolio scope after RC-01/02 verification. Accepted limits remain: hosted live extraction off; fictional sample processing; discarded originals/local reference only; unavailable default recovery email; process-local budgets; free-tier sleep/capacity; limited backup evidence; uncalibrated confidence values confined to disclosed export/diagnostic contexts; targeted accessibility/Figma coverage and the mitigated pytest advisory. No enterprise/commercial certification or unrestricted financial SaaS readiness is claimed.

**GO to request owner approval of this release inventory, commit and publication for matching remote CI. NO-GO for production deployment or final closure until their separate gates pass.** Approval is still required; none is inferred from local green checks. Step 10.6D.2, Step 10.6D.3 and Step 10.7 are not started. No commit SHA, new branch, remote CI URL or deployment result is invented for this uncommitted candidate.
