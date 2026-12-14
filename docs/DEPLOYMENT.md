# Deployment preparation and runbook — InvoiceFlow AI

## Current deployment overlay — 2026-12-14

Implementation and production acceptance are complete at **ae46dd0cae9e90020e840f5922b3636f01933bfd**, branch **release/portfolio-v1-ux**. Frontend https://invoiceflow-b6x.pages.dev; backend https://invoiceflow-api-k49h.onrender.com. Current operational instructions are in [the runbook](OPERATIONS-RUNBOOK.md) and [production acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md).

The sections below retain initial setup history. `main`, placeholder provider domains and instructions to create/migrate/seed resources describe that preparation stage, not the existing production configuration. **Do not re-provision, migrate, seed or redeploy as part of documentation closure.** `render.yaml` remains a preparation template with branch main; it is not evidence of the current connected release branch. Keep manual deployment, current origins/secrets, live extraction off and existing database unchanged. Final integration into main will require matching CI but no automatic production promotion. Provider limits below are dated documentation checks, not newly inspected account quotas.


Updated 2026-12-11 for **Step 10.1 only**. No cloud resources created, application deployed, commit made or push performed. These instructions are for the separately authorized Step 10.2. Read [checklist](DEPLOYMENT-CHECKLIST.md), [preparation report](DEPLOYMENT-PREPARATION-REPORT.md) and [Step 9 assessment](RELEASE-READINESS-REPORT.md) first.

The supported initial release is a **synthetic portfolio demo with live extraction disabled**. It does not promise durable original-document storage, confidential processing or working recovery email. Do not invite users to rely on private accounts until recovery delivery is resolved or the limitation is explicitly accepted and disclosed.

## Architecture and release control

Browser → HTTPS `https://YOUR_SITE.pages.dev` → static React assets or `/api/*` Pages Function → fixed HTTPS `https://YOUR_SERVICE.onrender.com` → Neon pooled PostgreSQL. Gemini stays backend-only and off for the initial release. Use provider subdomains/certificates; no purchased domain, object storage, queue or third deployable unit.

Deployment branch: `main`. Disable automatic production deployments in BOTH providers and disable Pages preview deployments (or keep previews isolated from production bindings). Merge only reviewed changes after these exact GitHub checks pass on the intended commit:

- `Backend Lint, Migrate & Test`
- `Frontend Typecheck, Test & Build`
- `Browser Integration (Synthetic)` (added in Step 10.1; must run remotely after an authorized push)

Configure these as required branch checks in GitHub Settings → Rules → Rulesets for `main` if available for the repository plan. No deployment action/token/webhook is added to CI. Provider Git integration does not automatically wait for GitHub checks: an operator must verify the green **same SHA**, then trigger manual deployments of that SHA. Initial service creation can itself deploy: do it only after Step 10.2 approval, database preparation and settings review.

## Official free-tier verification

Official pages reviewed 2026-12-11; check dashboard allowances again before creating anything. No credit card, billing link, paid trial conversion or upgrade is needed for this plan. If an account requires a paid selection, stop.

