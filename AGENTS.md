# AGENTS.md — InvoiceFlow AI Engineering & Agent Operating Guide

## 1. Project Identity & Current Phase

**InvoiceFlow AI** is an independently developed portfolio application demonstrating AI-powered invoice intake, structured extraction, deterministic accounting verification, duplicate detection, human-in-the-loop review, approval/rejection workflows, audit logging, and CSV export for small businesses and accounting firms.

> **Current Phase:** Backend Authentication, User Workspaces, Deterministic Validation (`validation.py`), Multi-Signal Duplicate Detection (`duplicate.py`), and Transactional Review/Dashboard/CSV/Audit APIs Implemented.
> Migrations (`0001_initial_schema` → `0003_user_auth_workspaces`), Argon2id + PyJWT in-memory access tokens + HttpOnly refresh cookie rotation, strict `user_id` workspace isolation, and Phase 7 backend list/dashboard/CSV/audit/demo endpoints are verified against PostgreSQL 18. Frontend UI implementation (`frontend/`) follows [docs/TASKS.md](docs/TASKS.md) and [docs/FRONTEND_SPEC.md](docs/FRONTEND_SPEC.md).

## 2. Core Constraints (Non-Negotiable)

1. **Three-Day Build Scope:** Every design and implementation choice must fit within 3 dedicated development days (~24 engineering hours). Reject scope creep and premature abstractions.
2. **Zero Expenditure ($0):** Run exclusively on **Cloudflare Pages** (free), **Render** (free web service: 512 MB RAM, ephemeral disk, 15-min sleep), **Neon** (free PostgreSQL: 1 GB storage, 5-min scale-to-zero), **GitHub**, and **Google Gemini API** (free tier). Never introduce paid queues, paid object storage, Redis, or paid auth providers.
3. **Simple Modular Monolith:** Two deployable units only (`frontend/` SPA and `backend/` FastAPI service) in a single repository. No microservices, no background broker (Celery/RQ/Kafka), no GraphQL, no ORM over-abstraction.

## 3. Mandated Technology Stack

### Frontend (`frontend/`)
- React + TypeScript + Vite
- Tailwind CSS + shadcn/ui + Lucide icons
- Recharts (dashboard visualizations)

### Backend (`backend/`)
- Python 3.12 + FastAPI + Pydantic v2
- SQLAlchemy 2.0 + Alembic + PostgreSQL (`psycopg` v3 driver)
- Google GenAI Python SDK (`google-genai`, **not** the deprecated `google-generativeai` package)

## 4. Planned Repository Layout

```text
InvoiceFlow/
├── AGENTS.md
├── README.md
├── docs/
│   ├── BRD.md
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── API_CONTRACT.md
│   ├── USER_FLOWS.md
│   ├── TEST_PLAN.md
│   ├── TASKS.md
│   ├── DEPLOYMENT.md
│   └── SECURITY.md
├── .github/workflows/       # CI lint, test, typecheck, and build
├── samples/                 # Synthetic sample invoices (non-PII fixtures)
├── backend/                 # FastAPI modular monolith
│   ├── alembic/             # Migrations 0001_initial_schema -> 0003_user_auth_workspaces
│   ├── app/
│   │   ├── api/             # deps + audit, auth, dashboard, demo, health, invoices routes
│   │   ├── core/            # config, errors, logging, rate_limit, security (Argon2id + PyJWT)
│   │   ├── db/
│   │   ├── demo/            # Synthetic seed & documented demo fixtures
│   │   ├── models/          # User, RefreshToken, PasswordResetToken, Vendor, Invoice, InvoiceLineItem, InvoiceDocument, AuditEvent
│   │   ├── schemas/         # auth, dashboard, extraction, health, invoice Pydantic schemas
│   │   ├── services/        # auth_service, password_reset_notifier, workspace, file_validation, extraction_provider, gemini_extractor, demo_extractor, validation, duplicate, invoice_workflow, invoice_approval, dashboard_service, csv_export, audit_service
│   │   └── main.py
│   └── tests/
└── frontend/                # React + Vite + Tailwind + shadcn/ui SPA
    └── src/
```

