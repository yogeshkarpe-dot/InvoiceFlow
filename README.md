# InvoiceFlow AI

**AI-powered invoice intake, deterministic accounting verification, duplicate detection, and human-in-the-loop review for small businesses and accounting firms.**

> **Project Status:** Backend implementation and migrations (`0001_initial_schema` → `0003_user_auth_workspaces`) are complete and verified against PostgreSQL 18: User authentication (`users`, `refresh_tokens`, `password_reset_tokens` with Argon2id + PyJWT in-memory access tokens + `HttpOnly` refresh cookies), strict `user_id` workspace isolation, Google Gemini extraction + file validation, deterministic `Decimal` validation, duplicate detection, transactional workflows, dashboard metrics, filtered search, CWE-1236 CSV export, audit log, and isolated Public Demo endpoints. Frontend UI workflows follow [docs/TASKS.md](docs/TASKS.md) and [docs/FRONTEND_SPEC.md](docs/FRONTEND_SPEC.md).

---

## Overview

**Step 10.1 (2026-12-11):** Deployment preparation is complete; nothing has been provisioned or deployed. See the [runbook](docs/DEPLOYMENT.md), [checklist](docs/DEPLOYMENT-CHECKLIST.md), [production environment template](backend/.env.production.example) and [preparation report](docs/DEPLOYMENT-PREPARATION-REPORT.md). Initial public release is a synthetic demo with live Gemini disabled, discarded originals and unavailable recovery email on default Render Free. Step 10.2 requires separate authorization and green CI on the reviewed release commit.

**Step 9 release assessment (2026-12-10):** Security hardening and final local QA are complete with documented release gates. Deterministic regression: 148 backend/PostgreSQL passes plus one intentional live skip, 133 frontend passes and eight grouped Chrome E2E passes; typecheck, ESLint, Ruff and production build pass. The public synthetic demo is ready with limitations for separately authorized Step 10. Durable private-document review and confidential Gemini Free Tier processing remain blocked. Live `gemini-3.5-flash-lite` verification from Step 8.1 is preserved; no new real Gemini calls were made. See [release report](docs/RELEASE-READINESS-REPORT.md), [deployment prerequisites](docs/DEPLOYMENT-PREREQUISITES.md), [integration evidence](docs/INTEGRATION-TEST-REPORT.md) and [testing commands](docs/TESTING.md). No deployment has been performed.

Small businesses and bookkeeping practices waste hours manually typing vendor invoices into spreadsheets while risking arithmetic errors and duplicate payments. **InvoiceFlow AI** automates invoice extraction with **Google Gemini structured JSON output**, then enforces strict **deterministic Python math validation** and **multi-signal duplicate detection** before a human reviewer approves or rejects the bill.

The application is engineered as a **zero-cost ($0), deployable modular monolith** featuring:
- **Safe Public Demo Mode** out of the box using synthetic invoices (zero login barrier, zero AI quota exposure).
- **Authenticated Private Workspaces** for self-serve registered users (`Argon2id` passwords, PyJWT access tokens + `HttpOnly` rotating refresh cookies), live PDF/image uploads, real Google Gemini extraction, and strict per-user persistent PostgreSQL workspaces.

---

## Core Capabilities

