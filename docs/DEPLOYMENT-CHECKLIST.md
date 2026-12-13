# Deployment checklist — Step 10.1 / Step 10.2

## Current publication gate — owner confirmation received

2026-12-13: Owner explicitly confirmed the following live settings in chat. **Owner-confirmed evidence only; no authenticated dashboard inspection was performed.** Render connected branch `release/portfolio-v1-verified`, auto-deploy **Off**, deployed short SHA `bfe43db`; Cloudflare production branch `release/portfolio-v1-verified`, preview deployments **Disabled**. The short deployed SHA is consistent with the previously approved full bfe43db4c94c4984b3a6cd29d1f300caef173ed5; it is not an independent runtime attestation.

These settings establish isolation for publishing the new, unmerged `release/portfolio-v1-ux` branch: neither existing production branch/ref is moved; Render does not auto-deploy; Pages previews are disabled. Repository CI has test jobs only. No provider setting is changed and no production deployment is authorized. The owner has authorized the exact candidate commit/publication and matching remote CI. Prior isolation blockers below are historical and are superseded by this explicit confirmation.

The four checkpoint documentation updates are included intentionally: this report, deployment checklist, project handover and task tracker. Application/test/evidence contents remain unchanged from D.1 acceptance. The original manifest is preserved privately; only those four document hashes are refreshed in the 347-file/34-exclusion proposal. The two inventory files describe themselves without self-hashing. No extra paths are added.

Next: create the new candidate branch at current base c188705fbfe641f01b1b455d24589c25a5609409, stage exactly the reviewed paths, validate staged diff/whitespace/secrets/exclusions, then commit `fix: refine product usability, content and financial workflows`. Record the resulting full SHA afterward. GitHub CLI currently reports unauthenticated; Git push authentication is checked only after the authorized local commit. If it fails, preserve the commit and supply its exact push command. A new branch push alone does not trigger the main-only push workflow; an unmerged PR targeting main is needed for the three required jobs.

Production gate remains closed: no Render deployment, Pages promotion, main merge, environment/database change, paid resource or live Gemini request. No new candidate remote CI/preview success is claimed before publication. Step 10.6D.3 and 10.7 have not started. Immediate rollback ref remains release/portfolio-v1-verified at bfe43db4c94c4984b3a6cd29d1f300caef173ed5; original fallback remains release/portfolio-v1 at 927bdce62e042ad35e3340ad65de2d4f66445886.


## Current publication checkpoint — Step 10.6D.2 (2026-12-13)

**BLOCKED before staging/publication; NO-GO for Step 10.6D.3.** Owner authorized the exact reviewed candidate commit/publication, conditional on inventory and production deployment isolation. The pre-update inventory verification passed: 347 included files, 34 exclusions, zero content-hash mismatches or unlisted paths. No application change was made in D.2.

Production isolation cannot currently be established: Render/Cloudflare authenticated tools are absent and both browser/native computer-use access paths returned an unavailable native-pipe error. Repository `render.yaml` says auto-deploy off but still names main; this is not a live service attestation. Prior owner-confirmed release settings are historical, not a current dashboard inspection. GitHub CLI also reports not logged in. The candidate branch `release/portfolio-v1-ux` is available but not created or published.

No staging, commit, push, PR, merge, tag, deployment, environment change, production-data change or Gemini request occurred. Existing release refs remain bfe43db4c94c4984b3a6cd29d1f300caef173ed5 (immediate rollback) and 927bdce62e042ad35e3340ad65de2d4f66445886 (older fallback); local/remote main remain c188705fbfe641f01b1b455d24589c25a5609409. No candidate SHA, matching remote CI or preview result exists yet.

Resume after read-only owner evidence confirms the actual Render deployed branch/auto-deploy value, Pages production branch, and previews disabled or isolated from production runtime bindings. Do not change dashboard settings under this authorization. GitHub authentication must also be restored for publication/PR creation. Existing conditional authorization persists; production deployment still requires a separate later gate.

