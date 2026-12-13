# Step 10.5A candidate review

The working candidate adds authoritative `live_extraction_enabled` health metadata, hides private upload until an explicit boolean true is received, and explains intentional disablement. Absent, malformed and failed capability responses keep intake closed. Existing public sample access is offered through a sign-out action, preserving workspace boundaries. Genuine provider errors and upload timeouts retain their existing handling. A policy-specific error is now explained accurately if policy changes after discovery.

Dashboard GET requests now allow 60 seconds for a cold start. The existing progress notice remains, with one bounded read and manual Retry on failure. Upload retry and reconciliation logic are unchanged. No automatic replay of writes or keep-alive was added.

## Verification

| Check | Actual result |
|---|---|
| Isolated PostgreSQL suite | `TEST_DATABASE_URL=postgresql+psycopg://invoiceflow_test@127.0.0.1:55433/invoiceflow_step8_e2e` with `backend/.venv/Scripts/python.exe backend/scripts/integration.py test` passed 151 tests, one intentional skip. |
| Added capability schema tests | Two passed. |
| Frontend | `npm test -- --reporter=dot` passed 140 tests, including disabled, missing and unavailable capability responses. Existing enabled upload, provider error, sample and retry tests passed. |
| Browser regression | `npm run test:e2e` with the documented local fixture server and preview passed all eight groups. Private upload/persistence, financial correction, approval/rejection, audit, CSV and account isolation exercised existing authenticated APIs with a deterministic provider. |
| Static/build | TypeScript, ESLint and production build passed during the candidate run. Ruff passed before the additional schema test, whose import ordering was then corrected with Ruff. |
| Visual | Existing Step 10.5 screenshots are the before evidence. Candidate captures belong under `docs/qa/step10.5a`. Direct Figma canvas access remains unavailable. No pixel-perfect claim. |

No production writes, Gemini requests, deployment, commit or push occurred. Existing deployment reports and local work were preserved. The candidate is not the approved deployed revision.

## Production verification proposal requiring separate authorization

No existing private synthetic import endpoint exists. Public `/demo/extract-sample` deliberately creates browser-only sandbox state. Local tests replace the extraction provider inside the test application. That mechanism must remain local.

Proposed production scope is two clearly labelled synthetic private invoices owned exclusively by the existing synthetic verification account, each with two line items, one new synthetic vendor if needed, and ordinary workflow audit events. Use the existing service-layer persistence function through a one-time authenticated-owner maintenance script with deterministic fixture results. Keep live extraction disabled and add no HTTP route. Record exact created IDs privately and verify ownership before every operation. Edit and correct the first invoice, validate and approve it. Validate and reject the second invoice. Inspect corresponding audit events and authenticated CSV, and verify anonymous and other-workspace access are rejected.

Cleanup must use the recorded IDs in a transaction after a fresh ownership check. Because terminal decisions and append-only audits have no supported deletion workflow, the preferred cleanup is to retain those two explicitly synthetic records and their audit trail in the verification workspace, revoke sessions and discard the password. This needs explicit acceptance of permanent synthetic test records. If the owner requires deletion, a separately reviewed cleanup procedure and authorization are needed before inserting anything. Shared demo records and all other accounts remain outside the plan.

## Release review

Proposed message is `fix: respect extraction capabilities and accommodate backend cold starts`.

Candidate application inventory consists of `backend/app/api/routes/health.py`, `backend/app/schemas/health.py`, `backend/tests/test_extraction_capability.py`, `frontend/src/components/upload/UploadSampleModal.tsx`, its test file, `frontend/src/hooks/useInvoiceExtraction.ts`, `frontend/src/services/dashboardApi.ts` and `frontend/src/types/api.ts`. Documentation includes the API contract, this report, the production UAT report, deployment checklist, handover and task tracker. Existing uncommitted Step 10.4 reports and Step 10.5 screenshots require independent inventory review before staging. Ignored env files, credentials, local scripts, logs, dependencies and build output stay excluded.

