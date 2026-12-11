# 3-Day Implementation Plan & Task Order — InvoiceFlow AI

**Step 10.1 update (2026-12-11):** Preparation complete; see [report](DEPLOYMENT-PREPARATION-REPORT.md), [runbook](DEPLOYMENT.md) and [checklist](DEPLOYMENT-CHECKLIST.md). T-17 cloud provisioning/deployed acceptance remain pending separate Step 10.2 authorization and green CI on the new release SHA. No provisioning, deployment, commit/push or real Gemini requests.

**Total Budgeted Effort:** 3 Dedicated Development Days (~24 focused engineering hours)  
**Guiding Principle:** Build end-to-end vertical slices early so a working, testable core exists by end of Day 2, leaving Day 3 for polish, tests, deployment, and live QA.

**Step 8 update (2026-12-10):** E2E integration completed independently of deployment: deterministic regression has 109 backend/PostgreSQL passes, 131 frontend passes and six grouped Chrome tests; typecheck/lint/Ruff and production build pass. Fresh migrations, isolation, financial/duplicate review, decisions, audit/CSV, accounts, public demo, recovery and transactional races verified. The pending real Gemini verification now passes in both the backend smoke and React upload using `gemini-3.5-flash-lite`; expected fields, persistence and deterministic validation match. Secret-file placement and obsolete-model configuration were corrected without exposing credentials or enabling billing. See [report](INTEGRATION-TEST-REPORT.md) and [reproduction](TESTING.md). Step 8 evidence is retained; current Step 9 status follows.

**Step 9 update (2026-12-10):** Final local QA/security hardening completed. 148 backend/PostgreSQL passes + one intentional live skip, 133 frontend passes, eight grouped Chrome E2E passes; typecheck/lint/Ruff/build pass. Confirmed defects corrected, secrets/history scanned without exposure, live model/evidence preserved without new Gemini requests. Release: **BLOCKED** for durable/confidential private use; synthetic demo **READY WITH DOCUMENTED LIMITATIONS**. One Moderate dev-tool advisory remains mitigated. T-17/Step 10 requires separate authorization and [deployment prerequisites](DEPLOYMENT-PREREQUISITES.md); no provisioning/push/deployment performed. See [release report](RELEASE-READINESS-REPORT.md).

---

## 1. Dependency Graph (Critical Path)

```mermaid
flowchart TD
    T01["T-01 Monorepo & Tooling Setup"] --> T02["T-02 Config, DB Session & Alembic Schema"]
    T02 --> T03["T-03 Auth Users, Refresh Tokens, Reset Flow & Workspace Isolation"]
    T02 --> T04["T-04 File Validation & Gemini Extractor"]
    T02 --> T05["T-05 Deterministic Validator & Duplicate Detector"]
    T04 --> T06["T-06 Workspace-Scoped Invoice CRUD, Upload & Workflow Service"]
    T05 --> T06
    T03 --> T06
    T06 --> T07["T-07 Dashboard, CSV Export & Audit Endpoints"]
    T06 --> T08["T-08 Synthetic Demo Assets, Read Routes & Seeder"]

    T01 --> T09["T-09 React + Vite + Tailwind + shadcn/ui Shell"]
    T09 --> T10["T-10 API Client, Refresh Rotation & Auth/Profile Views"]
    T07 --> T11["T-11 Dashboard KPIs & Recharts Views"]
    T10 --> T11
    T08 --> T12["T-12 Upload Dropzone & Demo Sample Modal"]
    T10 --> T12
    T06 --> T13["T-13 Split-Screen Review Workbench & Line Items Editor"]
    T12 --> T13
    T13 --> T14["T-14 Approval/Reject Modals & Demo Sandbox Overlay"]
    T07 --> T15["T-15 Invoice History Search, Filters, CSV & Audit Log"]
    T14 --> T16["T-16 Backend Unit/Integration Tests & Frontend Tests"]
    T15 --> T16
    T16 --> T17["T-17 GitHub CI, Neon/Render/Cloudflare Deploy & E2E QA"]
```

---

## 2. Day-by-Day Task Breakdown

### Day 1 — Backend Foundation, Schema, AI Extraction & Deterministic Core (~8 hrs)

