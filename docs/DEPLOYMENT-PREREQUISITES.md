# Deployment prerequisites — current gate summary

Updated for Step 10.1 on 2026-12-11. This supersedes Step 9's historical hosting examples. No cloud resources or deployment exist as a result of this milestone.

Read [deployment runbook](DEPLOYMENT.md), [checklist](DEPLOYMENT-CHECKLIST.md), [preparation report](DEPLOYMENT-PREPARATION-REPORT.md) and preserved [Step 9 release assessment](RELEASE-READINESS-REPORT.md).

The approved engineering recommendation remains a synthetic public demo with `LIVE_EXTRACTION_ENABLED=false`, no production Gemini key, no confidential documents and no durable original-document promise. Preserve `gemini-3.5-flash-lite`; local regression uses deterministic fixtures and never invokes real Gemini.

Mandatory before release: reviewed release commit, all three required CI checks on that exact SHA, explicit Step 10.2 authorization, free-plan/billing confirmation, independent signing/proxy secrets, exact HTTPS origins, TLS pooled/direct Neon URLs, one-operator migrations and explicitly approved synthetic seed. Never migrate development records.

Render Free blocks SMTP ports25/465/587 and has no shell/one-off/pre-deploy release job. Migrate privately from a trusted checkout; never in build/startup. Recovery email is unavailable in the default plan and the API/UI must say so. Account-bearing use requires a recovery decision; a hypothetical relay is not verified delivery.

`backend/.env.production.example` names actual settings. Pages server bindings are `BACKEND_ORIGIN` and `PROXY_SHARED_SECRET`; public API base is `/api/v1`. Runtime DB pool is2+1, timeout10s, pre-ping/recycle300, psycopg prepared statements off. `AUTO_SEED_DEMO_ON_STARTUP` and `MAX_LIVE_STORAGE_BYTES` currently do not implement seeding or storage enforcement. Seed explicitly; originals are discarded.

Step 9 H04/H05 remain gates for durable/confidential private use. Live quotas are process-local and reset on restart, so broader public live extraction is not authorized. No paid infrastructure, domain, email subscription, object storage or billing activation is introduced. Remote HTTPS/edge cookie/cold-start/memory checks belong to Step 10.2 acceptance, not preparation evidence.