Focused local browser validation passed the disabled desktop/mobile state, sign-out access to synthetic samples and a 42.922-second delayed dashboard response that recovered automatically. Screenshots exposed residual live-pipeline prose, which was replaced with synthetic browser-session scope. The final static/build and frontend checks were repeated after that copy correction.

Obtain commit/push authorization, verify CI on the new SHA, approve that new revision for deployment, deploy backend first to expose the new capability, and deploy Pages at the same candidate SHA. An older backend response safely leaves intake closed. Repeat production read-only and auth smoke before separately authorized synthetic record verification.

**GO for owner review of the local candidate. NO-GO for deployment and production UAT reverification until a new release is authorized, committed, CI-verified and deployed.** Production synthetic writes require separate approval of the exact plan above. Direct Figma comparison remains limited to available handoff documentation and screenshots. Step 10.6 remains blocked.


## Step 10.5B release checkpoint

Owner authorized release, deployment after green CI, and retention of exactly two synthetic private invoices with their related records in the existing verification workspace.

Reviewed and committed candidate is `b684b0e160bb13f681e0df1c71f6600618cd4a0f` with message `fix: respect extraction capabilities and accommodate backend cold starts`. The commit contains 47 reviewed files, including the historical rollout reports and sanitized before/after captures. Inventory is available with `git show --stat b684b0e160bb13f681e0df1c71f6600618cd4a0f`. No schema migration is required. Backend capability response is additive. The frontend fails closed against an old response. Existing cancellation flows through the dashboard GET and its timeout is bounded at 60 seconds.

Final staged known-secret scan covered all 47 files with zero matches; real env files remain ignored and untracked. Whitespace passed. npm audit reported zero vulnerabilities. The fresh Python requirements audit did not complete and was stopped after prolonged dependency resolution. The previously documented pytest advisory remains mitigated and unresolved; a fresh Python advisory assessment remains pending.

The authorized `git push origin main` could not authenticate. A bounded noninteractive retry returned `Cannot prompt because user interactivity has been disabled` and `unable to get password from user`. Remote main remained `b3215cf1f7d2d203d89c986090edf7e26a0cdcf3`; the new SHA has no GitHub Actions run. Original rollback ref `release/portfolio-v1` remains `927bdce62e042ad35e3340ad65de2d4f66445886`. No remote revision was replaced and no deployment was initiated. Documentation appended after this commit is uncommitted checkpoint evidence.

### Resume instructions

1. Restore GitHub authentication through Git Credential Manager on this machine, then run `git push origin main`. Verify remote main equals the complete candidate SHA above.
2. Find the CI workflow for that exact SHA in GitHub Actions. Require Backend Lint, Migrate & Test, Frontend Typecheck, Test & Build, and Browser Integration (Synthetic) all to succeed. Resolve any failures before deployment.
3. In the existing Render Free Singapore service, keep auto-deploy Off. Select a source branch containing the candidate SHA and use Manual Deploy of that specific commit. Keep the approved Python/build/start settings and every production secret and origin. Confirm health reports `live_extraction_enabled=false`, database ok and Gemini unconfigured. No migration or reseed.
4. In the existing Pages project invoiceflow, keep the free plan and automatic deployment protections. Deploy the same verified candidate SHA from a branch containing it, preserving BACKEND_ORIGIN and encrypted PROXY_SHARED_SECRET and existing frontend build configuration. The original release/portfolio-v1 ref still points to the rollback revision, so deploying that ref would not release this candidate. Confirm the displayed source SHA before triggering deployment.
5. Supply nonsecret deployment confirmations for both services. Resume production verification only after both deployed SHAs match the new candidate. Then execute the approved two-invoice plan, record identifiers and ownership, retain the two synthetic records and audit trail, and revoke temporary sessions.