The four D.2 status-document updates are **post-preflight, uncommitted metadata**, separate from the previously hash-verified B/C/D.1 application candidate. The original manifest remains frozen; refresh/review the expected documentation hashes before any later staging. See the [candidate publication checkpoint](PRODUCT-RELEASE-CANDIDATE-REPORT.md#step-106d2-publication-checkpoint).


## Current release gate — Step 10.6D.1 (2026-12-13)

Local product acceptance and the combined B/C release inventory are prepared for owner review. See the [candidate report](PRODUCT-RELEASE-CANDIDATE-REPORT.md) and [exact included/excluded file list](qa/step10.6d/release-inventory.md). Feature scope remains frozen. Two acceptance-only presentation corrections remove an exposed stale-update code and an obsolete public file-check promise; no concurrency/business/security rule changed.

- Fresh verification: 158 backend passes + one intentional live-provider skip; 153 frontend passes; eight browser groups. TypeScript/ESLint/Ruff/build, local migration head, whitespace, evidence links and known-secret checks pass. 37 states / 78 responsive-capability checks; controlled 43-second recovery uses one request.
- Remote main/local base is c188705fbfe641f01b1b455d24589c25a5609409. Both release refs are unchanged. Immediate rollback is bfe43db4c94c4984b3a6cd29d1f300caef173ed5 on release/portfolio-v1-verified; older fallback remains 927bdce62e042ad35e3340ad65de2d4f66445886 on release/portfolio-v1.
- Read-only production health/TLS/schema/integrity checks preserve demo 6/8/14/22, the two private verification invoices, no originals and zero active sessions. Exact Render revision/runtime/Free-Singapore settings retain prior owner-confirmed provenance; HTTP does not attest the SHA.
- Proposed commit: `fix: refine product usability, content and financial workflows`. No candidate commit or new branch exists. Establish the exact branch name after the SHA exists; publish only with owner approval and run all three checks for that exact head. Existing workflow needs a PR targeting main for a new release branch; pushing the branch alone is insufficient.
- **GO to request inventory/commit/publication/CI approval; NO-GO for production deployment or final closure until separate gates pass.** No staging, commit, push, tag, PR, deployment, production write or live Gemini call performed. Step 10.6D.2 / D.3 / 10.7 not started.
- Accepted pytest Moderate advisory remains mitigated, not resolved; no dependency upgrade. Hosted live extraction stays disabled; original discard/recovery/free-tier limits remain. Future rollout is backend first; immediate rollback restores matching Pages first, then Render, without database downgrade/reset/reseed.

Historical entries below retain their original milestone context. Owner and previous working changes are preserved.


## Latest local milestone — Step 10.6C (2026-12-13)

**Local UX refinement complete; GO for owner review of Step 10.6D. Step 10.6D has not started and final release closure remains paused.** No commit, push, deployment, production write or real Gemini request occurred. Prior owner and Step 10.6B changes remain uncommitted and preserved.

- UX-018, UX-033, UX-063 and UX-060 are resolved and verified: persistent workspace identity, guarded sample-context switching, removal of the unused public chooser, and linked keyboard-accessible review tabs.
- All 61 original confirmed findings have final resolved dispositions. UX-024 is adopted selectively without a table rewrite; UX-042/061/062 are implemented with financial precision and controls preserved. All 127 B content dispositions remain accounted for.
- Backend: 158 passed, one intentional live skip; frontend: 153 passed; eight grouped browser tests passed. TypeScript, ESLint, Ruff, production build and whitespace checks pass. 37 captured states and 78 responsive/capability checks pass; controlled 43-second recovery uses one request. Known-secret scan passes; local QA sessions revoked.
- No backend source/schema/dependency/hosting change in C. Production remains at its prior approved release; no local candidate is claimed deployed. Future publication requires separate authorization and fresh exact-SHA CI for the combined B/C candidate.
- Figma access unavailable; existing specifications/tokens/screenshots used. No pixel-equivalence or comprehensive WCAG claim.

See the [UX remediation report](PRODUCT-UX-REMEDIATION-REPORT.md), [complete finding ledger](qa/step10.6c/finding-status.md), [file inventory](qa/step10.6c/changed-files.md) and [evidence](qa/step10.6c/). Historical entries below apply to their stated milestones.


## Current local gate — Step 10.6B (2026-12-13)

- [x] Local product correctness/content candidate verified; [full report](PRODUCT-CONTENT-REMEDIATION-REPORT.md).
- [x] All six in-scope High findings resolved; all 61 findings and 127 occurrences have statuses.
- [x] No migrations, production writes, infrastructure changes, commit, push or deployment.
- [x] Existing live-extraction, original-discard, session, CSRF, proxy and workspace boundaries preserved.
- [ ] Owner review and separate Step 10.6C authorization; final release closure remains paused.
- [ ] Any later candidate release requires fresh commit/CI review and backend-first deployment. The new frontend attention filter requires the matching backend; never assume production already has this candidate.

Historical deployment milestones below remain evidence for their stated revisions.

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