| Task ID | Title | Est. | Depends On | Definition of Done |
| :--- | :--- | :--- | :--- | :--- |
| **T-01** | **Monorepo Scaffold & Dev Config** | 0.75h | — | `backend/` (`pyproject.toml`/`requirements.txt`, `ruff`), `frontend/` (Vite React TS, Tailwind, shadcn/ui, Lucide, Recharts), `.gitignore`, `.env.example` files created. |
| **T-02** | **Core Config, SQLAlchemy Models & Initial Alembic Migration** | 1.5h | T-01 | `core/config.py`, `db/session.py` (`pool_pre_ping`, `prepare_threshold=None`), ORM models (`vendors`, `invoices`, `invoice_line_items`, `invoice_documents`, `audit_events`), and `0001_initial_schema` pass `alembic upgrade head` on PostgreSQL. |
| **T-03** | **User Auth, Migration `0003`, Tokens & Workspace Isolation** | 1.5h | T-02 | `users`, `refresh_tokens`, `password_reset_tokens` ORM models & Alembic migration `0003_user_auth_workspaces`; OWASP `Argon2id` hashing; PyJWT `HS256` access tokens (`token_version` checked) + rotating `HttpOnly` SHA-256 refresh cookies + `Origin`/`X-CSRF-Token` CSRF defense + durable family replay detection; `/auth/{register,login,refresh,logout,session,profile,change-password,forgot-password,reset-password}`; `user_id` isolation & cross-workspace DB FKs; rate limiting. |
| **T-04** | **Upload Hardening & Google Gemini Structured Extractor** | 1.75h | T-02 | Magic-byte MIME + `5 MB` cap + SHA-256 (`file_validation.py`); `GeminiInvoiceExtraction` Pydantic schema (null for missing fields, never invented); `google-genai` `Part.from_bytes` service validating output against schema (`gemini_extractor.py`). |
| **T-05** | **Deterministic Validation Engine & Duplicate Detector** | 1.5h | T-02 | Pure Python `Decimal` rules (`BR-01`..`BR-05`) returning structured issues + `validation_status`; duplicate service (`BR-07`) checking SHA-256, normalized vendor+invoice#, and `±3` day near-duplicates strictly scoped by `(is_demo, user_id)`. |
| **T-06** | **Invoice Ingestion, Edit, Workflow & Audit Services + Routes** | 1.5h | T-03, T-04, T-05 | Protected `POST /upload`, `GET /invoices/{id}`, `GET /document`, `PATCH`, `POST /validate`, `POST /retry-extraction`, `POST /approve`, `POST /reject`, `DELETE` strictly enforcing `is_demo = false AND user_id = current_user.id` with atomic `audit_events` and status gates (`409` / `404`). |

**Day 1 Checkpoint:** Can upload a real PDF via Swagger UI (`/docs`), extract via Gemini, inspect deterministic validation & duplicate results, edit, and approve/reject in PostgreSQL.

---

### Day 2 — Remaining Backend Endpoints, Demo Assets & Frontend Core UI (~8 hrs)

| Task ID | Title | Est. | Depends On | Definition of Done |
| :--- | :--- | :--- | :--- | :--- |
| **T-07** | **History Search, Dashboard Summary, CSV Export & Audit Routes** | 1.5h | T-06 | Protected user-scoped `GET /invoices` search/filter/sort/pagination, `GET /invoices/export.csv` (registered before `/{invoice_id}`, `summary` + `line_items`, CWE-1236 safe), `GET /dashboard/summary`, `GET /audit-events`. |
| **T-08** | **Synthetic Invoice Assets, Demo Read/Sample Routes & Seeder** | 1.5h | T-06 | Generate synthetic invoice PDF/PNG fixtures in `backend/app/demo/assets/` (matching `demo_asset_key`), `demo.py` endpoints (`/samples`, `/extract-sample`, `/validate-sandbox`, `/dashboard/summary`, `/invoices*`, `/audit-events`, `/assets/{key}`) strictly returning `is_demo = true` rows, idempotent `app.demo.seed`. |
| **T-09** | **Frontend Design System, App Shell & Routing** | 1.0h | T-01 | Clean Precision Ledger accounting UI shell (sidebar/topbar, workspace badge & user menu, responsive nav, status/validation/duplicate badges, reusable loading/empty/success/error state components, `types/invoice.ts`, `types/auth.ts`). |
| **T-10** | **API Client, In-Memory Token Refresh, Wake Banner & Auth Views** | 1.25h | T-03, T-09 | Same-origin `/api/v1` proxy helper + fetch client holding `access_token` strictly in memory, double-submit `X-CSRF-Token` + single-flight `401 -> /auth/refresh` cookie rotation, `>2.5s` cold-start wake banner, Login (`/login`), Register (`/register`), Forgot/Reset Password (`/forgot-password`, `/reset-password`), Profile & Change Password (`/settings/profile`). |
| **T-11** | **Invoice Dashboard Page (KPIs & Recharts)** | 1.5h | T-07, T-10 | 4 KPI cards, currency selector, Monthly Spend chart, Status Breakdown chart, Top Vendors chart, and Attention Queue linking to review page. |
| **T-12** | **Upload Dropzone & Try Sample Extraction Modal** | 1.5h | T-08, T-10 | Drag-and-drop PDF/image uploader (Operator Mode), gated guidance + 3-card **Try Synthetic Sample** flow (Public Demo Mode), progress indicator, redirect to review page. |