**NO-GO for Step 10.6.** Push authentication, new-SHA CI, fresh Python audit, matched deployments and production reverification remain pending. No production invoice records or credentials were changed in this substep. Zero Gemini calls and no paid resources.


Step 10.5B authentication recheck on 2026-12-12 retained local commit `b684b0e160bb13f681e0df1c71f6600618cd4a0f` and all six uncommitted checkpoint documents. Repository identity is `https://github.com/yogeshkarpe-dot/InvoiceFlow.git`. A fresh authorized push with noninteractive credentials failed with `Cannot prompt because user interactivity has been disabled` and `unable to get password from user`. The installed GitHub CLI at `C:/Program Files/GitHub CLI/gh.exe` independently reports no logged-in GitHub hosts. Authentication remains unavailable to this execution context. Remote main remains `b3215cf1f7d2d203d89c986090edf7e26a0cdcf3`; rollback ref `release/portfolio-v1` remains `927bdce62e042ad35e3340ad65de2d4f66445886`. No duplicate commit or force-push.

Fresh Python audit completed successfully as an audit operation after allowing advisory network access. Command was `.integration/audit-venv/Scripts/pip-audit.exe --path backend/.venv/Lib/site-packages --cache-dir .integration/pip-audit-cache --timeout 10 --format json --output .integration/remediation-pip-audit-installed.json`. Its exit code was 1 because the installed development environment still contains pytest 8.4.2 with PYSEC-2026-1845 / GHSA-6w46-j5rx-g56g / CVE-2025-71176. The tool returned two entries for the identical advisory on the same package. Fix version reported is 9.0.3. This is the previously accepted mitigated advisory, with CI private basetemp protection; it remains unresolved. No other installed package findings were returned. This scan covers the installed backend environment. Dependency files were unchanged. Raw audit evidence remains ignored. Whitespace checks passed.

To unblock this machine, complete `& 'C:/Program Files/GitHub CLI/gh.exe' auth login --hostname github.com --git-protocol https --web`, then `& 'C:/Program Files/GitHub CLI/gh.exe' auth setup-git`, or restore equivalent Git Credential Manager credentials accessible here. Do not paste tokens into chat. Resume the already authorized push, exact-SHA CI monitoring and backend-first deployment procedure above. No remote CI result or matched deployment can be claimed until publication succeeds. No production writes, provider calls, credential changes or paid resources occurred. **NO-GO for Step 10.6.** These checkpoint edits remain uncommitted and do not alter the remediation revision.


## Step 10.5B manual-push checkpoint verification

Remote inspection confirmed `b684b0e160bb13f681e0df1c71f6600618cd4a0f` exists on GitHub. Remote main is its child `db17c3d8459039f6a5ea7217a00daaf3f9eb4f27`, whose changes are rollout documentation only. There is no Actions run for the exact b684b0e SHA. The child run is https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48945687355 and completed with failure. Backend Lint, Migrate & Test passed. Browser Integration (Synthetic) passed. Frontend Typecheck, Test & Build failed at npm test, so its build step was skipped.

The failure annotation identifies `InvoiceReviewPage.test.tsx` in the local document attachment scenario, with a missing Attach local PDF or image for visual reference label. Prepared a narrowly scoped test synchronization correction at both attachment operations using awaited findByLabelText. Assertions and runtime code are unchanged. The complete local frontend suite now passes 140 tests; TypeScript and ESLint pass. This correction is uncommitted and has no remote CI evidence yet. The b684b0e commit remains unchanged.

Created local `release/portfolio-v1-remediation` at exactly b684b0e without switching the working branch. Remote creation was attempted with the existing authorization and failed because this execution context cannot obtain GitHub credentials. GitHub CLI also reports no logged-in hosts. Remote release/portfolio-v1 remains at original rollback `927bdce62e042ad35e3340ad65de2d4f66445886`.

