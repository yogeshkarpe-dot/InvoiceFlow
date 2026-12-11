# Deployment & Operations Runbook — InvoiceFlow AI

**Version:** 1.0  
**Budget:** \$0.00/month (**Strict Rule:** Do not deploy or activate paid services or billing upgrades without explicit user permission.)  
**Platforms:** GitHub + Neon (Free PostgreSQL) + Render (Free Web Service) + Cloudflare Pages (Free) + Google AI Studio (Free Gemini API)

---

## 1. Zero-Cost Cloud Topology

**Step 9 release gate (2026-12-10):** This is a planning runbook, not evidence of deployment. Follow [DEPLOYMENT-PREREQUISITES.md](DEPLOYMENT-PREREQUISITES.md) and [RELEASE-READINESS-REPORT.md](RELEASE-READINESS-REPORT.md) before using the historical examples below. Production now requires independent signing/proxy secrets, explicit HTTPS origins/TLS database settings and Secure cookies. Keep public synthetic deployment live extraction disabled. Original private documents are discarded, so the historical document-storage soft budget is not an implemented quota or durable-storage guarantee. Render Free disk is ephemeral; any later-review storage implementation needs separate approval and durability/authorization/capacity tests. Recheck actual provider/hosting free allowances and Gemini unpaid-service terms at Step 10. No infrastructure has been provisioned in Step 9.

```text
GitHub Repository (main branch)
 ├──► Cloudflare Pages (Auto-deploy frontend/ -> static dist/ + Pages Functions same-origin proxy)
 │      └── functions/api/[[path]].ts proxies /api/* -> https://<your-render-service>.onrender.com/api/*
 │
 └──► Render Free Web Service (Auto-deploy backend/ -> Python 3.12)
        ├── Connects via SSL to Neon Free PostgreSQL (DATABASE_URL)
        └── Calls Google Gemini API via HTTPS (GEMINI_API_KEY)
```

---

## 2. Free-Tier Platform Limits & Design Mitigations

| Service | Free Tier Limit | How InvoiceFlow AI Respects It |
| :--- | :--- | :--- |
| **Render Web Service** | `512 MB` RAM, fractional CPU, ephemeral disk, **sleeps after 15 min idle**, `750 hrs/mo` | Single Uvicorn worker (`--workers 1`), no local file reliance, frontend cold-start wake banner |
| **Neon PostgreSQL** | `1 GB` storage, `100 CU-hours/mo`, **scales to zero after 5 min idle** | `5 MB` max upload, `500 MB` aggregate document soft guard, `pool_pre_ping=True`, `pool_recycle=300` |
| **Cloudflare Pages** | `500 builds/mo`, `25 MiB/file`, `100,000` free Workers/Pages Functions req/day | Static Vite SPA (`dist/`) + same-origin Pages Function proxy (`/api/*`) for first-party `HttpOnly` refresh cookies without custom domains |
| **Google Gemini API** | ~10–15 RPM, ~500 RPD free quota (model-dependent) | Public Demo Mode never calls Gemini; authenticated upload rate-limited to `10/min/user`; inline `Part.from_bytes` |
| **GitHub Actions** | Unlimited free CI on public repos (2,000 min/mo private) | Fast lint + unit tests + `tsc` + Vite build workflow |

---

## 3. Step-by-Step Provisioning Guide

### Step 1: Google AI Studio API Key
1. Visit Google AI Studio (`aistudio.google.com`) and create a free API key.
2. Verify active free-tier Flash model code (default configured as `GEMINI_MODEL=gemini-2.5-flash`).
3. Keep billing disabled if strict \$0 guarantee is required (free tier enforces quota limits automatically without charges).

### Step 2: Neon Free PostgreSQL
1. Create a Neon project in the **same geographic region** as your Render web service (e.g., `US East (Ohio/Virginia)` or `EU Frankfurt`) to minimize query latency.
2. Copy both connection strings:
   - **Pooled connection string** (`...-pooler...neon.tech/...?sslmode=require`) → `DATABASE_URL` (rewrite scheme prefix to `postgresql+psycopg://...`).
   - **Direct connection string** (non-pooler) → `DIRECT_DATABASE_URL` (recommended for running `alembic upgrade head`).

### Step 3: Render Free Web Service (`backend/`)
1. Connect GitHub repo → select **Web Service**, **Root Directory:** `backend`, **Runtime:** `Python 3.12`, **Plan:** `Free`.
2. **Build Command:**
   ```bash
   pip install --upgrade pip && pip install -r requirements.txt && alembic upgrade head
   ```
   *(If `DIRECT_DATABASE_URL` is configured for Alembic, `alembic/env.py` uses `DIRECT_DATABASE_URL` when set, falling back to `DATABASE_URL`.)*
