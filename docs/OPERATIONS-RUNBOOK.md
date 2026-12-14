# Portfolio operations runbook

## Current operational release — 2026-12-14

- Application: **ae46dd0cae9e90020e840f5922b3636f01933bfd**, production branch `release/portfolio-v1-ux`.
- Frontend: https://invoiceflow-b6x.pages.dev; backend: https://invoiceflow-api-k49h.onrender.com.
- Exact-head CI: [run 49148136234](https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/49148136234), all three required jobs successful. [Current production acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) supersedes prior authentication holds.
- Immediate rollback: **bfe43db4c94c4984b3a6cd29d1f300caef173ed5**, `release/portfolio-v1-verified`; original fallback **927bdce62e042ad35e3340ad65de2d4f66445886**, `release/portfolio-v1`.
- Restore the immediate rollback backend first, then matching Pages production assets, only after incident assessment/authorization. Preserve secrets, exact origins, pool 2+1, live-off policy and database. No database downgrade/reset/reseed. Verify health dependency fields, proxy, authentication and demo after restoration. The older version lacks the latest product wording/navigation corrections; disclose those trade-offs.
- Render exact SHA/runtime/Free-Singapore settings remain owner-confirmed; API behavior, Pages asset identity and production acceptance are independently evidenced. Provider usage/backup restoration remain unverified; health is not a runtime SHA attestation.
- The following dated measurements/provider limits and earlier incident procedures are retained. Their former current SHA is historical. No keep-alive, automatic redeployment, paid resource or new monitoring service was introduced.


2026-12-12 ? Current approved bfe43db4c94c4984b3a6cd29d1f300caef173ed5 on release/portfolio-v1-verified. Rollback release/portfolio-v1 remains 927bdce62e042ad35e3340ad65de2d4f66445886. Public frontend https://invoiceflow-b6x.pages.dev, backend https://invoiceflow-api-k49h.onrender.com. **GO for separately authorized Step 10.7.** No changes were deployed during this review.

## Configuration and evidence

Render Free Singapore, Python 3.12.13, one worker, manual deployment, origin and secret settings remain owner-confirmed. HTTP independently verifies health/capability, frontend promotion and security headers. Current CI run 48950626894 passed all three required jobs. No provider dashboard resource counters, live memory graphs or backup-restore drill were available.

Repository root `.`, build `pip install -r backend/requirements.txt`, start `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-proxy-headers --no-access-log`, health `/api/v1/health`. Keep LIVE_EXTRACTION_ENABLED=false, production APP_ENV, pooled TLS Neon runtime URL, pool 2+1, exact frontend origins and unchanged server proxy secret. Do not apply render.yaml blindly because its source branch says main; explicitly select the approved verified release branch. No startup migration or automatic reseed.

A normal health response has HTTP 200, status ok, database ok, demo_seeded true, gemini_configured false and live_extraction_enabled false. Inspect JSON dependency values as well as HTTP status. Liveness can still be ok while the database field is unavailable. Logs contain request IDs and sanitized paths; never copy env dumps or raw authentication traffic into tickets.

## Incident response

| Incident | Bounded response |
|---|---|
| Backend startup fails | Check latest deploy SHA, Python/build/import logs and missing-variable names. Compare approved command and secure production settings. Preserve secrets; never turn off validation. Correct environment configuration and redeploy the same verified SHA. Source changes require review/CI. |
| Database unavailable | Inspect health dependency JSON and sanitized request ID. Verify Neon project/branch awake and pooled runtime URL/TLS/channel binding privately. Check 2+1 pool and connection exhaustion. Allow one bounded retry after wake; avoid polling loops. Never reset or seed to repair connectivity. |
| Pages proxy error | 502 PROXY_MISCONFIGURED means production BACKEND_ORIGIN or encrypted PROXY_SHARED_SECRET missing/invalid. 403 PROXY_AUTH_REQUIRED suggests mismatch or rejected direct access. 502 BACKEND_UNAVAILABLE suggests wake/timeout/upstream failure. Preserve exact HTTPS backend authority, compare secrets privately and redeploy Functions after binding changes. |
| Slow first visit | Explain free-tier wake notice; allow dashboard up to 60 seconds. Retry once after service availability is confirmed. Stop and inspect logs for repeated errors. No uptime ping or paid upgrade. |
| Deployment failure | Keep or restore the last successful approved application revision. Compare all three exact-SHA CI jobs before retrying. Production Pages promotion must be checked separately from preview success. No migration is needed for these revisions. |
| Credential exposure | Stop affected usage, privately rotate the exposed credential at its provider and update only affected services. Rotating AUTH_SECRET invalidates sessions. Revoke refresh sessions through supported maintenance. Rotate PROXY_SHARED_SECRET on Render and Pages in a coordinated window, then verify denial and successful same-origin requests. Rotate Neon passwords in runtime and migration storage separately. Rotate Gemini key if exposed and preserve live-off/billing-off. Never put new values in chat/logs/Git. |
| Suspected data loss | Stop writes, retain evidence and contact owner. Check Neon restore availability and timestamp before any action. Restore only to a separate branch/database after explicit authorization, verify schema/ownership/counts, then plan a controlled switch. Do not overwrite the existing database as a diagnostic step. |