| Provider | Verified restrictions and preparation |
|---|---|
| Render Free | 512 MB target, fractional CPU, one instance/worker; 15-minute idle sleep, roughly minute-long wake, ephemeral disk; 750 free instance hours shared per workspace/month. No shell, one-off jobs, persistent disk or paid pre-deploy command. SMTP ports 25/465/587 blocked. Without a payment method, exhausted bandwidth/build allowances suspend service/builds rather than charge. Monitor the account's included usage. [Free service documentation](https://render.com/docs/free), [pre-deploy commands](https://render.com/docs/deploys#pre-deploy-command) |
| Neon Free | 1 GB/project storage, 100 CU-hours/project/month, 5 GB public transfer/project/month; five-minute scale-to-zero. Exceeding allowances restricts operations/compute; do not upgrade automatically. Structured records and audit/index overhead still consume storage even without originals. Short restore history is not a complete backup strategy. [Current plans](https://neon.com/docs/introduction/plans) |
| Pages Free | 500 builds/month, one concurrent build, 20-minute build timeout, 20,000 files, 25 MiB/file. Static requests avoid Function invocation using `_routes.json`. [Pages limits](https://developers.cloudflare.com/pages/platform/limits/) |
| Pages Functions / Workers Free | 100,000 shared requests/day, 10 ms CPU/request, 128 MB isolate; network waiting is not CPU time. Streaming proxy avoids parsing/serializing files. Set Functions fail behavior to **fail closed** on quota exhaustion; do not serve SPA HTML as an API success. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/) |
| Gemini | Quotas are project/model/tier dependent, not guaranteed by a hardcoded RPM table. Billing stays disabled; initial deployment omits key and disables live extraction. [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) |

Render explicitly describes Free services as suitable for hobby/testing rather than production reliability. This is a public portfolio demonstration, without an availability SLA. Do not add keep-alive pings that defeat free-tier sleep. Frequent health probes can keep Neon compute awake; monitor actual consumption.

## Accounts and preparation order (Step 10.2 only)

1. Sign in to GitHub, enable account MFA, and confirm repository access. Review the intended release SHA and green checks. Never paste credentials into issues, screenshots or commits.
2. At [Neon console](https://console.neon.tech), choose Sign up (GitHub/email), select **Free**, and create a dedicated empty InvoiceFlow project/database in a region near Render. Choose PostgreSQL **16** to match CI, or 18 matching local verification if offered. The current Neon changelog confirms supported 16/18 releases. Confirm available supported majors in the creation dashboard; do not use a preview major. [Neon supported-version update](https://neon.com/docs/changelog#postgres-minor-version-updates).
3. From Neon Connect, copy both pooled (`-pooler`) and direct URLs privately. Retain `sslmode=require` and provider-supplied channel binding options; prefer verified TLS hostname validation where configured. URL-encode reserved password characters. `postgres://` / `postgresql://` are normalized by Settings to `postgresql+psycopg://`. Never use SQLite or asyncpg URLs.
4. Generate two independent secrets with `python -c "import secrets; print(secrets.token_urlsafe(48))"`, executed privately twice. Store one as `AUTH_SECRET`; the other as `PROXY_SHARED_SECRET` in Render and Pages. Do not use checked-in test secrets. Keep production values distinct from local credentials.
5. Plan the Pages project name and exact `https://NAME.pages.dev` origin before configuring Render. A provider URL is not evidence that a project has been created. Set exact origins; no wildcards or arbitrary preview hosts.
6. Perform the one-operator migration/seed procedure below from a trusted local checkout. Then create the Render service with safe settings. Finally create Pages with server-only bindings and manual Git release controls. Neither deployment should run tests against production data.

## Neon database and migrations

Runtime `DATABASE_URL`: pooled Neon connection; `DIRECT_DATABASE_URL`: non-pooler migration connection, same dedicated DB, TLS on both. SQLAlchemy uses `pool_size=2`, `max_overflow=1`, `pool_timeout=10`, `pool_pre_ping=True`, `pool_recycle=300`, psycopg `connect_timeout=10`, `prepare_threshold=None`. At most three runtime connections per process. PgBouncer transaction pooling has session-state restrictions; the application does not rely on session SET/temp-table state. [Pooling](https://neon.com/docs/connect/connection-pooling), [TLS](https://neon.com/docs/connect/connect-securely).

Pre-ping discards stale pooled connections after sleep; SQLAlchemy reconnects on the next checkout. Interrupted transactions can fail safely and must be retried deliberately by the user; never automatically replay approval/registration/upload after ambiguous failure. Cold activation may exceed ten seconds and show a sanitized error; wait and retry. No connection health mechanism guarantees an in-flight transaction survives suspension.

Render Free has no usable release shell/one-off/pre-deploy job. **Do not put Alembic in build or startup.** One operator, one trusted checkout, one migration at a time; keep deployment triggers off and pause writers for any future incompatible migration. Use a private terminal/session with production environment injected by a secret manager or a separate ignored env file outside the checkout. Never edit local `backend/.env` to become production. On Windows substitute `.venv/Scripts/python.exe` / `.venv/Scripts/alembic.exe`; on Linux/macOS use `.venv/bin/...`.

From `backend/`, with the target environment supplied privately:

```sh
python -m pip install -r requirements.txt
python -c "from app.core.config import get_settings; get_settings().validate_runtime(); print('Production settings accepted')"
alembic current
alembic upgrade head
alembic current
```

Expected head: `0003_user_auth_workspaces`. Migrations are transactional PostgreSQL DDL. Verify the database identity privately first; never run test reset/drop/truncate utilities against production. On first creation, confirm no development users/records exist. Do not restore a local dump. Seed **only after the operator explicitly approves the repository's synthetic fixtures**:

```sh
python -m app.demo.seed
```

This is an idempotent synthetic seed, not a migration or user-account importer. `AUTO_SEED_DEMO_ON_STARTUP` exists in Settings but is **not consumed by startup**; it cannot substitute for this command. Keep it false in production. No schema history is changed in Step 10.1. For later upgrades, take a protected `pg_dump` with a client compatible with the server and verify a restore into a separate disposable DB before changing production. Neon Free retention is short; do not assume unlimited point-in-time recovery.

## Exact Render dashboard / Blueprint settings

Sign up at [Render](https://dashboard.render.com) using GitHub/email → New → Web Service → connect only this repository. Select **Free**, Python runtime, branch `main`, automatic deploys **Off**. Root `.` (repository root) is intentional: it includes the existing repository-level `samples/` dependency explicitly. Native Python services can access files outside their root, but this plan avoids that dependency and keeps sample changes within the root. [Render monorepo behavior](https://render.com/docs/monorepo-support). The Python application still lives in `backend/`; this preserves the two-unit architecture.

| Setting | Value |
|---|---|
| Blueprint | root `render.yaml` (review only until authorized) |
| Python | `PYTHON_VERSION=3.12.13` |
| Root directory | `.` |
| Build | `pip install -r backend/requirements.txt` |
| Start | `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --no-proxy-headers --no-access-log` |
| Health | `/api/v1/health` |
| Instance / automatic deploys | `free` / Off (`autoDeployTrigger: off`) |

No `--reload`, migration, seed, paid disk or cron in startup. Set environment values from `backend/.env.production.example` in Environment before releasing. Never create a Render Postgres instance as a substitute for Neon: its Free expiry differs. Blueprint secret entries use `sync:false`; fill these manually. Optional SMTP/key settings remain absent for the default demo.

Resource assessment: bounded 5 MiB uploads, three upload slots, two password-hash slots (~19 MiB each), <=200 lines, <=5,000 CSV rows, one AI slot and three database connections are compatible design targets for 512 MB. Python/SDK/parser memory and malicious PDF decompression mean this is not proof of a worst-case RAM bound. Local Windows memory is not a Linux Render benchmark; measure actual RSS/CPU after deployment and stop/reduce traffic on OOM. No paid scaling fallback.

## Production variables (actual source names)

`backend/.env.production.example` is the complete safe checklist. Empty secrets intentionally cannot pass production validation. Set values in hosting secrets; do not load this template verbatim.

| Category | Variables / required policy |
|---|---|
| Application/logs | `APP_ENV=production`, `APP_NAME=InvoiceFlow AI`, `API_V1_PREFIX=/api/v1`, `LOG_LEVEL=INFO` (no DEBUG). Uvicorn access logging disabled so reset query tokens do not enter access logs. |
| Database | `DATABASE_URL`, `DIRECT_DATABASE_URL` as above; TLS required by production Settings for both when direct is set. |
| Signing/tokens | independent `AUTH_SECRET`, `JWT_ALGORITHM=HS256`, `JWT_ISSUER=invoiceflow-api`, `JWT_AUDIENCE=invoiceflow-spa`, `ACCESS_TOKEN_TTL_SECONDS=900`, `REFRESH_TOKEN_TTL_SECONDS=604800`, `PASSWORD_RESET_TOKEN_TTL_SECONDS=1800`. |
| Cookies | `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`, `REFRESH_COOKIE_NAME=invoiceflow_refresh_token`, `CSRF_COOKIE_NAME=invoiceflow_csrf_token`; host-only, no Domain variable. |
| Origins/proxy | `CORS_ORIGINS`, `TRUSTED_ORIGINS`, `TRUSTED_FRONTEND_BASE_URL` = exact production HTTPS Pages origin. `PROXY_SHARED_SECRET` identical on both servers. No trusted-IP wildcard/Uvicorn proxy trust. |
| AI | `LIVE_EXTRACTION_ENABLED=false`, empty `GEMINI_API_KEY`, preserve `GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_TIMEOUT_MS=30000`, `GEMINI_MAX_RETRIES=0`, `EXTRACTION_MAX_CONCURRENT=1`, `EXTRACTION_REQUESTS_PER_MINUTE=10`, `EXTRACTION_REQUESTS_PER_DAY=100`. |
| Upload/privacy | `MAX_UPLOAD_BYTES=5242880`, `MAX_PDF_PAGES=5`, `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=false`. No original storage switch exists; `MAX_LIVE_STORAGE_BYTES=524288000` is unused future-storage configuration, not a working quota. `AUTO_SEED_DEMO_ON_STARTUP=false` as above. |
| Recovery | Leave `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` empty; `SMTP_PORT=587`, `SMTP_USE_TLS=true` defaults do not overcome Render's port block. |
| Pages build (nonsecret) | `NODE_VERSION=22.24.0`, `SKIP_DEPENDENCY_INSTALL=true`, `VITE_API_BASE_URL=/api/v1`. |
| Pages server bindings | `BACKEND_ORIGIN=https://YOUR_SERVICE.onrender.com`, secret `PROXY_SHARED_SECRET`; neither uses a `VITE_` prefix. |

Production validation checks unsafe configuration, not remote credential correctness. `AUTH_SECRET` rotation invalidates JWTs; proxy-secret rotation requires coordination across both providers. Never dump environment to logs to debug validation errors.

## Exact Cloudflare Pages settings

At [Cloudflare dashboard](https://dash.cloudflare.com), sign up on Free → Workers & Pages → Create application → Pages → Connect to Git → choose this repository. Choose framework Vite / custom values below. Do not choose Workers-only deployment or a paid Workers plan. Disable automatic production deployment and previews in branch deployment controls; confirm these controls before a future push.

| Setting | Value |
|---|---|
| Production branch / root | `main` / `frontend` |
| Node | `22.24.0` via `NODE_VERSION` (root `.nvmrc` also pins CI) |
| Dependency installation | `npm ci` (set `SKIP_DEPENDENCY_INSTALL=true` to avoid a duplicate implicit install) |
| Build command | `npm ci && npm run build` |
| Output | `dist` |
| Public build variable | `VITE_API_BASE_URL=/api/v1` |
| Functions | compiled from `frontend/functions`, server bindings from previous table |

See [build image settings](https://developers.cloudflare.com/pages/configuration/build-image/). Git integration compiles Functions; dragging only `dist` into the dashboard is not equivalent. No Wrangler project/API token is needed for this Git-based plan. Keep production bindings out of preview environments.

`public/_routes.json` invokes Functions for `/api/*` only, preserving static asset availability/quotas. No top-level `404.html` or wildcard rewrite is needed: Pages serves `index.html` for missing SPA paths. Verify `/invoices`, `/audit`, `/settings/profile`, login/reset and `/invoices/<uuid>` directly, including reload. Invalid SPA routes use the React not-found screen. [Official SPA behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/).

`public/_headers` becomes `dist/_headers`: CSP restricts scripts/connect/fonts to self, permits local Blob PDF worker/images, disallows frames/objects and framing, and applies HSTS/nosniff/no-referrer/permissions restrictions. Inline styles remain necessary for existing chart/Radix layouts; no inline/eval script exception. Hashed `/assets/*` cache immutable for one year; HTML revalidates. Brand assets/fonts stay on-origin. Vite emits the PDF worker (~1.27 MB) and lazy PDF/chart/route chunks; all are below the asset cap. Synthetic source PDFs remain repository `samples/` served through the backend; seeded preview PDFs/PNGs are generated deterministically. Do not add CDN PDF scripts or publish source maps. Functions do not inherit `_headers`; proxy explicitly adds no-store/nosniff/no-referrer/frame restrictions and preserves upstream document sandbox CSP. Reset tokens in URLs require no-referrer and no analytics/query logging.

## Same-origin proxy and authentication

The implemented `frontend/functions/api/[[path]].ts` accepts only implemented route/method combinations. It preserves query, multipart streams, JSON, Authorization, Cookie, CSRF and Origin/Referer; streams binary PDF/image/CSV responses, preserves status/download headers, and appends every Set-Cookie separately. Fixed server-configured HTTPS backend origin, no redirects followed, no arbitrary URL parameter. It strips hop-by-hop headers including Connection-nominated headers and spoofed forwarded/proxy credentials, then sets the shared secret and Cloudflare visitor IP itself. All proxy responses disable caching; safe 502 envelopes cover missing config, network failure and 65-second upstream timeout. No automatic mutation retries. Unknown routes/methods are 404/405.

Render requires the proxy secret on production `/api/*` except public health; direct requests cannot skip Bearer auth/rate/AI checks. Use `--no-proxy-headers`: rate limiting independently validates the shared secret before accepting the forwarded IP. Never expose it in build variables or browser requests.

The browser receives cookies on its **Pages host**, not Render. Refresh: host-only, HttpOnly, Secure, SameSite=Lax, Path `/api/v1/auth`; CSRF: readable, same security attributes, Path `/`. Access tokens stay in memory, refresh is single-flight, rotation/replay checks remain in PostgreSQL. Trusted Origin/Referer AND double-submit X-CSRF-Token remain mandatory for refresh/cookie logout. No cookie-domain rewrite, query-token previews or browser cross-site Render calls.

Registration/login/session restoration/logout/password change work architecturally; actual first-party HTTPS behavior must pass Step 10.2 smoke. **Recovery is unavailable by default**: production without SMTP returns uniform `503 PASSWORD_RECOVERY_UNAVAILABLE` before account lookup; existing UI shows actionable server error instead of inbox success. Standard SMTP is blocked on Render Free. A genuinely free TLS relay on a permitted alternative port could use existing code, but none is selected or verified. HTTPS email adapters would be separate work; no paid email subscription introduced. Configured SMTP outage still gives uniform generic responses to avoid enumeration; delivery success must be verified independently. Never publish reset links/tokens or enable development outbox in production.

## Storage, demo availability and AI privacy

Original uploads are **not retained** in PostgreSQL or filesystem. `invoice_documents` exists as an unused BYTEA model; it does not imply persistence. Only structured extraction/metadata/audits survive restarts via Neon. Browser File/Blob previews vanish with page/session memory and require local reattachment; owner document API returns 501, non-owner 404. Redeploys do not restore originals. This is the established privacy policy, not a deployment storage blocker for the synthetic demo. No storage service or binary persistence is added. Durable review remains separately blocked.

Anonymous demo needs no account/key/upload/private DB records and consumes no Gemini quota. Read-only dashboard/list/audit require seeded backend data; sample replay/validation/assets use deterministic backend fixtures. Visitor edits/decisions/exports stay in sessionStorage. There is no backend seed HTTP endpoint; operators run the CLI. The static shell/brand/lazy assets remain available while backend sleeps; data/assets can fail with retry/wake guidance. Bundling the entire dataset/validator would duplicate domain behavior; no offline application is introduced. Do not advertise the current demo as fully offline.

If separately authorizing live synthetic extraction later, use only synthetic or non-confidential documents, approved adult audiences/regions and a backend-only Free Tier key with billing disabled. Preserve the verified model; account rate limit 10 uploads/minute, global atomic attempts 10/minute and 100/rolling day, one concurrent extraction, 30-second attempt timeout, at most one retry (deployment sets zero). Failures/retries consume attempt budgets; provider quota errors are sanitized 429 and timeouts 504. Limits are per process, reset on restarts, and are not durable project/monthly controls. Public account registration is not an authorization allowlist; no allowlist feature exists. Keep live OFF until stronger audience/quota controls are separately reviewed.

Google's unpaid-service terms allow use of submitted content/output for product improvement with human review and prohibit sensitive/confidential/personal submissions; they also impose age and regional API-client restrictions, including paid-only availability in EEA/Switzerland/UK. Do not enable geographically unrestricted live API use under this plan. [Official terms](https://ai.google.dev/gemini-api/terms). Existing upload disclosure warns about Free Tier processing. The initial deployment sends no Gemini requests and does not change the Step 8 verified model/evidence.

## Rehearsal and future deployment sequence

Local deterministic commands and isolated `_e2e` database setup are in [TESTING.md](TESTING.md). Do not run browser and pytest suites concurrently on the same DB. Step 10.1 rehearses real PostgreSQL, production settings via HTTPS ASGI, actual production-built SPA and browser workflows with fixture SDK output; no real Gemini. Vite preview uses a local development proxy, **not Cloudflare's edge runtime**. Proxy unit tests exercise stream/header/cookie behavior; actual edge CPU, multi-cookie API, provider TLS, wake latency and Render memory remain deployment acceptance checks.

For Step 10.2: verify same-SHA CI → approve synthetic seed → migrate direct Neon once → verify head/seed → manually deploy backend → inspect health fields and direct-api denial → manually build/deploy frontend/Functions → run acceptance smoke → record actual SHA/origins/results before sharing publicly.

Expected health JSON: HTTP200, `status=ok`, `database=ok`, `database_issue=null`, `demo_seeded=true`, `gemini_configured=false`, UTC `timestamp`. HTTP200 alone is liveness, **not readiness**; DB errors can still return200. If fields are wrong, do not release. Health never reveals credentials, DB host or exception text; configuration boolean is not a real Gemini probe.

Smoke checklist: direct Render `/api/v1/invoices`403; Pages session/demo reads200; invalid auth401; unknown proxy route404; correct two Secure cookies after synthetic registration; reload restores session; missing/foreign CSRF rejected; password change/logout; forgot-password503 truthfully displayed; demo sample PDF/PNG/multipage preview, correction, approval/rejection, audit/CSV/download; public demo makes no private writes/Gemini calls; private upload fails `LIVE_EXTRACTION_DISABLED`; deep links render correctly; HTML/assets/security headers correct; no browser secrets or reset-token logs; sleep/wake/restart retains structured rows and clearly loses only session previews. Do not bypass live-off to pass a smoke.

## Troubleshooting and rollback

| Symptom | Action |
|---|---|
| First request slow /502/timeout | Render and Neon may be asleep; wait, retry read, inspect health fields. Never replay uncertain writes blindly. |
| Proxy403 | Match server-only shared secrets; check Functions compiled and backend origin. Do not weaken HttpGuard or add browser secret. |
| Refresh403 | Exact HTTPS origin, first-party cookies, CSRF header/cookie and trusted Origin/Referer required. Clear stale cookies after coordinated secret/config changes. |
| Proxy404/405 | Only implemented API paths/methods allowed; update tests/allowlist with any future API contract change. |
| Demo empty/assets404 | Verify explicit synthetic seed, migration head and Render repository-root `samples/` availability. Startup seeding flag does nothing. |
| DB TLS/pool error | Compare pooled/direct hosts privately, URL encoding and TLS options; prepare_threshold disabled. Wait for compute wake. |
| Forgot-password503 | Expected on default Free deployment; no standard SMTP connectivity. Never show reset token as a workaround. |
| Live upload503 | Expected safety gate. Use synthetic sample demo. |
| SPA/PDF/chart failure | Verify dist/functions, same-origin worker/chunks, absence of top-level404, CSP errors and asset MIME. Do not add broad script CSP exceptions. |
| OOM/quota suspension | Stop traffic/builds or wait reset; inspect single-worker/limits. No automatic paid upgrade. |

Keep last known-good release SHA, matching provider configs and DB schema revision. Disable deployment triggers, set live extraction false, and return Pages to the last compatible deployment if frontend breaks. Render Free retains only two previous deploys; use dashboard rollback or manually deploy known-good SHA. A code rollback does not roll back DB changes. Prefer backward-compatible additive migrations and forward fixes; do not blindly run `alembic downgrade`, restore over an existing DB, reset data or delete resources. Any destructive recovery needs a separately reviewed backup/restore plan and authorization. Keep independent encrypted backups private; never commit production dumps. Recheck health, cookies, demo and isolation after rollback.
