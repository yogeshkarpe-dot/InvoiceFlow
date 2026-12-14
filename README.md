# InvoiceFlow AI

**An AI-assisted accounts payable workspace for reviewing invoices, resolving discrepancies and recording approval decisions.**

Manual invoice entry makes it easy to miss an incorrect total, process the same bill twice or lose track of an approval. InvoiceFlow brings invoice details, financial checks, possible duplicates and activity history into one review workflow for small-business owners, accountants and accounts payable teams.

[Explore the live demo](https://invoiceflow-b6x.pages.dev) | [Documentation](docs/README.md) | [Production acceptance](docs/PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md)

## Try the demo

No account or API key is needed. Open the dashboard, select **Invoice options**, choose a sample invoice and review its details. Try a correction, inspect the checks, make a demo approval or rejection, and export the results. **Reset Demo** restores your browser's starting view.

The hosted portfolio uses fictional invoices and prepared sample results. **Live AI extraction is deliberately disabled**, including after sign-in. Demo changes stay in your browser tab and do not change the shared invoice records. Accounts open a separate private workspace; creating one does not unlock hosted live processing. Do not submit confidential financial documents.

Real Gemini extraction was separately verified locally with fictional documents; see the [AI integration evidence](docs/INTEGRATION-TEST-REPORT.md). Sample playback is not a live AI request or an extraction-accuracy benchmark.

## Features

- **Invoice intake:** PDF, PNG and JPEG information extraction when locally configured; a no-key sample workflow for evaluation.
- **Review and correction:** vendor information, invoice fields and line items alongside a document preview or local visual reference.
- **Financial checks:** line-item arithmetic, subtotal, tax, discounts, totals and missing required information.
- **Duplicate review:** exact and possible matches surfaced for a deliberate decision.
- **Approval and rejection:** explicit decisions, reasons and locked terminal records.
- **Invoice overview:** currency-aware approved totals, pending review, attention indicators, charts, search, filters, sorting and pagination.
- **Activity and export:** invoice history plus summary and line-item CSV export.
- **Private workspaces:** account authentication, session restoration, profile/password settings and owner-scoped records.
- **Responsive review:** desktop document-and-fields layout, mobile panels and keyboard-operated tabs.

## Product screenshots

Current approved design, using fictional data. The invoice list below shows the dashboard's two attention items, including a possible duplicate.

**Invoice overview**

![Dashboard with approved totals, pending review and attention indicators](docs/qa/step10.6d-production/production-dashboard.png)

**Invoices requiring attention**

![Filtered invoice list showing a financial issue and a possible duplicate](docs/qa/step10.6d-production/production-flagged-invoices.png)

**Invoice review**

![Invoice review with source document and an actionable total discrepancy](docs/qa/step10.6c/financial-discrepancy.png)

**Mobile review**

<img src="docs/qa/step10.6d-production/production-mobile-review.png" alt="Mobile invoice review with accessible panels" width="390" />

## How it works

```mermaid
flowchart LR
  Intake["Choose a sample or an enabled local upload"] --> Extract["Prepared sample results or AI field extraction"]
  Extract --> Validate["Financial and duplicate checks"]
  Validate --> Review["Human review and correction"]
  Review --> Decision["Approve or reject"]
  Decision --> History["Activity history and CSV export"]
```

AI supplies suggested information, not financial authority. Missing information remains missing. The application independently checks arithmetic, and a person makes the approval decision. Passing checks does not mean an invoice has been approved or paid.

## Architecture

```mermaid
flowchart LR
  Browser["React and TypeScript browser app"] --> Pages["Cloudflare Pages static assets"]
  Browser --> Proxy["Same-origin Pages Functions: /api/*"]
  Proxy -->|"Fixed upstream and server-only proxy authentication"| API["Render: FastAPI modular monolith"]
  API -->|"TLS and owner-scoped queries"| DB[("Neon PostgreSQL")]
  API -. "Backend-only Gemini adapter; hosted live processing OFF" .-> Gemini["Google Gemini"]
```

There are two application units: the SPA and one backend service. The Pages Function is a small same-origin forwarding boundary. Access tokens remain in application memory; rotating refresh cookies, origin/CSRF checks and backend ownership checks protect private workspaces. Public samples and private invoice queries use distinct scopes. See [architecture](docs/ARCHITECTURE.md) and [security](docs/SECURITY.md).

## Technology

| Area | Repository technologies and purpose |
|---|---|
| Interface | React 19, TypeScript 5, Vite 8, Tailwind CSS 4, shadcn-style/Radix primitives and Lucide icons |
| Data presentation | Recharts 3 for dashboard charts; PDF.js (`pdfjs-dist`) for document previews |
| Backend | Python 3.12, FastAPI and Pydantic v2 for the API and schemas |
| Persistence | SQLAlchemy, psycopg 3 and Alembic; PostgreSQL with database ownership constraints |
| Authentication | Argon2id password hashing, PyJWT access tokens and stateful refresh sessions |
| AI adapter | `google-genai` with schema-constrained output; deterministic sample provider for tests/demo |
| Verification | pytest, Vitest, Testing Library, Playwright, Ruff, ESLint and GitHub Actions |
| Hosting | Cloudflare Pages/Functions, Render Free and Neon Free with provider subdomains and HTTPS |

Frontend installation uses [package-lock.json](frontend/package-lock.json); backend dependency bounds are in [requirements.txt](backend/requirements.txt) and [requirements-dev.txt](backend/requirements-dev.txt). Python dependencies are bounded rather than fully locked. Target runtimes are Python **3.12.13** and Node **22.24.0** ([.nvmrc](.nvmrc)).

## Local setup

Prerequisites: Git, Python 3.12, Node 22.24.0/npm, and a dedicated local PostgreSQL database. PostgreSQL 18 was verified locally; CI uses PostgreSQL 16. The commands below use Windows PowerShell; POSIX uses `.venv/bin` instead of `.venv/Scripts`.

```powershell
git clone https://github.com/yogeshkarpe-dot/InvoiceFlow.git
cd InvoiceFlow
py -3.12 -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements-dev.txt
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Copy templates only when the destination does not already exist. Create a new local PostgreSQL database named `invoiceflow` using your PostgreSQL administration tool. Edit `backend/.env` privately:

```dotenv
APP_ENV=development
DATABASE_URL=postgresql+psycopg://<LOCAL_ROLE>:<URL_ENCODED_PASSWORD>@localhost:5432/invoiceflow
DIRECT_DATABASE_URL=
AUTH_SECRET=<INDEPENDENT_RANDOM_SECRET_AT_LEAST_32_CHARACTERS>
LIVE_EXTRACTION_ENABLED=false
GEMINI_API_KEY=
CORS_ORIGINS=http://localhost:5173
TRUSTED_ORIGINS=http://localhost:5173
TRUSTED_FRONTEND_BASE_URL=http://localhost:5173
```

These are placeholders. Percent-encode reserved characters in credentials and generate a fresh signing secret with Python's `secrets` module in a private terminal. Never copy production credentials into development. The frontend template sets `VITE_API_BASE_URL=/api/v1`; Vite forwards local `/api` calls to `http://localhost:8000`.

Apply migrations and initialize fictional demo data in **that local database only**, then start the API:

```powershell
cd backend
.venv/Scripts/alembic.exe upgrade head
.venv/Scripts/python.exe -m app.demo.seed
.venv/Scripts/uvicorn.exe app.main:app --reload --port 8000
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Public samples work without Gemini. Current migration head is `0003_user_auth_workspaces`. The seed initializes 6 fictional vendors, 8 invoices, 14 line items and 22 demo activity records; it is not an import of private customer data. Do not seed, reset or run the integration suite against production.

For optional **local** live extraction, supply your own backend-only `GEMINI_API_KEY`, set `LIVE_EXTRACTION_ENABLED=true`, retain the verified `GEMINI_MODEL` from the template, and restart the backend. Sign in to use the private upload workflow. Use only fictional/non-confidential files, keep provider billing disabled and review the [explicit opt-in verification procedure](docs/TESTING.md#separate-opt-in-gemini-smoke) before sending any request. This is not needed for normal development or tests.

Environment responsibilities:

| Configuration | Where it belongs |
|---|---|
| `DATABASE_URL`, `DIRECT_DATABASE_URL`, `AUTH_SECRET` | Backend-only; runtime pooled/direct migration roles are documented in the deployment guide |
| `CORS_ORIGINS`, `TRUSTED_ORIGINS`, `TRUSTED_FRONTEND_BASE_URL`, cookie/session settings | Backend; exact allowed origin, no production wildcard |
| `LIVE_EXTRACTION_ENABLED`, `GEMINI_API_KEY`, `GEMINI_MODEL`, extraction/upload limits | Backend; hosted live processing remains false |
| `BACKEND_ORIGIN`, `PROXY_SHARED_SECRET` | Server-only Pages production bindings; shared secret also configured on backend |
| `VITE_API_BASE_URL` | Public frontend API path only; never place secrets in `VITE_*` variables |
| SMTP/logging/document policy | Backend settings; recovery unavailable and originals discarded under hosted policy |

Full defaults: [backend template](backend/.env.example), [production template](backend/.env.production.example), [frontend template](frontend/.env.example). Real `.env` files remain ignored.

## Engineering decisions

- **Separate extraction from verification.** AI output is schema-validated; Python `Decimal` checks financial calculations. Estimated confidence is not measured accuracy and never bypasses review.
- **Keep decisions deliberate.** Blocking discrepancies prevent approval, duplicate warnings retain explicit review controls, and approved/rejected invoices are immutable.
- **Commit changes with their history.** Private edits and decisions write activity in the same transaction. Ownership filters and database constraints reinforce private boundaries.
- **Keep production requests same-origin.** The proxy preserves cookie/CSRF behavior and forwards only permitted routes to a fixed trusted backend.
- **Describe availability honestly.** Backend capabilities drive the interface for enabled, disabled and unavailable processing/recovery states.
- **Fit the portfolio budget.** One backend worker and a two-plus-one connection pool fit the free-tier architecture. Cold starts, limited capacity and no durable original-file storage are explicit trade-offs.

## Testing and acceptance

Approved deployed application: **`ae46dd0cae9e90020e840f5922b3636f01933bfd`**, branch `release/portfolio-v1-ux`. These are recorded results for that application and its release preparation, not fresh test runs for a future documentation commit.

| Verification | Recorded result |
|---|---|
| Local backend | 158 passed; 1 intentional opt-in live-provider skip |
| Local frontend | 153 passed |
| Local browser integration | 8 grouped tests passed |
| GitHub CI | All 3 required jobs passed for the approved head in [run 49148136234](https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/49148136234) |
| Production browser acceptance | 14 public and 16 authenticated verification groups passed |
| Product remediation | All 61 findings reconciled; all 127 content occurrences dispositioned |
| Data integrity | All 8 financial fingerprints unchanged; verification sessions/reset tokens cleaned up |

For an **isolated** PostgreSQL database whose name ends `_e2e`, set `TEST_DATABASE_URL` privately, then run from `backend/`:

```powershell
.venv/Scripts/python.exe scripts/integration.py prepare
.venv/Scripts/ruff.exe check .
.venv/Scripts/python.exe scripts/integration.py test
```

From `frontend/`:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

Browser tests additionally require the deterministic API server, production frontend preview and an existing Playwright/browser installation. Follow the exact environment/terminal instructions in [TESTING.md](docs/TESTING.md#httpbrowser-tests). Ordinary regression runs use fixtures and make no Gemini requests. Detailed evidence: [release candidate](docs/PRODUCT-RELEASE-CANDIDATE-REPORT.md), [UX remediation](docs/PRODUCT-UX-REMEDIATION-REPORT.md), [production acceptance](docs/PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md).

## Deployment and limitations

Production uses Cloudflare Pages/Functions, one Render Free service and Neon PostgreSQL. Releases are reviewed and deployed manually after matching CI. [Deployment guide](docs/DEPLOYMENT.md) | [Operations and rollback](docs/OPERATIONS-RUNBOOK.md).

- Hosted extraction uses fictional sample results; live AI processing stays disabled.
- Original uploads are discarded. Local visual references stay in browser memory and may need reattaching after refresh; durable originals are unavailable.
- Default password-recovery email delivery is unavailable and the interface says so.
- Free-tier capacity is limited; backend wake-up can take tens of seconds. No availability SLA or artificial keep-alive is provided.
- The accepted pytest development-tool advisory remains **mitigated, not resolved**; see the [security review](docs/SECURITY-REVIEW.md).
- Direct Figma comparison was unavailable. Comprehensive WCAG conformance, backup recovery guarantees and enterprise certification have not been established.

This is a verified software portfolio demonstration, not a certified or enterprise-ready financial platform. No customer adoption, measured savings or extraction-accuracy claim is made. Version **v1.0.0 is prepared but not yet tagged or published**.

## Future improvements

1. Resolve the accepted test-tool advisory with a separately verified compatible upgrade.
2. Rehearse backup restoration and implement reliable account-recovery delivery before supporting valuable records.
3. Evaluate durable usage budgets and document retention only if the deployment scope changes.
4. Complete broader assistive-technology/lab performance testing and remaining minor copy polish.

## Author

Developed by **Yogesh Karpe**. [Source repository](https://github.com/yogeshkarpe-dot/InvoiceFlow).

No repository license file is currently present; this release preparation does not grant a license or select licensing terms. Owner licensing approval remains pending.