## Rollback

1. Verify original rollback ref still points to 927bdce62e042ad35e3340ad65de2d4f66445886 and record current verified SHA.
2. In Render use an available prior deployment rollback or redeploy the exact old SHA from the existing rollback branch. Free rollbacks are limited to the two most recent previous deployments. Preserve all credentials, exact origins, live-off policy and current Neon database.
3. Restore the matching Pages production deployment at the old SHA or rebuild it from the rollback ref when the old deployment is no longer retained. Keep production proxy bindings. Verify production hostname and deployment association.
4. No database downgrade, reset or reseed. Both application revisions use head 0003_user_auth_workspaces. Retain the approved/rejected private verification invoices and append-only history.
5. Smoke health, same-origin demo, authentication and ownership. The older UI may offer live extraction despite backend disablement and lacks improved capability/cold-start UX; disclose that regression while restoring service. Return to current release after a reviewed correction.

Backup limitations remain material. Provider instant restore is short-lived and account retention must be verified in the Neon dashboard. No portable backup was created or restored in this review. RPO/RTO have not been established. Do not store irreplaceable financial records under the portfolio scope.

## Free-tier and cost protection

Current official documentation was checked on 2026-12-12. Cloudflare static requests are free/unlimited when Functions are not invoked. Pages Functions share 100000 daily Workers Free requests, reset midnight UTC. Pages Free allows 500 builds/month, one at a time, 20000 files and 25 MiB per file. Actual account usage and quota fail-closed dashboard policy remain unverified. Keep paid Workers upgrades off and monitor the existing dashboard. [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/), [Pages limits](https://developers.cloudflare.com/pages/platform/limits/).

Render Free idles after 15 minutes, provides 750 instance hours/workspace/month, loses ephemeral files on restart/redeploy and can suspend after free-hour exhaustion. Keep the existing single Free service, no disk, paid job or keep-alive. Actual monthly hours/egress/CPU/memory remain dashboard-only and unverified. [Render Free documentation](https://render.com/docs/free).

Neon plans documentation updated Dec 11 lists Free 100 CU-hours/project/month, 1 GB/project storage with 20 GB account total, 5 GB public transfer/project, five-minute scale-to-zero, autoscaling up to 2 CU and up to six-hour instant restore. Earlier search/cache content still mentioned 0.5 GB; use the current official page and the owner's actual project quota. SQL size is not billed storage, compute usage or a plan attestation. No scheduled warm connections. Upgrading to usage-based plans introduces billing and is outside scope. [Neon plans](https://neon.com/docs/introduction/plans).

Gemini live-off remains the primary cost safeguard; demo uses deterministic fixtures. Keep provider billing disabled and API keys backend-only. In-memory quotas reset on restart and cannot substitute for billing controls. Do not enable AI, Neon Auth, object storage or unrelated provider products during operations.

## Integrity and maintenance

Public baseline 6 vendors, 8 invoices, 14 lines, 22 demo audits. Private baseline exactly IFLOW-UAT-BFE43DB-01 approved and IFLOW-UAT-BFE43DB-02 rejected, both USD1540.00 with two lines, one synthetic private vendor and one existing verification user. No stored originals or active sessions. Preserve these records. Read-only checks and sanitized fingerprints are in qa/step10.6/database.json. Development env remains unchanged and credentials ignored. Review logs and dashboard quotas manually when needed; never schedule artificial keep-alive requests.
