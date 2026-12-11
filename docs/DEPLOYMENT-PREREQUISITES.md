# Step 10 deployment prerequisites

Prepared in Step 9, 2026-12-10. **No deployment/provisioning has been performed.** Follow [release assessment](RELEASE-READINESS-REPORT.md) and [deployment architecture](DEPLOYMENT.md). The recommendation is a synthetic public demo with live extraction disabled; durable/confidential private processing remains blocked.

## Release gates

- [ ] Authorize Step 10 separately. Use only Cloudflare Pages, Render Free and Neon Free; no paid disk, billing activation, domain purchase or additional deployable service.
- [ ] Confirm intended audience and Gemini terms. Unpaid services are unsuitable for confidential/personal invoices; the terms also restrict API-client availability in EEA/Switzerland/UK to Paid Services. A successful synthetic smoke is not privacy clearance.
- [ ] Decide the original-document contract. Current application discards originals and returns owner `501`; session previews disappear. Render Free disk is ephemeral. For later review, evaluate existing PostgreSQL BYTEA model and implement/test authorized durable retrieval, total storage limits, retention/deletion, backup implications and restart/redeployment behavior **before** promising it.
- [ ] Keep `LIVE_EXTRACTION_ENABLED=false` for initial public synthetic deployment. Re-enable only after audience/privacy/quota gates are resolved. Preserve `GEMINI_MODEL=gemini-3.5-flash-lite`; avoid unnecessary live requests.
- [ ] Resolve or explicitly limit account recovery: free SMTP with TLS is necessary for functional production reset delivery. Do not imply recovery works without delivery configuration.

## Server-side configuration

Set secrets only through hosting secret configuration. Never put them in `VITE_*`, Git, Pages static assets, logs or screenshots. Generate two independent random secrets (at least 32 characters): AUTH_SECRET and PROXY_SHARED_SECRET. The latter must match between Pages Functions and backend and remain distinct from AUTH_SECRET. The checked-in synthetic E2E proxy secret is not suitable for deployment.

| Variable | Required production value/purpose |
|---|---|
| `APP_ENV` | `production`; other values are explicit development/test modes. |
| `AUTH_SECRET` | Strong unique signing secret, >=32 characters; never development/template value. |
| `PROXY_SHARED_SECRET` | Independent >=32-character secret on **both** Pages and backend; authenticates trusted forwarded IP and production API proxy requests. |
| `DATABASE_URL` | Neon PostgreSQL `postgresql+psycopg://...?...sslmode=require` (or verified TLS modes). URL-encode reserved password characters. Use private pooled runtime endpoint if appropriate. |
| `DIRECT_DATABASE_URL` | Direct Neon endpoint for Alembic, with TLS; do not run migrations through an incompatible transaction pooler. Blank uses DATABASE_URL. |
| `CORS_ORIGINS`, `TRUSTED_ORIGINS`, `TRUSTED_FRONTEND_BASE_URL` | Explicit actual HTTPS Pages origin(s), no wildcard/credentials/path/query; trusted base is the reset-link origin. Include only intended preview origins. |
| `COOKIE_SECURE`, `COOKIE_SAMESITE` | `true`, `lax`; refresh cookie host-only Path `/api/v1/auth`; do not set a Render domain on first-party proxy cookies. |
| `LOG_LEVEL` | `INFO` or stricter; debug rejected in production. |
| `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION` | `false`; production rejects an enabled bypass. |
| `LIVE_EXTRACTION_ENABLED` | **`false` for the initial public synthetic deployment**. Disables private provider work, not demo. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Key only if live enabled; Free Tier with billing disabled; model `gemini-3.5-flash-lite`. Never expose the key to browser. |
| `GEMINI_TIMEOUT_MS`, `GEMINI_MAX_RETRIES` | <=30000 ms per attempt and <=1 retry. Use zero retries if minimizing calls is preferred. |
| `EXTRACTION_MAX_CONCURRENT` | `1` default; hard supported bound 2. One Uvicorn worker/one backend instance. |
| `EXTRACTION_REQUESTS_PER_MINUTE`, `EXTRACTION_REQUESTS_PER_DAY` | Defaults 10/minute and 100/rolling 24 hours; count SDK attempts including failures/retries. Set below actual provider/model allowances. In-memory and reset on restart, not durable monthly accounting. |
| `MAX_UPLOAD_BYTES`, `MAX_PDF_PAGES` | <=5242880 bytes and <=5; image max 25M pixels/10000 per dimension, <=200 extracted/corrected lines. |
| `MAX_LIVE_STORAGE_BYTES` | Current 524288000 setting is **not enforced storage** because originals are not saved. Must be implemented/reviewed if BYTEA storage is adopted. Leave room for records/indexes/audits under actual free database allowance. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_USE_TLS` | Existing free SMTP delivery, TLS `true`, controlled verified sender. No dev outbox in production. Test only a dedicated controlled recipient after authorization. |
| JWT issuer/audience and TTL variables | Retain `invoiceflow-api`, `invoiceflow-spa`, HS256, access900s, refresh604800s, reset1800s defaults; production rejects excessive TTLs/other algorithm. |

Pages Functions additionally requires `BACKEND_ORIGIN=https://<service>.onrender.com` (authority only, no credentials/path/query). Proxy strips incoming forwarding/secret headers, sets server-owned equivalents, forwards auth/cookies and preserves multiple Set-Cookie values. Render's public API rejects calls without the proxy secret except `/api/v1/health`. Uvicorn must not independently trust arbitrary forwarded addresses. API base remains relative `/api/v1`; no browser cross-site backend origin is needed.

