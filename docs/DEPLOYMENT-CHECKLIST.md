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
