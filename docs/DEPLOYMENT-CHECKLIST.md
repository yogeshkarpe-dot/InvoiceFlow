# Deployment checklist — Step 10.1 / Step 10.2

Updated 2026-12-11. Preparation only; unchecked items require the separately authorized deployment milestone. Full commands: [DEPLOYMENT.md](DEPLOYMENT.md). Evidence: [preparation report](DEPLOYMENT-PREPARATION-REPORT.md).

## Prepared locally

- [x] Step 9 complete for synthetic demo; H01–H03 resolved. H04 durable originals/H05 confidential AI remain blocked for private-use promises.
- [x] Initial working tree clean; latest committed GitHub CI green at `3bd04d5a1be80c3d09fa12a7757298709118f85f` (run 48705987550).
- [x] Existing work preserved; no commit/push/cloud creation/deploy or real Gemini generation.
- [x] Official provider restrictions checked, including blocked standard SMTP and no Free release shell/pre-deploy job.
- [x] Free Render blueprint, production environment template, Pages binding template, API-only Function routes and static headers prepared.
- [x] Same-origin proxy hardened: finite paths/methods, trusted fixed origin, streams, separate cookies, CSRF/auth preservation, no-store, spoof/hop-header removal, safe failures.
- [x] Runtime pool bounded to three connections with health checks; direct Alembic TLS validation; migrations kept out of build/startup.
- [x] Original-document discard policy preserved and documented; no use of ephemeral disk for durable records.
- [x] Production unconfigured recovery returns honest uniform503; no token leak or paid email integration.
- [x] Local deterministic regression, build, production policy and browser rehearsal recorded in preparation report.
- [x] CI browser job prepared; fixtures remain deterministic and live smoke remains opt-in.

## Required before Step 10.2 execution

- [ ] User explicitly authorizes Step 10.2, intended synthetic-demo scope and any local commit/push needed for release.
- [ ] Review these changes; run all three required CI checks on the exact new release SHA. Current green run predates Step 10.1 changes.
- [ ] Accept/disclose no durable originals, no confidential AI, backend-dependent cold-start demo and unavailable recovery; otherwise resolve those product gates separately.
- [ ] Confirm account plans are Free and paid billing/payment methods/upgrades are disabled; review shared account allowances.
- [ ] Choose exact Pages/Render names, region, PostgreSQL version and private production credentials.
- [ ] Explicitly approve only repository synthetic seed data. Production starts empty; no local records/test accounts copied.
- [ ] Configure main-branch checks/manual provider release controls before any future push; isolate/disable previews.

## Authorized release sequence (future work)

- [ ] Dedicated Neon Free DB: privately verify target, TLS pooled and direct URLs; no drop/reset.
- [ ] One operator: validate production settings, `alembic current`, `alembic upgrade head`, verify `0003_user_auth_workspaces`, then approved `python -m app.demo.seed`.
- [ ] Render Free: repository root `.`, Python3.12.13, blueprint commands, one worker, shared secret, exact origins, no migrations/startup seed/live key.
- [ ] Render health200 **and** database=ok/demo_seeded=true/gemini_configured=false; direct protected API403.
- [ ] Pages: root frontend, Node22.24.0, npm ci && npm run build, dist, same-origin public API base, server-only backend origin/secret, Functions fail closed.
- [ ] Same release SHA on backend and frontend; record settings and release evidence privately.

## Required deployed acceptance (cannot pass from local evidence alone)

- [ ] Actual HTTPS first-party Secure/HttpOnly/SameSite/path cookies and two distinct Set-Cookie values; no Domain pointing to Render.
- [ ] Register/login/restore/logout/change password; Bearer required; foreign/missing-origin CSRF rejected; no secret in browser bundle/storage/logs.
- [ ] Recovery503 is visibly honest. If delivery is later configured, prove no-cost permitted-port TLS delivery to a controlled recipient before claiming it works.
- [ ] Private AI upload is disabled; synthetic demo works without signup/key/private writes/Gemini requests.
- [ ] Dashboard, history, audit, synthetic sample extraction/edit/validate/approve/reject/reset, PDF/PNG/multipage preview and CSV.
- [ ] SPA deep links/reloads, lazy worker/charts/chunks, CSP/no-referrer/nosniff/frame/HSTS, immutable hashed assets, private API no-store.
- [ ] Unknown proxy routes/methods, backend failure/timeout and function-quota fail-closed behavior.
- [ ] Measured Render wake, Neon wake/reconnect, worker memory/CPU and free-plan usage; no keep-alive workaround.
- [ ] Restart/redeploy preserves structured rows; originals remain discarded and previews need reattachment.
- [ ] Compatible previous release retained; rollback rehearsed without destructive DB downgrade/reset.
- [ ] Update report with actual URLs/SHA/health/results before public sharing. Step 10.1 does not certify a deployment.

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

**Step 10.5 · NO-GO for Step 10.6.** Production public demo, authentication lifecycle, responsive checks and read-only Neon integrity passed. Controlled cold-start recovery worked after a manual retry. Disabled-extraction messaging failed acceptance. Private invoice lifecycle and direct Figma comparison remain blocked. See [the production UAT report](PRODUCTION-UAT-REPORT.md).


