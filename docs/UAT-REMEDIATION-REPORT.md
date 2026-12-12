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
