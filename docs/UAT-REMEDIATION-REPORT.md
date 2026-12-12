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