1. **Invoice Dashboard:** KPI summary cards, monthly spend trends, status breakdown, top vendors (Recharts), and flagged-invoice queue.
2. **PDF & Image Upload:** Drag-and-drop upload (`PDF`, `PNG`, `JPEG`, up to 5 MB) with magic-byte validation and SHA-256 hashing.
3. **AI Structured Extraction:** `google-genai` SDK extracting strict Pydantic-validated JSON directly from document bytes.
4. **Vendor & Header Extraction:** Canonical vendor resolution plus invoice number, issue/due dates, currency, PO number, payment terms, subtotal, tax, discount, and total.
5. **Line-Item Extraction:** Individual item descriptions, quantities, unit prices, taxes, and line totals.
6. **Deterministic Math Validation:** Pure Python `Decimal` rules verifying line-item math, subtotal sums, total calculation, date order, and required fields.
7. **Duplicate Invoice Detection:** Multi-signal detection across exact SHA-256 file hashes, normalized vendor + invoice number pairs, and near-duplicate `(vendor, amount, ±3 day date)` heuristics.
8. **Split-Screen Human Review UI:** Side-by-side document preview paired with editable header fields, editable line items, validation badges, and duplicate match alerts.
9. **Approval & Rejection Workflows:** Enforced state transitions (`needs_review` → `approved` / `rejected`), blocking approval when math validation fails and requiring explicit justification for duplicate overrides or rejections.
10. **Invoice History & Search:** Paginated, sortable table with full-text search and multi-criteria filtering.
11. **CSV Export:** Accounting-ready `summary` and `line_items` CSV exports respecting active filters with CSV formula-injection neutralization.
12. **Audit Events:** Append-only timeline tracking uploads, AI extractions, field-level edit diffs, validations, approvals, and rejections.
13. **Safe Public Demo Mode:** Synthetic seeded invoices + interactive sample extraction + isolated browser sandbox with one-click reset.

---

## Technology Stack & $0 Cloud Infrastructure

| Layer | Technology | Hosting / Tier |
| :--- | :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide, Recharts | **Cloudflare Pages** (Free) |
| **Backend** | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic | **Render** (Free Web Service, 512 MB RAM) |
| **Database** | PostgreSQL 16 (CI) / 18 (local), `psycopg` v3 | **Neon** (Free Serverless Postgres, 1 GB) |
| **AI Extraction** | Google Gemini API (`google-genai`, structured JSON schema) | **Google AI Studio** (Free Tier) |
| **CI/CD & Repo** | GitHub + GitHub Actions | **GitHub** (Free) |

---

## Safe Public Demo Mode vs. Authenticated User Workspaces

| Capability | Public Demo Mode (Default) | Authenticated Private Workspace (Sign-In) |
| :--- | :--- | :--- |
| Browse Dashboard, History, Audit Trail | Yes (seeded synthetic invoices) | Yes (strictly isolated `user_id` workspace in PostgreSQL) |
| Inspect Split-Screen Review + PDF/PNG | Yes (bundled synthetic assets) | Yes (session blob preview + metadata in PostgreSQL) |
| Try Sample AI Extraction | Yes (safe replay on 4 synthetic samples) | Yes + Arbitrary PDF/Image Upload |
| Edit, Re-Validate, Approve, Reject | Yes (browser-local `sessionStorage` sandbox + Reset) | Yes (transactional PostgreSQL + append-only audit trail) |
| Export CSV | Yes (reflects sandbox or seeded data) | Yes (`summary` / `line_items`, CWE-1236 safe) |
| Live Google Gemini API Calls | Blocked (protects quota & privacy) | Enabled (rate-limited per user) |

---

## Documentation Index

| Document | Purpose |
| :--- | :--- |
| [AGENTS.md](AGENTS.md) | Engineering rules, stack boundaries, and AI-agent operating instructions |
| [docs/BRD.md](docs/BRD.md) | Business objectives, personas, business rules, scope, and assumptions |
| [docs/PRD.md](docs/PRD.md) | Functional requirements, acceptance criteria, UX specs, and NFRs |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Modular monolith design, ADRs, component boundaries, and data flows |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | PostgreSQL ERD, tables, types, constraints, indexes, and storage budget |
| [docs/API_CONTRACT.md](docs/API_CONTRACT.md) | REST endpoints, request/response schemas, status codes, and auth headers |
| [docs/USER_FLOWS.md](docs/USER_FLOWS.md) | End-to-end user journeys, state transitions, and failure flows |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model, upload hardening, AI prompt safety, CSV & auth controls |
| [docs/TEST_PLAN.md](docs/TEST_PLAN.md) | Unit, integration, frontend, and manual QA test strategy |
| [docs/TASKS.md](docs/TASKS.md) | 3-day execution schedule, dependency graph, and task definitions |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Zero-cost cloud provisioning, env vars, CI/CD, and troubleshooting |
| [docs/MANUAL_API_TESTING_GUIDE.md](docs/MANUAL_API_TESTING_GUIDE.md) | Manual Postman collection (`docs/postman/`) setup and execution order |