Resume by restoring working Git credentials for this agent or using an owner-mediated push. The CI synchronization correction must be reviewed and included in a new corrective revision, preserving db17c3d's documentation and existing uncommitted changes. Do not force-push main or replace the original rollback ref. Run all required CI jobs for the corrected release SHA, then create a distinct release ref for that verified revision. The local remediation ref presently identifies the original candidate and is not evidence of a green release. Backend-first and Pages-second deployment and the already authorized two-invoice plan remain pending those gates. No production data changes or Gemini calls occurred.

**NO-GO Step 10.6.** Current production deployment has not been changed by this verification. These additional checkpoint documents and the CI test correction remain uncommitted.


## Step 10.5B privacy-reference CI investigation

Reviewed failed run https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48945687355 and its failure annotation at InvoiceReviewPage.test.tsx. Backend and browser jobs passed; frontend failed in the 501 privacy/local-reference scenario. Remote main is db17c3d8459039f6a5ea7217a00daaf3f9eb4f27, a documentation-only child of b684b0e. No successful exact-remediation-SHA CI is claimed.

Root cause is an exhausted test fixture combined with asynchronous state transitions. Attaching a local file disables the remote fetch; clearing that reference enables the remote fetch again. The original spy supplied only one transient error and one 501 response. Additional remote fetches therefore lacked the intended stable privacy response and could replace the privacy card. The aria-label itself is correct. Awaiting labels alone failed on the third repeated run when the corrupt-PDF assertion never appeared. The focused fix keeps the first transient 500 rejection, supplies a default 501 rejection for every subsequent document fetch, and awaits both attachment labels. No assertion, timeout or production component was weakened or changed. Local attachment has no LIVE_EXTRACTION_ENABLED gate, remains browser-memory-only, and remains available when live extraction is disabled.

Used CI Node 22.24.0, the existing package-lock.json via npm ci and the existing Vitest configuration. The original test passed one baseline run, consistent with intermittent timing. The corrected test passed ten consecutive focused runs. The full final suite passed 140/140 tests. An earlier cold parallel suite had six failures under local contention, including unrelated timeout cases, and is retained in ignored diagnostic logs. TypeScript, ESLint and the production build passed. An initial npm ci failed because a running local preview held a native binary open; stopping that preview allowed the unchanged lockfile install. Backend/browser reruns were not required because only test code changed; the affected application browser coverage had already passed remotely.

Created focused follow-up `5f46fbbdd28d6c650e46e6036d0a21a8edcb149e`, message `test: stabilize private document reference lifecycle fixture`, in isolated checkout `.integration/privacy-ci-release` on top of db17c3d. The commit changes only frontend/src/pages/InvoiceReviewPage.test.tsx, three lines. Existing remediation and rollback commits are preserved. Original working documents and the corrected test remain in the main working tree without checkout/reset.

Authorized non-force push from the isolated checkout using `git -c credential.interactive=never push origin HEAD:main` failed with `Cannot prompt because user interactivity has been disabled` and `unable to get password from user`. No remote CI run exists for this follow-up. Owner can publish the existing commit with `git -C .integration/privacy-ci-release push origin HEAD:main` after restoring Git credentials, then verify all three required jobs at the full follow-up SHA. Keep release/portfolio-v1 at 927bdce62e042ad35e3340ad65de2d4f66445886. Prepare a new corrected-release ref only after CI passes. Production deployment and the authorized two-invoice plan remain pending that gate. No provider call, production write or paid resource occurred. **NO-GO Step 10.6.** These report additions remain uncommitted.


## Verified remote release and manual deployment gate

New release candidate is `bfe43db4c94c4984b3a6cd29d1f300caef173ed5`, message `fix: stabilize document attachment lifecycle in InvoiceReviewPage tests`. Fetched remote main. Its application tree matches local corrective commit `5f46fbbdd28d6c650e46e6036d0a21a8edcb149e` exactly. Differences are seven rollout documents. Its parent is db17c3d; the capability remediation, bounded 60-second dashboard read, stable 501 fixture and awaited attachment labels are all included. No migration is required.

