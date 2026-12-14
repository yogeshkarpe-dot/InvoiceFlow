# Final security review

## Release closure provenance — 2026-12-14

The detailed review below was measured against bfe43db and is retained as historical evidence. The newer approved application ae46dd0 includes the product/content/workflow changes reviewed in [the release candidate](PRODUCT-RELEASE-CANDIDATE-REPORT.md). Its [production acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) verifies authentication, refresh/CSRF, cookies, revocation, ownership boundaries, proxy denials and known-secret scans. This addendum is not a new penetration test or a re-audit of every historical finding. The pytest 8.4.2 advisory remains **mitigated, not resolved**; no dependency correction or new advisory-database query was performed during documentation-only Step 10.7A. No security certification is claimed.


2026-12-12 ? Approved application bfe43db4c94c4984b3a6cd29d1f300caef173ed5. **GO for separately authorized Step 10.7 within the accepted synthetic portfolio scope.** No confirmed Critical or High vulnerability was identified in the reviewed paths. This is a scoped engineering review, not penetration-test certification.

## Methods and evidence

Read architecture, security, testing, deployment, UAT, remediation, handover and tracking documentation and inspected current implementation. Local HEAD contains later documentation; `git diff --name-only bfe43db HEAD -- backend frontend` was empty. Reused Step 10.5B positive auth, refresh, CSRF, logout, workspace, proxy and secret-scan evidence. Performed low-volume header and unauthenticated checks, read-only Neon verification and isolated local regressions. No brute force, production failure injection, record writes, Gemini requests or configuration changes.

| Area | Reviewed implementation and evidence |
|---|---|
| Passwords and JWT | core/security.py uses Argon2id, 19456 KiB, two iterations, parallelism one, random salt; dummy verification for missing accounts. JWT validation pins HS256 and token expiry; access tokens live in React memory. |
| Refresh and revocation | auth_service.py hashes opaque tokens at rest, locks rotation rows, detects replay, revokes families, checks user token versions. Password changes/reset revoke prior sessions. Step 10.5B refresh/restoration/logout passed. |
| Cookies and CSRF | Production Secure, HttpOnly refresh, SameSite Lax, auth-only path; readable Secure CSRF token. Trusted Origin/Referer plus double-submit comparison on cookie-auth operations. Prior foreign-origin/wrong-CSRF denials passed. |
| Proxy and ownership | Fixed server origin, route/method allowlist, secret injected server-side, unsafe forwarding headers stripped, 65-second upstream timeout. Backend requires proxy auth for API except health and Bearer for private data. Missing proxy returned 403. Workspace ORM conditions and database ownership constraints partition demo and user rows. |
| Public demo | Samples are synthetic; visitor mutations remain session sandbox data. Step 10.5B fingerprints and cross-context checks passed. |
| SQL, XSS and headers | SQLAlchemy expressions bind inputs, search escapes LIKE metacharacters, no user-built SQL found in reviewed services. React renders text; no unsafe HTML sink found by targeted search. Deployed CSP restricts scripts to self, frames/objects denied, explicit blob allowances support PDFs. Style unsafe-inline supports existing UI. HTTPS HSTS, DENY, nosniff and no-referrer observed. |
| Upload and PDF | 5 MiB files, bounded request bodies, MIME/magic/container checks, five-page PDFs, image bounds, transfer timeout and concurrent upload guard. Originals stay in memory. Local ObjectURL hook revokes URLs on replacement/unmount. No shell render command. |
| CSV | Dangerous text prefixes, including leading whitespace and control characters, get an apostrophe. Decimal negatives remain numeric. Export expansion has a 5000-row guard. |
| Errors/logs | Production errors omit raw exceptions/SQL details. Request logging contains method/path/status/time/request ID, omits query/body/headers. Uvicorn access log disabled in approved start command. Health discloses dependency booleans, not secret values or runtime SHA. |
| Abuse/AI | Bounded in-memory limiter and concurrency slots, signup global limit, per-account auth enforcement and extraction attempt budgets. Production live capability is false, Gemini unconfigured. Demo uses deterministic fixtures. No actual provider call. |
| Secrets/history | Existing ignored env files remain untracked. Fresh scan covered 1062 reachable text/config blobs against configured local/production secret values, zero matches. Earlier deployed scan covered 35 responses, zero matches. These are bounded known-secret scans. No credential rotation was indicated by these results. |

## Findings and accepted limits

| ID | Severity | Classification | Assessment and priority |
|---|---|---|---|
| SEC-01 | Medium | Confirmed dependency advisory, accepted mitigation | pytest 8.4.2 has PYSEC-2026-1845 / GHSA-6w46-j5rx-g56g / CVE-2025-71176. Fresh Step 10.5B installed audit returned the same advisory twice. Fix reported at 9.0.3. Development dependency only; runtime requirements exclude pytest. Private mktemp CI basetemp mitigates the Unix shared temporary-directory attack. Not resolved. Review a compatible upgrade separately. |
| SEC-02 | Medium | Accepted architecture limitation | Rate/extraction budgets are process-local and reset on restart. They do not guarantee durable monthly quotas. Current live-off policy prevents Gemini cost abuse. Keep one worker/live-off; evaluate durable enforcement only if release scope changes. |
| SEC-03 | Medium | Accepted operational limitation | Account recovery email and independently rehearsed backup restoration are unavailable. Synthetic portfolio only. Prioritize an owner-managed, tested recovery procedure before storing valuable data. |
| SEC-04 | Low | Potential hardening improvement | PDF parsing has size/page bounds but no hardened CPU/decompression sandbox or malware scanning. No exploit demonstrated. Keep synthetic/non-confidential input policy and live intake disabled. |
| SEC-05 | Low | Accepted disclosure | Public health probes the database and exposes health/capability booleans. No credentials found. Avoid aggressive health polling; retain sanitized responses. |

No new release-blocking defect was confirmed. Avoid interpreting absence of a finding as proof of exploit resistance. Broader cross-user authenticated HTTP was outside the single verification account authorization; actual foreign-owner service queries returned 404. Provider dashboard settings, exact Render SHA and runtime memory/CPU remain owner-attested. Direct Figma comparison remains unavailable.

## Verification outcomes

Fresh isolated PostgreSQL regressions passed 12 tests in 2.45 seconds across test_step78_workflows_pg.py, test_step9_security_pg.py and test_step10_deployment_pg.py. Coverage includes concurrency, stale updates, transactional rollback, malformed tokens, CSRF, mass assignment, CSV bounds and production policy. Existing full CI at run 48950626894 passed all required jobs for bfe43db. Two dependency deprecation warnings remain. Source and infrastructure were unchanged.

Sanitized evidence is under [step10.6](qa/step10.6). Production head remains 0003_user_auth_workspaces; demo counts 6/8/14/22, two private terminal invoices, no stored originals and no active sessions. Private records remain USD 1540.00 each. No commercial readiness claim. Step 10.7 is not started.
