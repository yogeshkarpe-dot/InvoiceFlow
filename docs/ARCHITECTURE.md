# System Architecture — InvoiceFlow AI

## Current release context — 2026-12-14

The approved deployed application is ae46dd0cae9e90020e840f5922b3636f01933bfd. The diagram and connection-pool decision below have been reconciled with the implementation. File trees and initial ADR context are historical design references, not a promise of every planned component or a throughput guarantee. Production uses same-origin Pages Functions, pooled Neon TLS and explicit direct-connection migrations. Hosted extraction remains disabled; the capability-aware UI reflects backend availability. See [current acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) and [closure plan](FINAL-RELEASE-CLOSURE-REPORT.md).


**Version:** 1.0  
**Architecture Style:** Modular Monolith (SPA + Single REST Backend + Serverless PostgreSQL)  
**Target Budget:** \$0.00/month

---

## 1. Architectural Overview

InvoiceFlow AI follows a **two-unit modular monolith** pattern designed for clarity, rapid 3-day execution, and \$0 free-tier reliability:

1. **Frontend SPA (`frontend/`):** React + TypeScript + Vite + Tailwind CSS + shadcn/ui + Lucide + Recharts, deployed statically to **Cloudflare Pages**.
2. **Backend Modular Monolith (`backend/`):** Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic, deployed as a single **Render Free Web Service** (`--workers 1`).
3. **Database:** **Neon Free Serverless PostgreSQL** (`1 GB` storage, scales to zero after 5 min).
4. **AI Extraction Engine:** **Google Gemini API** via the `google-genai` Python SDK using multimodal inline bytes (`types.Part.from_bytes`) and strict Pydantic `response_schema` JSON enforcement.

```mermaid
flowchart LR
    Browser["React SPA browser"] --> Static["Cloudflare Pages static assets"]
    Browser --> Proxy["Same-origin Pages Functions API proxy"]
    Proxy -->|"HTTPS and server-only proxy credential"| API["Render Free FastAPI: one worker"]
    API -->|"TLS, SQLAlchemy and psycopg"| DB[("Neon PostgreSQL")]
    API -. "Backend-only extraction when enabled; hosted OFF" .-> Gemini["Google Gemini"]
```

---

## 2. Backend Module Structure (`backend/app/`)

Business logic lives inside cohesive domain service modules rather than controllers or fragmented microservices:

```text
backend/app/
├── main.py                  # FastAPI lifespan, CORS, rate-limit middleware, router mount
├── core/
│   ├── config.py            # Pydantic BaseSettings (env vars, limits, token TTLs, model config, optional SMTP)
│   ├── security.py          # Argon2id password hashing (19 MiB, t=2, p=1), PyJWT access tokens, SHA-256 refresh/reset token helpers
│   ├── rate_limit.py        # Lightweight in-memory sliding-window limiter (auth, reset, demo, upload)
│   └── errors.py            # Standardized JSON error envelope & exception handlers
├── db/
│   ├── base.py              # SQLAlchemy DeclarativeBase + common UUID/timestamp mixins
│   └── session.py           # Engine (pool_pre_ping, pool_recycle=300, prepare_threshold=None)
├── models/
│   ├── user.py              # User, RefreshToken & PasswordResetToken ORM models
│   ├── vendor.py            # Vendor ORM model (workspace-isolated via is_demo + user_id)
│   ├── invoice.py           # Invoice + InvoiceLineItem + InvoiceDocument ORM models
│   └── audit_event.py       # Append-only AuditEvent ORM model (workflow + auth security events)
├── schemas/
│   ├── auth.py              # Register, Login, Refresh, Logout, Session, Profile, Change/Reset Password schemas
│   ├── dashboard.py         # KPI & Recharts series schemas
│   ├── extraction.py        # Strict Pydantic schema passed to Gemini response_schema
│   ├── invoice.py           # List, Detail, Update, Approve, Reject, ValidationIssue schemas
│   ├── demo.py              # Demo sample metadata & sandbox validation schemas
│   └── audit.py             # AuditEvent response schemas
├── services/
│   ├── auth_service.py      # Registration, login, token rotation/reuse detection, profile, password change/reset
│   ├── password_reset_notifier.py # Configurable free SMTP or dev/test outbox password-reset dispatcher
│   ├── file_validation.py   # 5 MB cap, magic-byte MIME verification, PDF page limit, SHA-256 hash
│   ├── gemini_extractor.py  # google-genai client call, timeout/retry mapping, prompt versioning
│   ├── vendor_service.py    # Vendor name normalization & workspace-scoped upsert
│   ├── validation.py        # Pure Python Decimal deterministic math & rule engine
│   ├── duplicate.py         # Exact SHA-256, vendor+number, and ±3 day near-duplicate detector (workspace-scoped)
│   ├── invoice_workflow.py  # Orchestrates workspace-scoped edits, revalidation, approvals, rejections, deletions
│   ├── invoice_approval.py  # Transactional row-locked approval/rejection state gates
│   ├── dashboard_service.py # SQL aggregations scoped to authenticated user_id or is_demo=true
│   ├── csv_export.py        # Streaming CSV generator + CWE-1236 formula neutralization
│   └── audit_service.py     # Append-only AuditEvent writer & workspace-scoped query helpers
├── demo/
│   ├── assets/              # Bundled synthetic invoice PDFs and PNGs
│   ├── samples.py           # Registry + deterministic extraction payloads for 4 interactive samples
│   └── seed.py              # Idempotent CLI & startup-optional seeder for is_demo=true rows
└── api/
    ├── deps.py              # AuthContext resolver (user access token + token_version check vs demo), DB session
    └── routes/
        ├── health.py        # /health
        ├── auth.py          # /auth/register, /login, /refresh, /logout, /session, /profile, /change-password, /forgot-password, /reset-password
        ├── dashboard.py     # /dashboard/summary (authenticated user workspace)
        ├── demo.py          # /demo/samples, /demo/extract-sample, /demo/validate-sandbox, /demo/dashboard/summary, /demo/invoices/*, /demo/audit-events, /demo/assets/{key}
        ├── invoices.py      # /invoices/* (protected; note: /export.csv mounted BEFORE /{invoice_id})
        └── audit.py         # /audit-events (authenticated user workspace)
```