Independently read GitHub API evidence for https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48950626894 at the complete candidate SHA. Backend Lint, Migrate & Test SUCCESS; Browser Integration (Synthetic) SUCCESS; Frontend Typecheck, Test & Build SUCCESS. Cloudflare Pages check SUCCESS, deployment ID 998e61d9-5e39-48bd-a793-6f4362e88101, project invoiceflow. The check lists preview https://998e61d9.invoiceflow-b6x.pages.dev and branch preview https://main.invoiceflow-b6x.pages.dev. Its entry asset is index-DFCJMlkG.js. Production https://invoiceflow-b6x.pages.dev still serves index-BXdw-g20.js, matching earlier production captures. Therefore the green check does not establish production deployment of this candidate.

Both direct Render and same-origin Pages health returned 200, database ok, demo seeded true and gemini_configured false. Both omit live_extraction_enabled, so the new backend capability contract is not yet serving. Exact current Render SHA is not disclosed by health. Dashboard access attempt failed with native pipe unavailable. No provider-specific authenticated connector is available. Git release-branch publication still fails because this execution context cannot obtain credentials. Prepared local release/portfolio-v1-verified at bfe43db; remote creation remains pending. Original remote release/portfolio-v1 remains 927bdce62e042ad35e3340ad65de2d4f66445886.

Fresh installed-environment Python audit completed with only the existing pytest 8.4.2 advisory PYSEC-2026-1845 / GHSA-6w46-j5rx-g56g / CVE-2025-71176, duplicated by the advisory service. It remains mitigated and unresolved. No dependency changes. Read-only production SQL confirms head 0003_user_auth_workspaces, client TLS true, 6 demo vendors, 8 demo invoices, 14 lines, 22 demo audit events, one existing verification user, zero private invoices, stored originals, active refresh sessions and unused reset tokens. Development env fingerprint unchanged. No synthetic test invoices were inserted before the matched deployment gate.

### Owner dashboard actions to resume

1. Publish prepared ref with `git push origin bfe43db4c94c4984b3a6cd29d1f300caef173ed5:refs/heads/release/portfolio-v1-verified`, then verify its full SHA. Preserve release/portfolio-v1. If that new remote ref exists at a different SHA, stop instead of overwriting it.
2. Existing Render invoiceflow-api-k49h service, Settings, source branch release/portfolio-v1-verified, Auto-Deploy Off, Free, Singapore, one instance, Python 3.12.13, repository root `.`. Build `pip install -r backend/requirements.txt`. Start `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-proxy-headers --no-access-log`. Health `/api/v1/health`. Preserve every environment value, including LIVE_EXTRACTION_ENABLED=false, pooled Neon URL and all three frontend origins. No pre-deploy migrations, reseed or paid resources.
3. Render Manual Deploy, Deploy a specific commit, bfe43db4c94c4984b3a6cd29d1f300caef173ed5. Confirm successful deployment of that full SHA in logs/dashboard, then health must include live_extraction_enabled=false and database ok.
4. Existing Cloudflare Pages project invoiceflow, Settings, Builds & deployments, production branch release/portfolio-v1-verified. Keep automatic deploy protections and preview restrictions. Select the new branch for a production deployment at bfe43db. If the dashboard offers promotion of deployment 998e61d9 to production, verify its exact source SHA and production environment bindings first. Retain production BACKEND_ORIGIN and encrypted PROXY_SHARED_SECRET, root frontend, Node 22.24.0, build npm ci && npm run build, output dist. Never add backend signing/database/Gemini secrets to Pages.
5. Confirm the resulting production deployment explicitly serves invoiceflow-b6x.pages.dev and displays the full bfe43db SHA. A preview URL alone is insufficient. Supply nonsecret Render and Pages deployment confirmations, then resume the already authorized authentication, samples, local references, delayed-read and two-invoice private workflow checks. Full production UAT is pending and no result is claimed for these new deployed features yet.