**Day 2 Checkpoint:** Full working vertical UI from Dashboard → Sample/Live Upload → Review page loading synthetic or live documents.

---

### Day 3 — Review Workbench, Demo Sandbox, History/CSV, Tests & Cloud Deploy (~8 hrs)

| Task ID | Title | Est. | Depends On | Definition of Done |
| :--- | :--- | :--- | :--- | :--- |
| **T-13** | **Split-Screen Human-Review Workbench & Line-Items Editor** | 2.0h | T-06, T-12 | Left pane Blob/Asset PDF & image viewer with zoom; right pane editable header fields, interactive Line Items table (add/delete/auto-calculate), Validation Issues panel, Duplicate Alert banner, Raw JSON drawer. |
| **T-14** | **Approve/Reject Workflows & Public Demo Sandbox Persistence** | 1.25h | T-13 | Approve confirmation (with Duplicate Override modal if flagged), Reject modal requiring reason, locked read-only view for terminal states, `sessionStorage` Demo Sandbox mutations + **Reset Demo** button. |
| **T-15** | **Invoice History Table, Search/Filters, CSV Export & Audit Log View** | 1.5h | T-07, T-14 | Search input, filter controls, pagination, `summary`/`line_items` CSV export (both backend Operator Mode and sanitized Demo Sandbox), per-invoice Audit Timeline + global `/audit` page. |
| **T-16** | **Automated Test Suite & CI Workflow** | 1.75h | T-15 | Backend `pytest` unit + integration suite (`test_validation`, `test_duplicate`, `test_security_and_csv`, `test_invoices_api`), Frontend `Vitest` + `tsc --noEmit` + `npm run build`, `.github/workflows/ci.yml`. |
| **T-17** | **Cloud Provisioning, Deployment & Live E2E QA** | 1.5h | T-16 | Only after explicit permission: free-tier Neon + Render + Cloudflare Pages live with zero paid add-ons; env vars configured; full [TEST_PLAN.md](TEST_PLAN.md) Section 5 QA checklist passed. |

---

## 3. Contingency Scope-Cut Order (If Schedule Slips on Day 2/3)

1. **First Cut (Low risk):** Defer global `/audit` page (keep per-invoice Audit Trail timeline on the Review Workbench, which fulfills Core #12 cleanly).
2. **Second Cut:** Ship `summary` CSV export mode first and treat `line_items` CSV mode as fast follow-up.
3. **Never Cut:** Deterministic validation (`T-05`), duplicate detection (`T-05`), split-screen edit/approve/reject (`T-13`/`T-14`), safe public demo isolation (`T-08`/`T-14`), automated core tests (`T-16`).

Step 10.1A (2026-12-11): release review/local verification recorded in [RELEASE-GATE-REPORT.md](RELEASE-GATE-REPORT.md). Owner limitation acceptance, commit/push authorization and candidate remote CI remain pending. Step10.2 remains NO-GO; no staging, commit, push or deployment.

Final authorization update (2026-12-11, uncommitted reporting only): owner accepted portfolio limitations; approved 35-file release committed as 927bdce62e042ad35e3340ad65de2d4f66445886. Push blocked by missing GitHub credentials; no new remote CI run. All three jobs remain unverified for this SHA. Step10.2 NO-GO pending authenticated push and green same-SHA CI. See RELEASE-GATE-REPORT.md. No cloud provisioning/deployment.

Verified release update (2026-12-11; uncommitted reporting only): 927bdce62e042ad35e3340ad65de2d4f66445886 pushed to origin/main. All three required jobs completed successfully in https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/48726932582. Owner accepted portfolio limitations; GO for separately authorized Step10.2 synthetic portfolio scope. No CI corrections needed; no cloud provisioning/deployment. Earlier authentication/NO-GO status is superseded. These final reports are not part of the CI-verified SHA; no recursive evidence commit.

Step10.2 (2026-12-11): authorized Neon-only provisioning is BLOCKED, not complete. Browser/native dashboard access unavailable; no project created or existing project identity verified, no credentials saved, no cloud migrations/seed/connectivity performed. Manual setup and pending gates: [NEON-DEPLOYMENT-REPORT.md](NEON-DEPLOYMENT-REPORT.md). Release927bdce preserved; Step10.3 NO-GO. No deployment/commit/push.

Step10.2 resumed (2026-12-11): Neon invoiceflow/PostgreSQL18.7 direct and pooled client TLS verified; migrations at0003_user_auth_workspaces, second upgrade no-op; synthetic counts6 vendors/8 invoices/14 lines/22 audits, idempotence and rollback pass; no users/private records/originals. Development env byte-identical, production credentials ignored/untracked. GO for separately authorized Step10.3 subject to dashboard Free/region/branch metadata confirmation. No deployment/commit/push. See [NEON-DEPLOYMENT-REPORT.md](NEON-DEPLOYMENT-REPORT.md); earlier blocked status superseded.
