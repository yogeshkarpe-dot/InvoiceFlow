# Step 10.5 Production User Acceptance Testing

## Step 10.6B local remediation boundary (2026-12-13)

The [product content/correctness candidate](PRODUCT-CONTENT-REMEDIATION-REPORT.md) has passed local deterministic regression and rendered-page checks. It is not committed or deployed. Production evidence below remains attached to its original revisions and is not evidence of this new candidate. Production records were not changed in Step 10.6B. Final closure remains paused for the explicitly deferred Step 10.6C work and owner review.

Step 10.5A has a local candidate for capability-aware intake and a longer dashboard wake window. See [the remediation report](UAT-REMEDIATION-REPORT.md). Historical production results below remain evidence for the deployed approved revision. Candidate deployment and production synthetic record verification require separate authorization.

**2026-12-12 · NO-GO for Step 10.6.** Production demo and core authentication passed. The private upload interface offered live extraction and treated the deliberately disabled response as a Gemini outage or configuration problem. The 42.922-second delay test also showed that a first visitor may have to retry manually after about 15 seconds. Private invoice lifecycle acceptance and direct comparison to the approved Figma canvas remain blocked.

| Test target | Evidence |
|---|---|
| Pages | [Production frontend](https://invoiceflow-b6x.pages.dev) and same-origin API observed independently |
| Render | [Production health](https://invoiceflow-api-k49h.onrender.com/api/v1/health) and Step 10.4C idle measurement. The owner confirmed approved `927bdce`, Python `3.12.13`, Singapore Free, the approved single-worker start command and `LIVE_EXTRACTION_ENABLED=false`. Provider logs and dashboard were outside the available evidence. |
| Release | `release/portfolio-v1` at approved `927bdce62e042ad35e3340ad65de2d4f66445886` per the [production integration report](PRODUCTION-INTEGRATION-REPORT.md). The local HEAD delta from that SHA only includes documentation. |
| Test browser | Headless Google Chrome `159.0.8154.58` via Playwright, fresh public and authenticated contexts, desktop and responsive viewports below. Mobile coverage used viewport emulation. |
| Design evidence | [Figma handoff](FIGMA-HANDOFF.md), [frontend spec](FRONTEND_SPEC.md) and deployed captures. The Figma connector could not open the approved file. |
| Prior evidence | [Render deployment report](RENDER-DEPLOYMENT-REPORT.md), [production integration report](PRODUCTION-INTEGRATION-REPORT.md), [integration test report](INTEGRATION-TEST-REPORT.md) and [testing guide](TESTING.md). |

## Public demo

| ID | Scenario and expected result | Actual result and evidence | Status | Severity | Browser and viewport |
|---|---|---|---|---|---|
| PUB-01 | Homepage opens the branded public demo and the sign-in page links back to it | `/` opened Accounts Payable Overview directly, matching S-01. Continue in Public Demo returned from sign-in to `/`. Dashboard and Upload / Try Sample were available without an account. | PASS | — | Chrome 1440 × 900 |
| PUB-02 | Dashboard balances, counts and charts reflect synthetic data | 8 invoices, 3 pending, 4 approved, 2 flagged, USD 14,690 approved spend and two Recharts charts. | PASS | — | Chrome 1440 × 900 |
| PUB-03 | History supports search, no-match state, status filter, sorting and paging | Search found the invoice and showed an empty result for a non-match. Approved filter selectable. Total header toggled descending and ascending. Next correctly disabled for the eight-record UI fixture. API returned two sorted approved pages with `page_size=2`. Browser multi-page behavior remains outside this fixture. | PASS | — | Chrome 1440 × 900 and same-origin API |
| PUB-04 | Review loads itemized fields, totals, PDF and validation | Clean USD sample opened review with PDF canvas and USD 1,540.00 starting total. Changing total to 999.00 ran deterministic validation and blocked approval. Restoring the original total allowed approval. | PASS | — | Chrome 1440 × 900 |
| PUB-05 | Sample edits and approvals remain browser-local, audit and CSV reflect the sandbox | Approved the sample and saw the audit screen reflect approval. CSV downloaded. A separate browser context could not open the sandbox invoice. Shared invoice listing response matched before and after. | PASS | — | Chrome 1440 × 900, independent browser context and same-origin API |
| PUB-06 | Natural public use has no unexpected console or network failures | Targeted run visited dashboard, sample review, audit, invoices, CSV and login with zero page exceptions, console errors or unexpected HTTP failures. An earlier standalone request timed out after 30 seconds without an established idle baseline. Controlled failure responses are reported separately. | PASS | — | Chrome 1440 × 900 |

## Authenticated workspace and extraction

| ID | Scenario and expected result | Actual result and evidence | Status | Severity | Browser and viewport |
|---|---|---|---|---|---|
| AUTH-01 | Existing synthetic account signs in, enters the private workspace and sees profile | Login 200, private workspace visible, profile Full Name matched the existing synthetic account. Private CSV endpoint returned 200 `text/csv`. Private invoice data and populated export were unavailable in the empty ledger. | PASS | — | Chrome desktop and same-origin API |
| AUTH-02 | Refresh restores the session, protects cookies and rejects invalid CSRF | Two `Set-Cookie` headers. Refresh was host-only, Secure, HttpOnly, Lax, path `/api/v1/auth`. CSRF was Secure, readable, Lax, path `/`. Valid refresh 200 rotated the token, browser reload restored workspace, foreign Origin and invalid CSRF returned 403. Cookie-only private ledger returned 401. | PASS | — | Chrome desktop and same-origin API |
| AUTH-03 | Logout revokes tokens and protects profile | Logout-all 200 cleared both cookies. Old bearer and subsequent refresh returned 401. Profile redirected to `/login`. Zero uncaught authenticated page errors on the lifecycle run. | PASS | — | Chrome desktop and same-origin API |
| AUTH-04 | Private invoice creation, edit, validation, approval, rejection and audit on persisted records | Production private ledger had zero invoices. The disabled live path is the supported intake mechanism, so there was no private record to exercise. No persistent invoice test writes were authorized or performed. | BLOCKED | — | Chrome desktop and same-origin API |
| AUTH-05 | Recovery unavailable with honest UI feedback | Synthetic unregistered address returned 503 `PASSWORD_RECOVERY_UNAVAILABLE`. Browser said recovery email is unavailable and offered the public demo. No inbox-success state appeared. | PASS | — | Chrome 1440 × 900 |
| AUTH-06 | A session that can no longer refresh cannot open a protected route | A browser-intercepted refresh 401 redirected `/settings/profile` to `/login`. Production revocation provided independent real-session evidence in AUTH-03. Natural expiration by waiting out the production token lifetime was outside this run. | PASS for controlled expiry handling | — | Chrome 1440 × 900 |
| AI-01 | Portfolio stays live-AI-off while deterministic samples work | Owner-confirmed flag `false`, current same-origin health `gemini_configured=false`, public deterministic extraction and validation worked. Zero Gemini requests. | PASS | — | Chrome 1440 × 900 and same-origin health |
| AI-02 | Private UI explains deliberately disabled extraction | Authenticated UI still exposed Run Live Extraction. A request for the synthetic fixture was intercepted before reaching Render and answered with 503 `LIVE_EXTRACTION_DISABLED`. The deployed client displayed “Google Gemini extraction service is unavailable or not configured on the server right now.” The approved hook maps this response to a generic 503. The form remained in an error state with no extraction result. | FAIL | Medium, user-facing policy mismatch | Chrome 1440 × 900, controlled response |
| AI-03 | Live upload rejects unsupported files and oversize inputs before provider execution | `.txt` returned 415 `UNSUPPORTED_MEDIA_TYPE` and a synthetic 5.4 MB payload returned 413 `PAYLOAD_TOO_LARGE`. Public sample was a bundled synthetic PDF. No valid live extraction upload was sent to Render. | PASS | — | Chrome desktop session and same-origin API |

## Responsive and accessibility

| ID | Browser and viewport | Expected result | Actual result | Status | Severity |
|---|---|---|---|---|---|
| UI-01 | Chrome 1920 × 1080 | Dashboard, invoice list and PDF review fit layout | No root horizontal overflow. Desktop review canvas visible. | PASS | — |
| UI-02 | Chrome 1440 × 900 | Same | No root horizontal overflow. Desktop review canvas visible. | PASS | — |
| UI-03 | Chrome 1366 × 768 | Same | No root horizontal overflow. Desktop review canvas visible. | PASS | — |
| UI-04 | Chrome 1024 × 768 | Same | No root horizontal overflow. Review canvas visible. | PASS | — |
| UI-05 | Chrome 768 × 1024 | Tablet layout with collapsible PDF | Review Fields initially active. Expand Document exposed the PDF with no root horizontal overflow. Dashboard and list captured. | PASS | — |
| UI-06 | Chrome 390 × 844 | Mobile overview, cards and tabbed review | Mobile invoice cards and Fields/Document tabs. Document tab showed PDF with no root horizontal overflow. | PASS | — |
| UI-07 | Chrome 360 × 800 | Same on narrow mobile | Dashboard and list captured. Review Document tab exposed PDF with no root horizontal overflow. | PASS | — |
| UI-08 | Chrome desktop, tablet and mobile | Compare live layouts with approved design | Compared structure, Inter typography, dashboard cards/charts, invoice cards and responsive review controls against documented S-01, S-02, S-04 and responsive references. Connector access prevented direct visual comparison to the approved frame canvas. | BLOCKED | — |
| A11Y-01 | Chrome 1440 × 900 and 390 × 844 | Keyboard navigation, labels, focus and validation | Tab reached the labelled sign-in fields. Focus changed the email border to cobalt and displayed a 3px outline shadow. Submitting blank form showed both validation messages. Enter opened the sample dialog, focus moved inside and Escape returned focus to the trigger. | PASS | — |
| A11Y-02 | Chrome 390 × 844 | Readable contrast and usable touch controls | Sampled login heading contrast 17.85:1. Navigation trigger measured 36 × 36 CSS pixels. This was spot coverage of contrast and targets. Screen readers, physical devices and full dialog focus trapping were outside this run. | PASS | — |

## Cold-start experience and integrity

| ID | Expected result | Actual result and evidence | Status | Severity | Surface |
|---|---|---|---|---|---|
| RES-01 | Slow or unavailable backend shows status and allows recovery | Held the dashboard response for 42,922 ms in Chrome, based on the genuine Step 10.4C measurement, and supplied a controlled 503. Waking backend notice appeared. The app moved to a retryable error at about 15.3 seconds, before the simulated wake completed. Retry restored the chart when normal service was available. | PASS for graceful recovery | Medium limitation, initial visit can require manual retry | Chrome 1440 × 900 |
| DB-01 | Approved schema and production records remain intact | Explicit read-only Neon query over the pooled connection. Head `0003_user_auth_workspaces`, TLS to the pooler true, required channel binding, 6 demo vendors, 8 demo invoices, 14 line items, 22 demo audit events, 0 private invoices, 0 stored originals, 1 existing synthetic user. No migration, seed or financial writes. | PASS | — | Neon SQL and public API before/after comparison |
| DB-02 | Temporary sessions revoked and local config preserved | Read-only query found 0 active refresh sessions and 0 unused reset tokens. Authorized password resets and revocation affected the single synthetic account and left normal authentication audit records. Development `.env` matched the saved SHA-256 fingerprint. Both env files are ignored and untracked. | PASS | — | Neon SQL, Git and local fingerprint |
| SEC-01 | Assets and browser evidence contain no production credentials | 35 deployed HTML/JS/CSS responses compared with known configured secret values and database passwords. Zero matches and zero fetch failures. Browser evidence retained only status, cookie attributes and synthetic visuals. | PASS | — | Pages HTTPS and sanitized Chrome evidence |

The TLS check concerns the inspected psycopg client connection to the Neon pooler. `pg_stat_ssl` on that pooled session reported `false` for the downstream server session. No claim is made about encryption beyond the client-to-pooler hop based on that query. Approved backend deploy details and the remote live-extraction toggle remain owner-attested as documented above.

## Evidence and disposition

- [Screenshot directory](qa/step10.5) contains 29 sanitized captures covering the dashboard, invoice list and review at all seven sizes, narrow review Fields views, blank-form validation, unavailable recovery and controlled loading/extraction errors. No authenticated production network dumps, passwords, cookies or tokens are included.
- Test commands used workspace-ignored runners. `node .integration/uat105.cjs`, `node .integration/uat105-mobile.cjs`, `node .integration/uat105-a11y.cjs`, `node .integration/uat105-final.cjs`, the targeted slow and extra Chrome runs, `backend/.venv/Scripts/python.exe .integration/uat105-run-auth.py`, the authorized profile follow-up and the read-only `.integration/uat105-integrity.py` and `.integration/uat105-assets.py` checks. Initial viewport and focus assertions were corrected and rerun. Only the controlled failure runs intentionally induced error responses.
- Application behavior and deployment settings were preserved. No code fixes, cloud resource changes, Gemini calls, commits, pushes or Step 10.6 work occurred.
- `git diff --check` and the equivalent no-index check of the untracked UAT report found no whitespace errors. The three existing rollout documents were updated. The Step 10.4 integration and Render reports were kept as evidence.
- **NO-GO for Step 10.6.** Resolve or explicitly accept the extraction messaging mismatch and cold-start retry limitation. Complete direct Figma comparison when access is available and agree on a separate, non-production acceptance route or an explicit scope exception for private invoice lifecycle coverage while production extraction remains off.


Step 10.5B checkpoint ? remediation committed locally as `b684b0e160bb13f681e0df1c71f6600618cd4a0f`. Push blocked by GitHub credentials, exact-SHA CI and deployment pending. Two-invoice production retention plan is authorized but unexecuted. No production records changed. Step 10.6 remains NO-GO. See [release checkpoint and resume steps](UAT-REMEDIATION-REPORT.md#step-105b-release-checkpoint). This checkpoint update is uncommitted.


Step 10.5B resume on 2026-12-12 remains blocked by unavailable Git credentials in this execution context; GitHub CLI also reports no login. Existing candidate SHA and rollback ref unchanged. Fresh Python audit completed with only the existing pytest 8.4.2 advisory, duplicated by the service, still mitigated and unresolved. CI, deployments and authorized two-invoice verification await a successful push. NO-GO Step 10.6. See [the updated release checkpoint](UAT-REMEDIATION-REPORT.md). This documentation is uncommitted.


Manual-push verification found b684b0e on GitHub and documentation-only child db17c3d on main. Child CI run 48945687355 has backend/browser PASS and frontend FAIL at the attachment-control test. Awaited label checks prepared locally; all 140 frontend tests, TypeScript and ESLint now pass. Local remediation release branch prepared at b684b0e; remote push still lacks credentials. Original rollback ref preserved. No production deployment or two-invoice writes performed. NO-GO Step 10.6. See [the remediation checkpoint](UAT-REMEDIATION-REPORT.md).


Step 10.5B CI investigation identified exhausted document-response fixtures and asynchronous attachment rendering. Focused follow-up 5f46fbbdd28d6c650e46e6036d0a21a8edcb149e prepared in .integration/privacy-ci-release. Ten repeated focused tests and full Node 22.24.0 suite passed, 140 tests; static checks/build passed. Push remains blocked by unavailable Git credentials. Remote CI/deployment/production writes pending. Rollback preserved. NO-GO Step 10.6. See [investigation](UAT-REMEDIATION-REPORT.md).


Verified release bfe43db4c94c4984b3a6cd29d1f300caef173ed5 matches the local corrective application tree. Required CI run 48950626894 passed all three jobs. Cloudflare success is a preview; production assets remain old, and Render health lacks the new capability field. Local release/portfolio-v1-verified prepared, remote push blocked by credentials. Native dashboard control unavailable. Read-only Neon integrity and session cleanup baseline pass. Manual deployment steps in [the release report](UAT-REMEDIATION-REPORT.md) are now actionable. GO for manual deployment; NO-GO Step 10.6 until matched production revisions and authorized two-invoice UAT are verified. Updates remain uncommitted.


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