**GO for manual deployment of the exact CI-verified candidate within existing Free services. NO-GO for Step 10.6 until matched production deployments and production UAT pass.** No Gemini request, production write, reset, reseed or paid resource. Report/checklist/handover/task updates are uncommitted evidence and are distinct from the CI-verified revision.


## Step 10.5B completed production reverification

**GO for separately authorized Step 10.6 within the accepted synthetic portfolio scope. Step 10.6 has not started.** Verification date 2026-12-12. Approved release bfe43db4c94c4984b3a6cd29d1f300caef173ed5 on release/portfolio-v1-verified. Required GitHub jobs all passed in https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48950626894. No application code changes, migrations, reseed, live Gemini calls or paid resources in this production test.

### Deployment evidence

Remote release/portfolio-v1-verified points exactly to the approved SHA. Original rollback release/portfolio-v1 remains 927bdce62e042ad35e3340ad65de2d4f66445886. Owner confirms successful Render and Pages deployments of bfe43db. Direct access to provider dashboards/logs remains unavailable, so the exact deployed Render SHA is owner-attested. HTTP independently confirms the new health contract and deployed frontend behavior.

Production https://invoiceflow-b6x.pages.dev and deployment-specific https://cac5f46e.invoiceflow-b6x.pages.dev both serve /assets/index-DFCJMlkG.js, with identical SHA-256 28836ef1232f0c183faeb6350b915f9880475f8d2d1c7aaf4939423c841a7323. This independently verifies production promotion of the supplied deployment bundle. Direct Render HTTPS health returned 200, database ok, demo_seeded true, gemini_configured false, live_extraction_enabled false. The same-origin health and all tested proxy requests worked.

### Production acceptance results

| Scenario | Actual result | Status |
|---|---|---|
| Capability-aware upload | Authenticated dialog explains intentional hosted portfolio disablement and offers synthetic sample access; no Run Live Extraction action. Captured disabled-desktop.png. | PASS |
| Synthetic sample workflow | Clean public sample opened PDF with 1540.00 total; invalid total blocked approval; correction allowed sandbox approval, audit and CSV. Separate browser context could not open the sandbox invoice. Shared list response unchanged. | PASS |
| Local visual reference | Authorized private invoice displayed privacy card. Attached bundled northstar_clean.pdf in browser memory and rendered PDF canvas. No upload request or stored original. Captured private-reference.png. | PASS |
| Cold-start recovery | Existing genuine idle wake evidence remains 42.922 seconds. In a controlled production-browser run, held the dashboard GET for 42.922 seconds then released it. Wake notice displayed and charts recovered automatically after 43.512 seconds, within the new 60-second bound. One held read, no keep-alive and no write replay. | PASS |
| Authentication | Existing synthetic user login 200, page reload restored Private Workspace, refresh 200. Logout-all 200 and final service cleanup revoked sessions. No credentials in report or screenshots. | PASS |
| Private persistence | Inserted exactly two labelled synthetic invoices through existing service-layer persistence, using deterministic data and model synthetic-no-gemini. Both had two lines and one shared new synthetic vendor. No public ledger import or provider execution. | PASS |
| Editing and validation | First invoice edited to 999.00; validation failed and approval returned 409. Corrected to 1540.00, revalidated successfully. | PASS |
| Duplicate guard and approval | Similar synthetic pair triggered 409 DUPLICATE_OVERRIDE_REQUIRED. Explicit supported duplicate confirmation recorded the synthetic verification reason, then first invoice approved. This was a review decision through existing security/business rules. | PASS |
| Rejection | Second invoice revalidated and rejected with an explicit synthetic UAT reason. Both terminal invoices rejected subsequent PATCH with 409. | PASS |
| Audit and CSV | API audit history includes extracted, updated, validated, duplicate and terminal decision events as applicable. Authenticated CSV contained both labelled invoices. | PASS |
| Isolation | Anonymous private detail 401; demo detail for private ID 404; direct Render request with Bearer but no proxy secret 403. Existing workspace query service against real Neon data returned 404 for both invoices under a foreign UUID. No second user was created and no other account was modified. | PASS |
| Browser behavior | Chrome 159.0.8154.58 at 1440 x 900. No uncaught authenticated page errors. Natural public telemetry recorded zero page exceptions, console errors or unexpected HTTP failures. Keyboard focus and sample modal focus return passed. | PASS |