---

## 3. Frontend Module Structure (`frontend/src/`)

```text
frontend/src/
├── main.tsx
├── App.tsx                  # Router, Query/State wrapper, Cold-start health monitor
├── lib/
│   ├── api.ts               # Fetch wrapper with Bearer token, automatic single-flight 401 refresh retry, cold-start tracking
│   ├── auth.ts              # In-memory access token manager, CSRF header helper & silent cookie refresh queue
│   ├── format.ts            # Decimal currency formatting, date formatting
│   ├── demoSandbox.ts       # sessionStorage Demo Sandbox overlay & CSV helper
│   └── csv.ts               # Client-side sanitized CSV builder for modified Demo Sandbox state
├── types/
│   ├── auth.ts              # UserProfile, AuthTokens, SessionStatusResponse types
│   └── invoice.ts           # TypeScript interfaces matching docs/API_CONTRACT.md verbatim
├── components/
│   ├── ui/                  # shadcn/ui primitives (Button, Card, Badge, Table, Dialog, Input, etc.)
│   ├── layout/              # AppShell, TopContextBar (Demo vs Private Workspace user menu), AuthShell
│   └── common/              # StatusBadge, ValidationBadge, DuplicateBadge, EmptyState, PasswordInput
├── features/
│   ├── auth/                # LoginForm, RegisterForm, ForgotPasswordForm, ResetPasswordForm, ProfileSecurityCards
│   ├── dashboard/           # KpiGrid, SpendTrendChart, StatusChart, TopVendorsChart, AttentionList
│   ├── upload/              # UploadDropzone, TrySamplePicker, ExtractionProgress
│   ├── review/              # SplitReviewLayout, DocumentViewer, InvoiceForm, LineItemsEditor,
│   │                        # ValidationPanel, DuplicateBanner, ApproveRejectBar, RawJsonDrawer
│   ├── history/             # InvoiceFilters, InvoiceTable, CsvExportMenu
│   └── audit/               # AuditTimeline, GlobalAuditPage
└── pages/
    ├── LoginPage.tsx
    ├── RegisterPage.tsx
    ├── ForgotPasswordPage.tsx
    ├── ResetPasswordPage.tsx
    ├── ProfileSettingsPage.tsx
    ├── DashboardPage.tsx
    ├── InvoicesPage.tsx
    ├── InvoiceReviewPage.tsx
    └── AuditLogPage.tsx
```

---

## 4. End-to-End Ingestion & Review Data Flow