3. **Start Command:**
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1
   ```
4. **Health Check Path:** `/api/v1/health`
5. **Environment Variables (Render Dashboard → Environment):**
   - `APP_ENV=production`
   - `DATABASE_URL=postgresql+psycopg://...`
   - `DIRECT_DATABASE_URL=postgresql+psycopg://...`
   - `GEMINI_API_KEY=<secret>`
   - `GEMINI_MODEL=gemini-2.5-flash`
   - `AUTH_SECRET=<random-64-char-hex-secret>`
   - `JWT_ISSUER=invoiceflow-api`
   - `JWT_AUDIENCE=invoiceflow-spa`
   - `ACCESS_TOKEN_TTL_SECONDS=900`
   - `REFRESH_TOKEN_TTL_SECONDS=604800`
   - `PASSWORD_RESET_TOKEN_TTL_SECONDS=1800`
   - `TRUSTED_FRONTEND_BASE_URL=https://<your-site>.pages.dev`
   - `TRUSTED_ORIGINS=https://<your-site>.pages.dev`
   - `COOKIE_SAMESITE=lax`
   - `COOKIE_SECURE=true` *(auto-enabled whenever `APP_ENV` is not `development`/`test`)*
   - Optional free SMTP relay (for live password reset emails): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`
   - `CORS_ORIGINS=https://<your-site>.pages.dev`
   - `MAX_UPLOAD_BYTES=5242880`
   - `MAX_LIVE_STORAGE_BYTES=524288000`
   - `AUTO_SEED_DEMO_ON_STARTUP=true` *(or run `python -m app.demo.seed` manually once; keeping idempotent startup check guarantees demo rows always exist after fresh deploys!)*

### Step 4: Cloudflare Pages (`frontend/`) & Same-Origin API Proxy
1. Connect GitHub repo → **Pages** → **Root Directory:** `frontend`.
2. **Build Command:** `npm ci && npm run build`
3. **Build Output Directory:** `dist`
4. **Same-Origin Pages Function Proxy Plan (`frontend/functions/api/[[path]].ts`):**
   - Configure Pages environment variable `BACKEND_ORIGIN=https://<your-render-service>.onrender.com`.
   - Frontend calls relative `/api/v1/...` on the same `https://<your-site>.pages.dev` origin, and Pages Functions proxies the request (`Cookie`, `Set-Cookie`, `Authorization`, `X-CSRF-Token`, `Origin`) upstream to `BACKEND_ORIGIN` on Cloudflare's free tier (`100,000 req/day`). Zero purchased domain is needed while preserving first-party `HttpOnly; SameSite=Lax; Secure` refresh cookies!
   - *(Local dev `vite.config.ts` dev-server proxy maps `/api` → `http://localhost:8000` with the exact same same-origin cookie behavior.)*
5. **Frontend Environment Variable (optional override for split-origin local tooling):** `VITE_API_BASE_URL=/api/v1` (or explicit URL in standalone non-cookie tests).
6. Ensure SPA fallback works cleanly on direct route refresh (`/invoices/:id`): Cloudflare Pages automatically serves `index.html` for missing non-`/api/*` paths when no custom `404.html` exists; verify `/invoices` reload works after deploy.

### Step 5: GitHub Actions CI (`.github/workflows/ci.yml`)
Runs on every push & PR to `main`:
- **Backend job:** Python 3.12 → `pip install -r requirements.txt -r requirements-dev.txt` → `ruff check .` → `pytest`
- **Frontend job:** Node 20 → `npm ci` → `npx tsc --noEmit` → `npm test` → `npm run build`

---

## 4. Environment Variable Reference

### `backend/.env.example`
```ini
APP_ENV=development
APP_NAME=InvoiceFlow AI
LOG_LEVEL=INFO
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/invoiceflow
DIRECT_DATABASE_URL=
CORS_ORIGINS=http://localhost:5173
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
GEMINI_TIMEOUT_MS=30000
GEMINI_MAX_RETRIES=1
AUTH_SECRET=replace-with-64-char-random-hex
JWT_ISSUER=invoiceflow-api
JWT_AUDIENCE=invoiceflow-spa
ACCESS_TOKEN_TTL_SECONDS=900
REFRESH_TOKEN_TTL_SECONDS=604800
PASSWORD_RESET_TOKEN_TTL_SECONDS=1800
TRUSTED_FRONTEND_BASE_URL=http://localhost:5173
TRUSTED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
COOKIE_SAMESITE=lax
COOKIE_SECURE=
REFRESH_COOKIE_NAME=invoiceflow_refresh_token
CSRF_COOKIE_NAME=invoiceflow_csrf_token
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=false
MAX_UPLOAD_BYTES=5242880
MAX_PDF_PAGES=5
MAX_LIVE_STORAGE_BYTES=524288000
AUTO_SEED_DEMO_ON_STARTUP=true
```

### `frontend/.env.example`
```ini
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

---

## 5. Troubleshooting Runbook

| Symptom | Likely Cause | Resolution |
| :--- | :--- | :--- |
| Initial load hangs 30–50s then succeeds | Render Free Tier cold start + Neon scale-to-zero | Expected free-tier behavior; frontend wake banner informs user automatically |
| `401` / CORS blocked in browser console | `CORS_ORIGINS` missing exact `https://*.pages.dev` origin or trailing slash mismatch | Match exact origin scheme + host without trailing slash in Render env vars |
| `psycopg` `DuplicatePreparedStatement` error on Neon | Pooled Neon endpoint (`-pooler`) with prepared statements enabled | Ensure `connect_args={"prepare_threshold": None}` is set in `db/session.py` |
| `429` or `EXTRACTION_FAILED` from Gemini | Free tier RPM/RPD limit hit or model string deprecated | Wait 60s and use **Retry Extraction**; verify active `GEMINI_MODEL` in AI Studio |
| Render OOM (`512 MB` exceeded) | Multiple Uvicorn workers or heavy in-memory blob queries | Verify `--workers 1` in Start Command and ensure list endpoints exclude `invoice_documents` |