The two similar fixtures initially produced the expected duplicate-review conflict. The first run stopped safely and revoked sessions. Reverification reused the same invoice IDs, made no extra invoices or vendors, and completed through explicit duplicate confirmation. Audit history includes both verification attempts.

### Retained authorized records

| Number | ID | Final state | Total | Lines |
|---|---|---|---|---|
| IFLOW-UAT-BFE43DB-01 | 052f2917-8c26-4904-8b1e-7ce3f2ccf54b | approved | USD 1540.00 | 2 |
| IFLOW-UAT-BFE43DB-02 | 3d58c1b5-5e04-41d8-a575-c929885af34b | rejected | USD 1540.00 | 2 |

Both are is_demo=false and belong only to the existing Synthetic Deployment Verification workspace. One associated Synthetic Portfolio UAT Vendor was created. Provider metadata and audit descriptions explicitly identify synthetic maintenance with no Gemini. Original document bytes were not retained. Normal authentication reset/revocation history remains append-only as required. No new user was created.

### Integrity and security evidence

Read-only SQL confirms migration head 0003_user_auth_workspaces and client-to-Neon-pooler TLS. Public baseline remains 6 vendors, 8 invoices, 14 line items and 22 demo audit events. SHA-256 fingerprints of all public vendor/invoice/line/audit rows matched before and after testing. Aggregate totals are 7 vendors, 10 invoices and 18 line items. There are exactly 2 private invoices, 1 user, 0 stored originals, 0 active refresh sessions and 0 unused reset tokens. At the post-workflow count there were 38 private audit events including existing authentication history. Financial totals remain decimal 1540.00 and every retained invoice has the authorized owner.

A scan fetched 35 deployed HTML/JS/CSS responses, including discovered review/PDF worker chunks, with zero fetch failures and zero configured-secret matches. This is a bounded known-secret scan, not a proof against every possible secret. No raw token, password, cookie or connection string appears in evidence. Production and development env files remain ignored and untracked; development env fingerprint is unchanged. Current installed Python audit remains the accepted unresolved pytest 8.4.2 advisory with private CI basetemp mitigation. No dependency changes occurred.

### Evidence and limitations

Sanitized screenshots are docs/qa/step10.5b/disabled-desktop.png, private-reference.png and controlled-loading.png. Raw status-only diagnostic JSON and maintenance runners remain ignored under .integration. Maintenance used the explicit production env, verified intended Neon target and reused existing service persistence/password-reset/session cleanup. Browser tests used existing authenticated endpoints. No insecure test route was added. After testing, private sessions were revoked even when a browser attempt failed.

The deployment revision on Render, Free/Singapore/Python/startup settings remain owner-confirmed, with independent HTTP capability/database evidence. Full direct Figma canvas comparison remains unavailable; prior design-reference and seven-viewport coverage remains documented. Natural token lifetime was not waited out again; restoration, refresh and session revocation were exercised. Cross-workspace authenticated HTTP with a second real account was intentionally outside the authorized one-account scope; production service queries and HTTP public/private barriers provide the isolation evidence above.

Accepted portfolio restrictions remain live extraction disabled, synthetic/non-confidential usage only, no durable originals, unavailable password recovery, free-tier capacity and cold starts, and the mitigated pytest advisory. No new commercial capability is claimed.

All outstanding remediation and authorized two-invoice gates above passed. **GO for Step 10.6 only when the owner separately authorizes that milestone.** Documentation and screenshots from this verification remain uncommitted; they are distinct from the CI-verified application revision.
