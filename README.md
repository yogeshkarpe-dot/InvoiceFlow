# InvoiceFlow AI

Invoice intake, deterministic accounting validation and human review for small businesses and bookkeeping practices.

[Explore the live demo](https://invoiceflow-b6x.pages.dev) ? [Documentation](docs/README.md) ? [Release acceptance](docs/FINAL-RELEASE-REPORT.md)

InvoiceFlow brings vendor invoices into a review workspace, surfaces arithmetic discrepancies and possible duplicates, and records approval or rejection with an audit trail. It demonstrates the workflow from a source document to a reviewed, exportable ledger.

**Hosted portfolio policy** ? the public experience replays synthetic invoice fixtures. Live Gemini extraction is intentionally disabled. Explore the demo without registering, uploading real invoices or consuming AI quota. Real Gemini extraction was separately verified in local testing, as recorded in the [integration report](docs/INTEGRATION-TEST-REPORT.md). Submit only synthetic or non-confidential data.

## What you can explore

- Dashboard statistics, spend charts and flagged invoices.
- Search, filters, sorting and paginated invoice history.
- PDF review, editable headers and line items, financial validation and duplicate warnings.
- Explicit approval, rejection and duplicate-review decisions with append-only audit events.
- Summary and line-item CSV exports with formula-injection protection.
- Account authentication and isolated private workspaces. Hosted private live intake is disabled; the public sample workflow stays in the visitor's browser sandbox.

![Synthetic invoice dashboard](docs/qa/step10.5/dashboard-1440x900.png)

![Invoice review workbench](docs/qa/step10.5/review-1440x900.png)

![Hosted extraction policy](docs/qa/step10.5b/disabled-desktop.png)

## Architecture

```mermaid
flowchart LR
  Visitor[Browser SPA] --> Pages[Cloudflare Pages]
  Pages --> Proxy[Pages Functions API proxy]
  Proxy --> API[Render FastAPI service]
  API --> DB[(Neon PostgreSQL)]
  API -. Locally enabled live extraction .-> Gemini[Google Gemini]
```

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide, Recharts, PDF.js |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, psycopg 3, Alembic |
| Authentication | Argon2id, PyJWT, rotating refresh sessions |
| AI | google-genai SDK, schema-constrained extraction |
| Delivery | GitHub Actions, Cloudflare Pages/Functions, Render Free, Neon Free |

The application is a modular monolith with two deployable units, frontend and backend. The same-origin proxy forwards only supported routes to the configured backend and supplies a server-only proxy credential.

## Invoice workflow

1. Select a synthetic sample, or use a separately configured local authenticated Gemini upload.
2. Extract vendor, invoice and line-item fields against a Pydantic schema. Missing information remains null.
3. Validate financial calculations with Python Decimal and check duplicate signals.
4. Inspect the document alongside extracted fields, correct values and revalidate.
5. Approve or reject explicitly. Terminal decisions prevent further field edits.
6. Inspect the audit timeline and export filtered CSV.

Gemini supplies extracted fields. Deterministic application services calculate and verify financial amounts. Original uploaded bytes are discarded; a local visual reference may be attached in browser memory later. Public sample interactions do not modify shared demo database records.

## Authentication and privacy

Access tokens stay in application memory. Refresh tokens rotate through HttpOnly cookies, with Secure cookies in production, trusted-origin checks and double-submit CSRF protection. Private queries enforce user ownership, while public demo rows have no user owner. Refresh secrets are hashed in PostgreSQL and sessions can be revoked.

The portfolio does not offer durable original-document storage or default password-recovery email. [Security review](docs/SECURITY-REVIEW.md) describes the reviewed controls and remaining limitations.

## Local development

Use Python 3.12, Node 22.24.0 from `.nvmrc`, and a dedicated local PostgreSQL database. Commands below use Windows PowerShell. POSIX systems use the corresponding `.venv/bin` executables.

```powershell
py -V:Astral/CPython3.12.13 -m venv backend/.venv
backend/.venv/Scripts/pip.exe install -r backend/requirements-dev.txt
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Edit the local backend env privately to point at your local database and supply a generated signing secret. Keep development, test and production databases separate. The production env is never a substitute for a local test configuration.

| Configuration | Existing variable names |
|---|---|
| Environment/database | APP_ENV, DATABASE_URL, DIRECT_DATABASE_URL |
| Authentication | AUTH_SECRET, ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS |
| Cookies and origins | COOKIE_SECURE, COOKIE_SAMESITE, CORS_ORIGINS, TRUSTED_ORIGINS, TRUSTED_FRONTEND_BASE_URL |
| Backend proxy | PROXY_SHARED_SECRET |
| AI policy | LIVE_EXTRACTION_ENABLED, GEMINI_API_KEY, GEMINI_MODEL, GEMINI_TIMEOUT_MS, GEMINI_MAX_RETRIES |
| Resource limits | MAX_UPLOAD_BYTES, MAX_PDF_PAGES, EXTRACTION_MAX_CONCURRENT, EXTRACTION_REQUESTS_PER_MINUTE, EXTRACTION_REQUESTS_PER_DAY |
| Logging/recovery | LOG_LEVEL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, SMTP_USE_TLS |
| Browser public API path | VITE_API_BASE_URL |

Use the actual [backend template](backend/.env.example), [production template](backend/.env.production.example) and [frontend template](frontend/.env.example) for defaults and deployment requirements. The DB pool is configured in source as two connections plus one overflow. Keep credentials backend-only. Only explicitly opt in to local Gemini use with your own free-tier key; ordinary tests use deterministic fixtures.

Initialize a new local database and synthetic demo, then run the backend from `backend/`.

```powershell
cd backend
.venv/Scripts/alembic.exe upgrade head
.venv/Scripts/python.exe -m app.demo.seed
.venv/Scripts/uvicorn.exe app.main:app --reload --port 8000
```

Run the frontend from a separate terminal.

```powershell
cd frontend
npm ci
npm run dev
```

Do not reset or seed an existing production database. Explicit production migration and direct-versus-pooled connection instructions are in the [deployment guide](docs/DEPLOYMENT.md).

## Testing

From `backend/`, use `.venv/Scripts/ruff.exe check .` and `.venv/Scripts/pytest.exe`. For PostgreSQL coverage, set an isolated `TEST_DATABASE_URL` ending in `_e2e` and use the documented integration runner.

```powershell
# From backend/, after setting the dedicated test database URL
.venv/Scripts/python.exe scripts/integration.py prepare
.venv/Scripts/python.exe scripts/integration.py test

# From frontend/
npm test
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Browser tests require the local deterministic API and production preview running. Follow [TESTING.md](docs/TESTING.md) for the exact environment and server commands. Live Gemini tests remain explicitly opt-in and were not rerun for release closure. Release-closure verification passed 153 backend tests with one intentional live-provider skip, 140 frontend tests and eight browser groups. TypeScript, ESLint, Ruff and the production build passed. Exact commands and evidence are in the [final report](docs/FINAL-RELEASE-REPORT.md).

## Deployment and release

The hosted application uses free provider subdomains, provider-managed HTTPS, Cloudflare Pages plus Functions, a Render Free API and Neon PostgreSQL. The approved deployed application is `bfe43db4c94c4984b3a6cd29d1f300caef173ed5` on `release/portfolio-v1-verified`. The original rollback ref remains separate. See the [operations runbook](docs/OPERATIONS-RUNBOOK.md) for configuration, incidents and rollback.

Version `v1.0.0` is prepared for owner approval. Commit, tag and GitHub release publication are pending separate authorization. Documentation closure does not redeploy the application.

## Known limits

Public live AI extraction is off. Original documents are not retained, password recovery email is unavailable, and Render/Neon may sleep. Counters are process-local, free-tier capacity is limited, and backup restoration has not been independently rehearsed. The accepted pytest development-tool advisory remains mitigated and unresolved. The portfolio makes no commercial uptime, compliance, accuracy or business-savings claim. See [performance evidence](docs/PERFORMANCE-REPORT.md), [production UAT](docs/PRODUCTION-UAT-REPORT.md) and [release notes](CHANGELOG.md).