---

## Local Development Setup

### Prerequisites
- **Python 3.12**
- **Node.js 22.24.0** & `npm` for local/CI parity (see `.nvmrc`); install frontend dependencies with `npm ci`. The locked tooling also supports Node `^22.22.2 || ^24.15.0 || >=26.0.0`.
- **PostgreSQL 16+** (local instance or free Neon serverless database; backend `/api/v1/health` still starts cleanly and reports `database: "unavailable"` if PostgreSQL is not yet configured)

### 1. Environment & PostgreSQL Database Setup

InvoiceFlow AI connects to PostgreSQL using `DATABASE_URL` loaded from **`backend/.env`** (or process environment variables; it never reads `backend/.env.example`). **FastAPI starts cleanly even if PostgreSQL is unreachable**, reporting `"database": "unavailable"` plus a sanitized `"database_issue"` code on `GET /api/v1/health` (and HTTP `503 DATABASE_UNAVAILABLE` on DB routes)—so verify `/api/v1/health` returns `"database": "ok"` before testing registration or uploads.

1. **Create your untracked environment files (`never commit .env` and never put credentials in `.env.example`):**
   ```powershell
   Copy-Item backend\.env.example backend\.env
   Copy-Item frontend\.env.example frontend\.env
   ```

2. **Choose Local PostgreSQL or Neon Serverless PostgreSQL:**
   - **Option A — Local PostgreSQL 16+ / 18:**
     Verify PostgreSQL is accepting connections on `127.0.0.1:5432`, create the `invoiceflow` database if missing, and set `DATABASE_URL` in `backend/.env`:
     ```powershell
     pg_isready -h 127.0.0.1 -p 5432
     psql -h 127.0.0.1 -p 5432 -U postgres -c "CREATE DATABASE invoiceflow;"
     ```
     ```env
     DATABASE_URL=postgresql+psycopg://postgres:YOUR_URL_ENCODED_PASSWORD@localhost:5432/invoiceflow
     ```
   - **Option B — Neon Serverless PostgreSQL:**
     Paste your Neon connection string into `backend/.env` (`DATABASE_URL=postgresql://...` or `postgresql+psycopg://...` — `Settings` automatically normalizes `postgres://` and `postgresql://` to `postgresql+psycopg://`).

3. **Configure secrets & special-character encoding in `backend/.env`:**
   - Replace `AUTH_SECRET` with a random 64-character hex string (for example: `python -c "import secrets; print(secrets.token_hex(32))"`).
   - **Important — Percent-encode special characters in database passwords:** If your PostgreSQL password contains URL-reserved characters, encode them before pasting into `DATABASE_URL`:
     `@` → `%40`, `:` → `%3A`, `/` → `%2F`, `?` → `%3F`, `#` → `%23`, `%` → `%25`, `+` → `%2B`, `&` → `%26`.
   - Leave `DIRECT_DATABASE_URL` empty locally unless using separate Neon pooled (`DATABASE_URL`) and direct (`DIRECT_DATABASE_URL`) URLs for migrations.

### 2. Backend Setup, Migration & Run (`backend/`)
```powershell
cd backend
py -V:Astral/CPython3.12.13 -m venv .venv   # On macOS/Linux: python3.12 -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements-dev.txt
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.demo.seed
.\.venv\Scripts\pytest.exe
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API docs & health diagnostics:
- Health check: `http://localhost:8000/api/v1/health` (verify `"database": "ok"` and `"demo_seeded": true`; any `"database_issue"` such as `"authentication_failed"` or `"database_not_found"` indicates a local PostgreSQL setup mismatch without leaking credentials)
- Swagger UI: `http://localhost:8000/docs`

### 3. Frontend Setup & Run (`frontend/`)
```powershell
cd frontend
npm install
npx tsc --noEmit
npm test
npm run build
npm run dev
```
Frontend dev server: `http://localhost:5173` (verifies live communication with `GET /api/v1/health`).