Step 10.5A candidate adds backend policy discovery, fail-closed live intake, explicit synthetic sample access and a bounded 60-second dashboard read. Local PostgreSQL regression passed 151 tests with one intentional skip, frontend 140 tests and browser eight groups passed. See [remediation review](UAT-REMEDIATION-REPORT.md) for release inventory, production write proposal and remaining gates. Candidate is uncommitted and undeployed. Step 10.6 remains blocked.


Step 10.5B checkpoint ? remediation committed locally as `b684b0e160bb13f681e0df1c71f6600618cd4a0f`. Push blocked by GitHub credentials, exact-SHA CI and deployment pending. Two-invoice production retention plan is authorized but unexecuted. No production records changed. Step 10.6 remains NO-GO. See [release checkpoint and resume steps](UAT-REMEDIATION-REPORT.md#step-105b-release-checkpoint). This checkpoint update is uncommitted.


Step 10.5B resume on 2026-12-12 remains blocked by unavailable Git credentials in this execution context; GitHub CLI also reports no login. Existing candidate SHA and rollback ref unchanged. Fresh Python audit completed with only the existing pytest 8.4.2 advisory, duplicated by the service, still mitigated and unresolved. CI, deployments and authorized two-invoice verification await a successful push. NO-GO Step 10.6. See [the updated release checkpoint](UAT-REMEDIATION-REPORT.md). This documentation is uncommitted.


Manual-push verification found b684b0e on GitHub and documentation-only child db17c3d on main. Child CI run 48945687355 has backend/browser PASS and frontend FAIL at the attachment-control test. Awaited label checks prepared locally; all 140 frontend tests, TypeScript and ESLint now pass. Local remediation release branch prepared at b684b0e; remote push still lacks credentials. Original rollback ref preserved. No production deployment or two-invoice writes performed. NO-GO Step 10.6. See [the remediation checkpoint](UAT-REMEDIATION-REPORT.md).


Step 10.5B CI investigation identified exhausted document-response fixtures and asynchronous attachment rendering. Focused follow-up 5f46fbbdd28d6c650e46e6036d0a21a8edcb149e prepared in .integration/privacy-ci-release. Ten repeated focused tests and full Node 22.24.0 suite passed, 140 tests; static checks/build passed. Push remains blocked by unavailable Git credentials. Remote CI/deployment/production writes pending. Rollback preserved. NO-GO Step 10.6. See [investigation](UAT-REMEDIATION-REPORT.md).


Verified release bfe43db4c94c4984b3a6cd29d1f300caef173ed5 matches the local corrective application tree. Required CI run 48950626894 passed all three jobs. Cloudflare success is a preview; production assets remain old, and Render health lacks the new capability field. Local release/portfolio-v1-verified prepared, remote push blocked by credentials. Native dashboard control unavailable. Read-only Neon integrity and session cleanup baseline pass. Manual deployment steps in [the release report](UAT-REMEDIATION-REPORT.md) are now actionable. GO for manual deployment; NO-GO Step 10.6 until matched production revisions and authorized two-invoice UAT are verified. Updates remain uncommitted.


Step 10.5B completed production verification on 2026-12-12 at approved bfe43db4c94c4984b3a6cd29d1f300caef173ed5. Production and cac5f46e deployment entry bytes match; new backend capability is false, database healthy. Owner-confirmed deployed SHA/settings are distinguished from HTTP evidence. Authorized invoices 052f2917-8c26-4904-8b1e-7ce3f2ccf54b approved and 3d58c1b5-5e04-41d8-a575-c929885af34b rejected after edit/validation/audit/CSV/isolation checks. Public ledger fingerprints and counts remain unchanged; no stored originals or active test sessions. Controlled 42.922s delayed dashboard recovered automatically after 43.512s. Frontend secret scan 35 responses clean. Rollback branch preserved. GO for separately authorized Step 10.6 within accepted portfolio limits, not started. See [full evidence](PRODUCTION-UAT-REPORT.md#step-105b-completed-production-reverification). No Gemini/paid resources/code changes. Report updates remain uncommitted.


Step 10.6 final review completed 2026-12-12. No new confirmed Critical/High security issue. Accepted pytest advisory and process-local budgets remain documented. Warm production API sample 20/20 successful, median 112?152 ms; one earlier chart-wait timeout retained as a limitation. Isolated local security/concurrency/rollback checks 12 passed. Production records preserved, sessions0, history known-secret scan clean. See [security review](SECURITY-REVIEW.md), [performance report](PERFORMANCE-REPORT.md) and [operations runbook](OPERATIONS-RUNBOOK.md). GO for separately authorized Step 10.7 within synthetic portfolio limits, not started. No source/config/deploy/Gemini/paid change or commit/push.


Step 10.7 engineering closure prepared for v1.0.0. Final README, changelog, documentation index and acceptance matrix are complete. Backend153 passed/one live skip, frontend140, browser8, TypeScript/ESLint/Ruff/build passed. Production and rollback refs and retained synthetic data preserved. Proposed docs-only commit and annotated documentation-inclusive tag await separate approval; no commit/push/tag/release created. See [final release report](FINAL-RELEASE-REPORT.md). GO for engineering closure within portfolio limits. Step 11 is not authorized or started.