## 5. Mandatory Engineering & Agent Rules

All contributors and AI agents working in this repository **must** follow these non-negotiable rules throughout the entire project:

### 5.1 Scope, Architecture & Process Discipline
- **Read relevant project documentation before coding:** Inspect [docs/PRD.md](docs/PRD.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md), [docs/API_CONTRACT.md](docs/API_CONTRACT.md), and [docs/SECURITY.md](docs/SECURITY.md) before modifying or adding code.
- **Follow the existing architecture:** Keep the two-unit modular monolith (`frontend/` SPA + `backend/` FastAPI service) with clean domain services.
- **Implement only the requested task & do not change unrelated functionality:** Keep changes narrowly scoped; never refactor, restyle, or alter unrelated modules opportunistically.
- **Do not introduce unnecessary dependencies:** Stick to the mandated stack in Section 3 unless a new package is explicitly justified and approved.
- **Documentation-first contract discipline:** `docs/DATABASE_DESIGN.md` is the source of truth for schema and enums; `docs/API_CONTRACT.md` is the source of truth for routes, payloads, status codes, and error envelopes. **Update documentation when behavior changes.**
- **Run relevant tests after every implementation & never hide errors:** Execute the relevant unit/integration/build/type checks (`pytest`, `ruff check .`, `npx tsc --noEmit`, `npm test`, `npm run build`) after every implementation step. Never hide errors, swallow exceptions silently, relax assertions, or bypass failing tests.
- **Report files changed and tests executed:** Every implementation summary must explicitly list modified/created files and the exact tests/checks run with their observed outcomes.
- **Zero paid services without permission:** **Do not deploy or activate paid services without explicit permission.** Keep all deployments within the free tiers of Cloudflare Pages, Render, Neon, GitHub, and Google Gemini API.

### 5.2 Financial, AI & Domain Integrity
- **Use `Decimal` for financial calculations:** Never use `float` for currency, taxes, discounts, unit prices, or quantities. Map monetary fields to `NUMERIC(14, 2)` (unit prices to `NUMERIC(14, 4)`, quantities to `NUMERIC(12, 4)`), and serialize JSON monetary values as decimal strings (e.g., `"1250.00"`).
- **Never trust AI-generated calculations:** Gemini extracts fields; deterministic Python (`services/validation.py`) performs all line-item, subtotal, tax, discount, total, tolerance, and required-field checks. Never delegate math verification or approval decisions to an LLM.
- **Validate all AI responses against a schema:** Enforce Google Gemini `response_mime_type="application/json"` with a strict Pydantic v2 `response_schema`, and validate/sanitize parsed outputs before persistence.
- **Never invent missing invoice information:** Prompt and schema design must return `null` whenever a field (e.g., `invoice_number`, `due_date`, `po_number`, `currency`, `tax_amount`, `discount_amount`) is absent or illegible on the source document—never fabricate, extrapolate, or silently default missing invoice data. Missing required fields must be surfaced to the human reviewer.
- **Immutable terminal decisions & append-only audit events:** Once an invoice is `approved` or `rejected`, reject `PATCH` mutations with `409 Conflict`. Every state change, extraction, edit diff, validation result, approval, and rejection must write an `audit_events` row in the same database transaction.

