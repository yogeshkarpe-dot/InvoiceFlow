# System Architecture — InvoiceFlow AI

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
    User["User Browser\n(Desktop / Mobile)"] -->|"HTTPS Static Assets"| CF["Cloudflare Pages\nReact + Vite SPA"]
    User -->|"HTTPS REST + Bearer Token"| Render["Render Free Web Service\nFastAPI Modular Monolith (1 Worker)"]
    Render -->|"SQLAlchemy 2.0 + psycopg\nSSL + pool_pre_ping"| Neon["Neon Free PostgreSQL\n(1 GB Storage)"]
    Render -->|"google-genai SDK\nPart.from_bytes + JSON Schema"| Gemini["Google Gemini API\n(Free Tier)"]
```

---

## 2. Backend Module Structure (`backend/app/`)

Business logic lives inside cohesive domain service modules rather than controllers or fragmented microservices:

```text
backend/app/
├── main.py                  # FastAPI lifespan, CORS, rate-limit middleware, router mount
├── core/
│   ├── config.py            # Pydantic BaseSettings (env vars, limits, model config)
│   ├── security.py          # HMAC-SHA256 bearer token issue/verify, constant-time passcode check
│   ├── rate_limit.py        # Lightweight in-memory sliding-window limiter (login, demo, upload)
│   └── errors.py            # Standardized JSON error envelope & exception handlers
├── db/
│   ├── base.py              # SQLAlchemy DeclarativeBase + common UUID/timestamp mixins
│   └── session.py           # Engine (pool_pre_ping, pool_recycle=300, prepare_threshold=None)
├── models/
│   ├── vendor.py            # Vendor ORM model
│   ├── invoice.py           # Invoice + InvoiceLineItem + InvoiceDocument ORM models
│   └── audit_event.py       # Append-only AuditEvent ORM model
├── schemas/
│   ├── auth.py              # Login/Session payloads
│   ├── dashboard.py         # KPI & Recharts series schemas
│   ├── extraction.py        # Strict Pydantic schema passed to Gemini response_schema
│   ├── invoice.py           # List, Detail, Update, Approve, Reject, ValidationIssue schemas
│   ├── demo.py              # Demo sample metadata & sandbox validation schemas
│   └── audit.py             # AuditEvent response schemas
├── services/
│   ├── file_validation.py   # 5 MB cap, magic-byte MIME verification, SHA-256 hash
│   ├── gemini_extractor.py  # google-genai client call, timeout/retry mapping, prompt versioning
│   ├── vendor_service.py    # Vendor name normalization & canonical upsert
│   ├── validation.py        # Pure Python Decimal deterministic math & rule engine
│   ├── duplicate.py         # Exact SHA-256, vendor+number, and ±3 day near-duplicate detector
│   ├── invoice_service.py   # Orchestrates upload, edits, approvals, rejections, deletions
│   ├── dashboard_service.py # SQL aggregations for KPIs, monthly spend, status, top vendors
│   ├── csv_export.py        # Streaming CSV generator + CWE-1236 formula neutralization
│   └── audit_service.py     # Append-only AuditEvent writer & query helpers
├── demo/
│   ├── assets/              # Bundled synthetic invoice PDFs and PNGs
│   ├── samples.py           # Registry + deterministic extraction payloads for 3 interactive samples
│   └── seed.py              # Idempotent CLI & startup-optional seeder for is_demo=true rows
└── api/
    ├── deps.py              # Auth mode resolver (demo vs operator), DB session dependency
    └── routes/
        ├── health.py        # /health
        ├── auth.py          # /auth/session, /auth/login, /auth/logout
        ├── dashboard.py     # /dashboard/summary
        ├── demo.py          # /demo/samples, /demo/extract-sample, /demo/validate-sandbox, /demo/assets/{key}
        ├── invoices.py      # /invoices/* (note: /export.csv mounted BEFORE /{invoice_id})
        └── audit.py         # /audit-events