Production configuration fails at application construction for unsafe settings. This validates syntax/policy, not that credentials, SMTP, the remote model or a live database are actually available. Existing health is liveness with diagnostic fields, not a standalone readiness status code.

## Database and build/run commands

On the target dedicated production database, with secrets supplied privately, from `backend/`:

```sh
pip install -r requirements.txt
alembic upgrade head
python -m app.demo.seed
uvicorn app.main:app --host 0.0.0.0 --port "$PORT" --workers 1 --no-proxy-headers --no-access-log
```

Do not create/drop/reset production databases with test runners. Migration head is `0003_user_auth_workspaces`; run migrations once in a controlled release operation using DIRECT_DATABASE_URL, verify revision and seed idempotently. Test rollback/backups with synthetic data before introducing any private records. SQLAlchemy uses pool_pre_ping, pool_size5/max_overflow5/recycle300 and disables server prepared statements for pooler compatibility; validate against actual Neon connection allowance and free sleep behavior.

From `frontend/`:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Pages output is `frontend/dist`; include Functions from `frontend/functions`, SPA route fallback and generated `_headers`. Do not enable source-map publication or add inline/eval scripts to work around CSP. Build uses lazy routes/charts/PDF worker. No frontend secret is required. The Python dev/test tool advisory is not in `requirements.txt`; CI private `--basetemp` mitigates the installed pytest 8.x temporary-root issue pending a deliberate compatible upgrade.

## Step 10 acceptance checks

- [ ] Rerun [TESTING.md](TESTING.md) against a dedicated synthetic test database after resolving actual dependencies; inspect npm/pip advisories again. Local Step 9 passes are not a deployed CI result.
- [ ] `/api/v1/health` returns 200 for liveness; **inspect JSON** for `database=ok`, `demo_seeded=true`. `gemini_configured=false` is expected with live disabled. `true` only means enabled/key present, not verified provider health. Readiness should inspect these fields/migration head, not only HTTP200.
- [ ] Verify direct Render private API403, proxied APIs functional, no forged forwarding header bypass and multiple Secure/HttpOnly/SameSite cookies survive actual Pages → Render responses.
- [ ] Verify CSRF origin/header checks, account isolation, refresh/logout/password policy and reset delivery with dedicated synthetic accounts. Do not save auth state or reset links in public CI artifacts.
- [ ] Verify static CSP/referrer/nosniff/HSTS, navigation fallback, PDF worker, charts, CSV download and mobile keyboard behavior on actual HTTPS host.
- [ ] Verify public demo without registration and with real AI disabled/quota unavailable. Initial dataset/assets need backend; backend outage must show recovery rather than false success. Demo mutations must not write private records or audits.
- [ ] Measure Render cold start and sleep recovery; monitor safe request IDs/status/type/timing, free memory/connections and database quota. Do not claim a service-level guarantee from local tests.
- [ ] If live synthetic mode is authorized and terms-compatible, confirm billing disabled and use the existing opt-in smoke **once only when changed deployment/configuration requires it**. Reuse verified Step 8 evidence otherwise; never enable smoke in ordinary regression CI.
- [ ] For any adopted durable storage, prove owner retrieval survives process restart/redeployment, other account gets404, deletion/limits are enforced and original bytes do not change on correction. Current zero-storage MVP cannot pass this gate.
- [ ] Record actual deployed revision, limitations, retention/privacy wording and recovery availability before making public readiness claims.