### 5.3 Security, Privacy & Data Handling
- **Never hardcode secrets & never commit environment files containing secrets:** Keep `GEMINI_API_KEY`, `DATABASE_URL`, `DIRECT_DATABASE_URL`, `AUTH_SECRET`, and `SMTP_PASSWORD` strictly in runtime environment variables or untracked `.env` files. Commit only sanitized `.env.example` templates.
- **Use parameterized database operations:** Use SQLAlchemy 2.0 ORM queries and bound parameters exclusively (`text(...).bindparams(...)` if raw SQL is ever needed). Never interpolate user input or search strings directly into SQL.
- **Treat uploaded document content as untrusted data:** Validate file size (`<= 5 MB`), magic bytes + container structure (`application/pdf`, `image/png`, `image/jpeg`), and PDF page limit (`<= 5` pages via `pypdf`); never execute shell/PDF rendering binaries on uploads; never persist original uploaded files in MVP; serve demo assets with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`; strip null bytes and enforce schema/length bounds on AI-extracted text; never log document contents or API credentials; neutralize CSV formula injection (`CWE-1236`) on text cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r`.
- **Never expose one visitor's data to another visitor or user:** Strictly partition `is_demo = true` (`user_id IS NULL`) synthetic data from live workspace rows (`is_demo = false AND user_id = current_user.id`) on every query and PostgreSQL constraint. Interactive Public Demo edits and sample extractions must remain isolated in each visitor's browser `sessionStorage` and never mutate shared database rows.
- **Never allow anonymous unrestricted AI API usage:** Unauthenticated requests run strictly in Public Demo Mode (`DemoExtractionProvider` serving documented synthetic fixtures via `/api/v1/demo/extract-sample`). Live Gemini API extraction (`/api/v1/invoices/upload`) requires valid authenticated user Bearer JWT authentication (or explicit local development opt-in `APP_ENV=development` + `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=true`) and IP/user rate limiting.
- **Token storage, same-origin proxy & document previews:** NEVER store access tokens or refresh tokens in `localStorage` or `sessionStorage`. Hold short-lived PyJWT `HS256` access tokens (`15 min`) strictly in frontend application memory, keep rotating stateful refresh tokens inside `HttpOnly`, `Secure` (production), `SameSite=Lax` cookies (`Path=/api/v1/auth`) enforced with `Origin`/`Referer` + Double-Submit `X-CSRF-Token` checks, and route production `/api/*` requests through a same-origin Cloudflare Pages Functions proxy (`frontend/functions/api/[[path]].ts`). Fetch protected document previews via `fetch()` with the `Authorization: Bearer` header and render via Blob URLs (never token query parameters).

### 5.4 Reliability, Error Handling & UI States
- **Add appropriate error handling:** Return consistent JSON error envelopes (`{ "error": { "code", "message", "details" } }`) with accurate HTTP status codes, clean handling of Gemini/DB failures (`status = 'failed'` with safe sanitized messages), and zero leaked stack traces or secrets.
- **Implement loading, empty, success and error states:** Every frontend route and async interaction (Dashboard, Upload/Sample Modal, Split-Screen Review, Invoice History, Audit Log) must explicitly handle loading indicators (including the Render cold-start wake notice), empty states, success confirmations, and actionable error recovery states.
- **Free-tier resource guardrails:** Run Uvicorn with `--workers 1` (`512 MB` Render RAM limit), keep original uploaded bytes strictly in memory (`types.Part.from_bytes`) without persisting raw files to disk or `invoice_documents` in MVP, and keep all Gemini usage within the free tier without enabling paid billing.

## 6. Local Commands Reference

### Backend (`backend/`, inside `.venv`)
- **Create venv (Python 3.12):** `py -V:Astral/CPython3.12.13 -m venv .venv` (Windows) or `python3.12 -m venv .venv`
- **Install dev dependencies:** `.venv/Scripts/pip install -r requirements-dev.txt` (or `.venv/bin/pip install -r requirements-dev.txt`)
- **Backend lint:** `.venv/Scripts/ruff check .`
- **Backend tests:** `.venv/Scripts/pytest`
- **Backend dev server:** `.venv/Scripts/uvicorn app.main:app --reload --port 8000`
- **DB migrations:** `.venv/Scripts/alembic upgrade head`
- **Seed synthetic demo data:** `.venv/Scripts/python -m app.demo.seed`

### Frontend (`frontend/`)
- **Install dependencies:** `npm install`
- **Frontend typecheck:** `npx tsc --noEmit`
- **Frontend tests:** `npm test`
- **Frontend production build:** `npm run build`
- **Frontend dev server:** `npm run dev`