```mermaid
sequenceDiagram
    actor User as Authenticated User
    participant UI as React SPA
    participant API as FastAPI Backend
    participant Gem as Google Gemini API
    participant Val as Deterministic Validator
    participant Dup as Duplicate Detector
    participant DB as Neon PostgreSQL

    User->>UI: Drop PDF/PNG/JPEG (<= 5 MB, <= 5 PDF pages) with valid session
    UI->>API: POST /api/v1/invoices/upload (Authorization: Bearer access_token)
    API->>API: Verify Access Token + token_version + user_id, Rate Limit, File Checks, SHA-256
    API->>Gem: generate_content(Part.from_bytes, response_schema=GeminiWireInvoiceSchema)
    alt Gemini Extraction Succeeds
        Gem-->>API: Validated JSON -> ExtractedInvoiceData (Decimal/date)
        API->>DB: Single transaction (scoped user_id): Vendor + Invoice + LineItems + AuditEvent
        DB-->>API: Committed
        API-->>UI: 201 Created (ExtractionResponse, persisted_original_file=false)
    else Gemini Fails / Timeout / Rate Limit / Invalid Schema
        Gem-->>API: Error (429 / 504 / 422)
        API-->>UI: Structured JSON Error Envelope (Zero raw bytes or keys logged)
    end
```

*(Note: Per MVP scope, original uploaded file bytes are discarded from memory immediately after extraction; only `file_sha256`, `mime_type`, `file_size_bytes`, and `original_filename` are stored.)*

---

## 5. Architecture Decision Records (ADRs)

### ADR-01: Modular Monolith Without Background Job Queue
- **Context:** Invoice extraction takes ~2–6s per file; Render Free Tier limits each workspace to 750 free instance hours/month (barely 1 continuously active service) and zero budget prohibits managed Redis/RabbitMQ.
- **Decision:** Run FastAPI as a single modular monolith processing single-file uploads synchronously per request using `asyncio.to_thread` around blocking SDK/IO calls if needed.
- **Consequences:** Zero queue infrastructure to deploy or pay for; simple transactional consistency; bounded to single-file `<= 5 MB` uploads rather than bulk ZIP ingestion.

### ADR-02: Ephemeral In-Memory Upload Processing (No Original File Persistence in MVP)
- **Context:** Render free web services wipe local disk on every restart/sleep, Cloudflare R2 requires a payment method on file, and MVP scope prioritizes zero raw-file retention risk and minimal Neon storage consumption.
- **Decision:**
  1. Validate uploaded PDF/PNG/JPEG bytes in memory (`<= 5 MB`, `<= 5` PDF pages via `pypdf`) and pass inline to Gemini via `types.Part.from_bytes(data=..., mime_type=...)`.
  2. Discard original uploaded file bytes immediately after extraction—do **not** write original uploaded files to disk or `invoice_documents` in this MVP (`persisted_original_file = false`), while preserving `file_sha256` for exact duplicate detection.
  3. Serve synthetic demo PDFs from committed `samples/` fixtures via `DemoExtractionProvider` and `/api/v1/demo/assets/{asset_key}`.
- **Consequences:** Zero raw uploaded file storage footprint, zero external object-storage billing, and zero stale document retention risk; if future phases require post-session file previews, `invoice_documents` schema support already exists.

### ADR-03: `ExtractionProvider` Abstraction & `google-genai` Strict Schema Validation
- **Context:** Legacy `google-generativeai` is superseded; free-form text parsing is brittle; Public Demo Mode must never pretend to call live AI.
- **Decision:** Define `ExtractionProvider` with two explicit implementations: `GeminiExtractionProvider` (`google-genai` SDK with `response_mime_type="application/json"`, `response_schema=GeminiWireInvoiceSchema`, `temperature=0.1`, converted into Pydantic `ExtractedInvoiceData` with `Decimal`/`date` types) and `DemoExtractionProvider` (documented synthetic fixtures from `samples/`). Model ID is configurable via `GEMINI_MODEL`.
- **Consequences:** Clean testability with mocked AI clients, clear separation between synthetic demo playback and live AI inference, and strict `null` preservation on omitted fields.

### ADR-04: Pure Python `Decimal` Validation Separate from AI
- **Context:** LLMs hallucinate arithmetic and miss subtle rounding or date inconsistencies.
- **Decision:** Keep all mathematical checks, tolerance bounds (`0.02` per line, `0.05` aggregate), required-field checks, and duplicate matching strictly in deterministic Python (`Decimal`) services.
- **Consequences:** Reproducible, unit-testable verification; `validation_status` refreshes automatically after every human edit.