```

---

## 3. Frontend Module Structure (`frontend/src/`)

```text
frontend/src/
├── main.tsx
├── App.tsx                  # Router, Query/State wrapper, Cold-start health monitor
├── lib/
│   ├── api.ts               # Fetch wrapper with Bearer token, cold-start tracking, error parsing
│   ├── format.ts            # Decimal currency formatting, date formatting
│   ├── demoSandbox.ts       # sessionStorage Demo Sandbox overlay & CSV helper
│   └── csv.ts               # Client-side sanitized CSV builder for modified Demo Sandbox state
├── types/
│   └── invoice.ts           # TypeScript interfaces matching docs/API_CONTRACT.md verbatim
├── components/
│   ├── ui/                  # shadcn/ui primitives (Button, Card, Badge, Table, Dialog, etc.)
│   ├── layout/              # AppShell, Header (Mode badge, Wake banner, Operator Sign-In)
│   └── common/              # StatusBadge, ValidationBadge, DuplicateBadge, EmptyState
├── features/
│   ├── dashboard/           # KpiGrid, SpendTrendChart, StatusChart, TopVendorsChart, AttentionList
│   ├── upload/              # UploadDropzone, TrySamplePicker, ExtractionProgress
│   ├── review/              # SplitReviewLayout, DocumentViewer, InvoiceForm, LineItemsEditor,
│   │                        # ValidationPanel, DuplicateBanner, ApproveRejectBar, RawJsonDrawer
│   ├── history/             # InvoiceFilters, InvoiceTable, CsvExportMenu
│   └── audit/               # AuditTimeline, GlobalAuditPage
└── pages/
    ├── DashboardPage.tsx
    ├── InvoicesPage.tsx
    ├── InvoiceReviewPage.tsx
    └── AuditLogPage.tsx
```

---

## 4. End-to-End Ingestion & Review Data Flow

```mermaid
sequenceDiagram
    actor Op as Operator
    participant UI as React SPA
    participant API as FastAPI Backend
    participant Gem as Google Gemini API
    participant Val as Deterministic Validator
    participant Dup as Duplicate Detector
    participant DB as Neon PostgreSQL

    Op->>UI: Drop PDF/PNG/JPEG (<= 5 MB, <= 5 PDF pages) + Sign-in Token
    UI->>API: POST /api/v1/invoices/upload (multipart)
    API->>API: Check Auth, Rate Limit, 5 MB Cap, Magic Bytes, PDF Page Limit, SHA-256
    API->>Gem: generate_content(Part.from_bytes, response_schema=GeminiWireInvoiceSchema)
    alt Gemini Extraction Succeeds
        Gem-->>API: Validated JSON -> ExtractedInvoiceData (Decimal/date)
        API->>DB: Single transaction: Vendor + Invoice + LineItems + AuditEvent (No raw file stored)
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
- **Consequences:** 100% reproducible, unit-testable verification; `validation_status` refreshes automatically after every human edit.

### ADR-05: Dual-Mode Access (Public Demo Sandbox + Single-Operator Passcode)
- **Context:** Public portfolio sites must let visitors explore immediately without signup, yet exposing an unauthenticated live Gemini + Neon write endpoint invites quota abuse and PII leaks.
- **Decision:**
  1. **Public Demo Mode (default):** Serves read-only `is_demo = true` Neon seed rows + deterministic `/api/v1/demo/extract-sample` + stateless `/api/v1/demo/validate-sandbox`, while visitor edits/approvals live in an isolated browser `sessionStorage` sandbox with a **Reset Demo** control.
  2. **Operator Mode:** Authenticates via `POST /api/v1/auth/login` against `OPERATOR_PASSCODE`, returning an `HMAC-SHA256` signed bearer token (`Authorization: Bearer <token>`) stored in `sessionStorage` (avoiding cross-site cookie blocking between `*.pages.dev` and `*.onrender.com`).
- **Consequences:** Zero-friction safe public demo + protected live AI/DB workspace without building full multi-user registration in a 3-day sprint.

### ADR-06: Render 512 MB RAM & Neon Scale-to-Zero Tuning
- **Context:** Render Free has `512 MB` RAM and sleeps after 15 min; Neon Free scales to zero after 5 min and uses PgBouncer pooling.
- **Decision:**
  - Launch Uvicorn with `--workers 1` and stream CSV exports via `StreamingResponse`.
  - Configure SQLAlchemy with `pool_size=5`, `max_overflow=5`, `pool_recycle=300`, `pool_pre_ping=True`, and `connect_args={"prepare_threshold": None}` for `psycopg` v3 compatibility with Neon pooler.
  - Frontend runs a silent `/api/v1/health` wake-up ping on load and displays a friendly cold-start notice if latency exceeds `2.5 s`.
- **Consequences:** Resilient free-tier UX with predictable memory overhead.

---

## 6. Key Cross-Cutting Technical Rules

- **Router Order in FastAPI:** Register `GET /api/v1/invoices/export.csv` **before** `GET /api/v1/invoices/{invoice_id}` so FastAPI does not try to parse `export.csv` as a UUID path parameter.
- **Protected Document Previews:** Because HTML `<iframe>` and `<img>` elements cannot attach custom `Authorization` headers, the frontend fetches `/api/v1/invoices/{id}/document` via `fetch()` with the Bearer token and renders an in-memory `URL.createObjectURL(blob)` (revoked on unmount).
- **No Float Money:** All JSON monetary fields serialize as 2-decimal strings (`"1250.00"`), converted to numbers only at the Recharts chart boundary.