### ADR-05: Dual-Mode Access (Isolated Public Demo Sandbox + Per-User Private Workspaces)
- **Context:** Public portfolio visitors must still explore the full product in `< 60s` with zero signup, while registered operators require independent user accounts (`users`), profile/password self-service, password reset, and strict workspace isolation (`user_id`), without introducing enterprise multi-tenancy or RBAC complexity.
- **Decision:**
  1. **Public Demo Mode (`/api/v1/demo/*`):** Anonymous visitors read strictly synthetic `is_demo = true, user_id IS NULL` Neon seed rows + deterministic `/api/v1/demo/extract-sample` + stateless `/api/v1/demo/validate-sandbox`. Interactive demo edits stay strictly in each visitor's browser `sessionStorage` with a **Reset Demo** control.
  2. **Authenticated User Workspaces (`/api/v1/auth/*`, `/api/v1/invoices/*`, `/api/v1/dashboard/summary`, `/api/v1/audit-events`):** Users register (`POST /auth/register`) and sign in (`POST /auth/login`) via Argon2id password verification, receiving a short-lived **PyJWT (`HS256`)** Bearer access token held strictly in memory (`15 min`, validated against `iss`, `aud`, `exp`, `nbf`, `sub`, and `users.token_version`) alongside a stateful opaque refresh token (`7 days`, stored SHA-256 hashed in `refresh_tokens` with single-use `FOR UPDATE` rotation and durable family replay detection) delivered strictly inside an `HttpOnly; SameSite=Lax; Secure` cookie (`Path=/api/v1/auth`). Every query scopes strictly to `is_demo = false AND user_id = auth.user_id`.
  3. **Same-Origin Cloudflare Pages Functions Proxy & CSRF:** Production `/api/*` requests route through a Cloudflare Pages Function (`frontend/functions/api/[[path]].ts`, free tier, zero purchased domain required) so `HttpOnly` refresh cookies remain first-party (`*.pages.dev`). Cookie endpoints (`/auth/refresh`, `/auth/logout`) enforce trusted `Origin`/`Referer` verification + Double-Submit `X-CSRF-Token` validation, with explicit `CORS_ORIGINS` (`allow_credentials=True`).
  4. **Local Development Opt-In:** `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=true` (strictly invalid in `APP_ENV=production`) resolves a deterministic synthetic local-dev user row solely on `/invoices/upload` for local CLI/Swagger debugging.
- **Consequences:** Anonymous sample evaluation without Gemini requests, paired with user authentication, refresh rotation and owner-scoped data. Demo reads still consume backend/database resources; recovery email is unavailable in the hosted configuration.

### ADR-06: Render 512 MB RAM & Neon Scale-to-Zero Tuning
- **Context:** Render Free has `512 MB` RAM and sleeps after 15 min; Neon Free scales to zero after 5 min and uses PgBouncer pooling.
- **Decision:**
  - Launch Uvicorn with `--workers 1` and stream CSV exports via `StreamingResponse`.
  - Configure SQLAlchemy with `pool_size=2`, `max_overflow=1`, `pool_timeout=10`, `pool_recycle=300`, `pool_pre_ping=True`, and `connect_args={"prepare_threshold": None}` for `psycopg` v3 compatibility with Neon pooler.
  - Dashboard reads allow a 60-second request window with slow-start guidance; the Pages proxy allows 65 seconds. Cancellation and explicit recovery preserve existing data without uncontrolled write retries. No scheduled keep-alive is installed.
- **Consequences:** Resilient free-tier UX with predictable memory overhead.

---

## 6. Key Cross-Cutting Technical Rules

- **Router Order in FastAPI:** Register `GET /api/v1/invoices/export.csv` **before** `GET /api/v1/invoices/{invoice_id}` so FastAPI does not try to parse `export.csv` as a UUID path parameter.
- **Protected Document Previews:** Because HTML `<iframe>` and `<img>` elements cannot attach custom `Authorization` headers, the frontend fetches `/api/v1/invoices/{id}/document` via `fetch()` with the Bearer token and renders an in-memory `URL.createObjectURL(blob)` (revoked on unmount).
- **No Float Money:** All JSON monetary fields serialize as 2-decimal strings (`"1250.00"`), converted to numbers only at the Recharts chart boundary.
