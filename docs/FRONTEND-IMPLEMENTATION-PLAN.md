# Frontend Implementation Plan — InvoiceFlow AI

**Phase:** 7 — Frontend Implementation (Step 7.11 Completed: UI Polish, Responsive Design, Accessibility & Performance)

**Status:** Steps 7.1–7.11 complete: foundation, shell, authentication, dashboard, invoices, upload/extraction, review, validation/decisions, audit/CSV, account/public demo, and UI polish. Detailed milestone evidence appears below.

**Step 7.11 verification:** Recovered the existing working tree and completed production-preview audits, tablet document access, dialog/drawer focus restoration, contrast/accessible-name repairs, and chunk loading/recovery feedback. Frontend: 131 tests in 20 files, typecheck, lint, and build pass. Backend: 87 PostgreSQL 18 tests passed at that milestone. See [completion report](STEP-7.11-COMPLETION-REPORT.md), [browser evidence](qa/step711/browser-results.json), and [project handover](PROJECT-HANDOVER.md).

**Step 8 integration verification (2026-12-10):** Complete, including real Gemini verification. Deterministic regression: 109 backend/PostgreSQL passes, 131 frontend passes, six grouped Chrome tests; typecheck, ESLint, Ruff and production build pass. Live backend smoke and actual React upload both pass with `gemini-3.5-flash-lite`: 14 header fields and both line items exactly match the synthetic fixture, PostgreSQL persists the results, and deterministic validation passes. Corrected local secret-file placement and obsolete model configuration; preserved deterministic providers. See [integration report](INTEGRATION-TEST-REPORT.md), [live evidence](qa/step8/live-gemini-summary.json) and [testing commands](TESTING.md). Step 8 evidence is retained; current Step 9 status follows.

**Step 9 final QA/security (2026-12-10):** Completed local hardening and review: 148 backend/PostgreSQL passes + one intentional live skip, 133 frontend passes, eight grouped Chrome tests; typecheck/ESLint/Ruff/build pass. Added authenticated Pages proxy, static CSP/headers, accurate Free Tier upload disclosure and proxy/browser regression coverage. Initial login JS 165102 gzip bytes; lazy PDF works under the proposed CSP, mobile keyboard focus restores correctly. Synthetic public demo is ready with limitations; durable/confidential private use is blocked. Step 10 remains separately authorized. See [release report](RELEASE-READINESS-REPORT.md) and [prerequisites](DEPLOYMENT-PREREQUISITES.md).

**Source of Truth References:**
- [AGENTS.md](../AGENTS.md)
- [FIGMA-HANDOFF.md](FIGMA-HANDOFF.md)
- [FRONTEND-COMPONENT-MAP.md](FRONTEND-COMPONENT-MAP.md)
- [FRONTEND-API-MAPPING.md](FRONTEND-API-MAPPING.md)
- [SCREEN-INVENTORY.md](SCREEN-INVENTORY.md)
- [FRONTEND_SPEC.md](FRONTEND_SPEC.md)
- [DESIGN-TOKENS.md](DESIGN-TOKENS.md)
- [BRAND-GUIDELINES.md](BRAND-GUIDELINES.md)
- [API_CONTRACT.md](API_CONTRACT.md)
- [SECURITY.md](SECURITY.md)

---

## 1. Purpose & Guardrails

This document defines the step-by-step frontend engineering architecture, state model, security controls, testing strategy, and verifiable implementation milestones (`M2.1` through `M5`) for `frontend/`.

Non-negotiable architectural guardrails inherited from [AGENTS.md](../AGENTS.md) and [SECURITY.md](SECURITY.md):
1. **Two-Deployable Modular Monolith:** Only `frontend/` (Cloudflare Pages SPA + Pages Functions proxy) and `backend/` (FastAPI on Render) exist. No BFF server, no Redis, no paid auth provider, no paid state/storage service.
2. **Mandated Stack Only:** React 19 + TypeScript + Vite 7 + Tailwind CSS v4 + shadcn/ui-style primitives (`class-variance-authority`, `clsx`, `tailwind-merge`) + Lucide icons + Recharts + `react-router-dom`. Avoid adding Redux, MobX, Apollo, or heavy state frameworks unless justified.
3. **Zero Token Persistence in Browser Storage:** PyJWT `HS256` access tokens (`15 min`) remain strictly in React memory (`AuthContext` module/state ref). Refresh tokens (`invoiceflow_refresh_token`) stay inside `HttpOnly; SameSite=Lax; Secure` cookies (`Path=/api/v1/auth`) and are never read by JavaScript. Public Demo Sandbox workspace mutations may use `sessionStorage` (`DemoSandboxStore`), never `localStorage`/`sessionStorage` for credentials.
4. **No JavaScript `float` Financial Math:** Preserve decimal strings (`"1250.00"`, `"19.0000"`) across API boundaries, inputs, and table formatting. Use exact string/integer fixed-point helpers (scaled integer minor units or BigInt cents/ten-thousandths) solely for client-side display previews; treat backend `services/validation.py` as authoritative.
5. **Same-Origin Production Proxy:** All `/api/*` requests in production route through Cloudflare Pages Functions (`frontend/functions/api/[[path]].ts`) to the Render backend so `SameSite=Lax` cookies work cleanly on `*.pages.dev` without custom domains.

---

## 2. Current Scaffold & Dependencies

### 2.1 Existing Workspace Files (`frontend/`)
Already present in `frontend/`:
- `package.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/vite-env.d.ts`
- `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`, `src/test/setup.ts`
- `src/lib/utils.ts`, `src/lib/api.ts`, `src/lib/api.test.ts` (`apiRequest`, `ApiClientError`, `checkHealth`, `DEFAULT_TIMEOUT_MS = 15000`, `COLD_START_THRESHOLD_MS = 2500`)
- `src/types/api.ts`
- `src/components/ui/badge.tsx`, `src/components/ui/button.tsx`, `src/components/ui/card.tsx`
- `src/assets/brand/`: `logo-primary.svg`, `logo-light.svg`, `logo-dark.svg`, `logo-stacked.svg`, `logo-symbol.svg`, `logo-monochrome.svg`
- `public/`: `favicon.svg`, `favicon.ico`, `app-icon-192.png`, `app-icon-512.png`, `og-image.png`

### 2.2 Packages to Install at Milestone M2.1
Install only mandated runtime packages missing from `frontend/package.json`:
```bash
npm install react-router-dom recharts
```
Optional zero-network font self-hosting or `@fontsource/geist` / CSS system fallback (verify against `DESIGN-TOKENS.md` typography declarations in `src/index.css`).

---

## 3. Target `frontend/` Directory Structure

```text
frontend/
├── functions/
│   └── api/
│       └── [[path]].ts                 # Cloudflare Pages same-origin proxy to BACKEND_ORIGIN
├── public/                             # Favicon, PWA icons, og-image (already committed)
├── src/
│   ├── assets/brand/                   # Concept 02 Stream Fold SVGs (already committed)
│   ├── components/
│   │   ├── brand/                      # BrandLogo, BrandMark wrappers + mode pill
│   │   ├── layout/                     # AppShell, SidebarNav, TopContextBar, MobileBottomSheet, ColdStartBanner
│   │   ├── feedback/                   # ToastProvider, EmptyErrorState, SkeletonBlocks, SessionExpiredModal
│   │   ├── invoices/                   # StatusBadge, ValidationBadge, DuplicateBadge, ValidationAlert, DuplicateAlertCard, DocumentViewer, LineItemTable, ReviewHeader, ApprovalDialog, RejectionDialog, CsvExportPopover
│   │   ├── upload/                     # UploadSampleModal, FileDropzone, SampleFixtureGrid, ExtractionFailurePanel
│   │   └── ui/                         # shadcn-style primitives (button, badge, card, input, select, dialog, label, table, tabs, textarea)
│   ├── contexts/
│   │   ├── AuthContext.tsx             # In-memory access token, single-flight refresh, user profile
│   │   └── DemoSandboxContext.tsx      # Ephemeral sessionStorage demo state + reset handler
│   ├── hooks/
│   │   ├── useWorkspaceMode.ts         # Unified Demo vs Authenticated data adapter
│   │   ├── useColdStartNotice.ts       # Watches >2500ms API latency threshold
│   │   └── useObjectUrl.ts             # Creates & revokes Blob/Object URLs cleanly
│   ├── lib/
│   │   ├── api.ts                      # Low-level fetch wrapper + CSRF + 401 refresh interceptor
│   │   ├── decimal.ts                  # Exact scaled-integer decimal math & currency formatting (zero float)
│   │   ├── csv.ts                      # Client-side CWE-1236 safe CSV export for Public Demo Sandbox
│   │   ├── validation.ts               # Client-side field formatting/guard helpers (mirroring backend tolerances)
│   │   └── utils.ts                    # cn() helper
│   ├── pages/
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx           # A-01 (/login)
│   │   │   ├── RegisterPage.tsx        # A-02 (/register)
│   │   │   ├── ForgotPasswordPage.tsx  # A-03 (/forgot-password)
│   │   │   ├── ResetPasswordPage.tsx   # A-04 (/reset-password)
│   │   │   └── ProfileSettingsPage.tsx # A-05 (/settings/profile)
│   │   ├── DashboardPage.tsx           # S-01 (/)
│   │   ├── InvoicesPage.tsx            # S-02 (/invoices)
│   │   ├── InvoiceReviewPage.tsx       # S-04 (/invoices/:id)
│   │   └── AuditLogPage.tsx            # S-05 (/audit)
│   ├── services/
│   │   ├── authApi.ts                  # /api/v1/auth/* calls
│   │   ├── dashboardApi.ts             # /api/v1/dashboard/summary & /demo/dashboard/summary
│   │   ├── invoicesApi.ts              # /api/v1/invoices/* & /demo/invoices*
│   │   ├── auditApi.ts                 # /api/v1/audit-events & /demo/audit-events
│   │   └── demoApi.ts                  # /api/v1/demo/samples & /demo/extract-sample
│   ├── types/
│   │   └── api.ts                      # Strict TypeScript DTOs matching FastAPI schemas + error envelope
│   ├── App.tsx                         # Router, context providers, route guards, modal outlets
│   ├── index.css                       # Tailwind v4 theme tokens from DESIGN-TOKENS.md
│   └── main.tsx
└── wrangler.toml / env templates       # Cloudflare Pages local dev proxy reference if needed
```

---

## 4. Routing, Mode Switching & Access Control

### 4.1 Route Table
| Route | Screen ID | Access Mode | Behavior |
| :--- | :--- | :--- | :--- |
| `/` | `S-01` | Public Demo or Authenticated | Renders Demo Dashboard if unauthenticated (`mode = "demo"`), or isolated User Workspace Dashboard (`mode = "workspace"`) when signed in. |
| `/invoices` | `S-02` | Public Demo or Authenticated | Filters (`status`, `validation_status`, `duplicate_status`, `search`, `sort`, `page`) synced with URL search params (`useSearchParams`). |
| `/invoices/:id` | `S-04` | Public Demo or Authenticated | Split-screen review workbench (`GET /invoices/{id}` or `/demo/invoices/{id}` + client `DemoSandboxStore` edits). |
| `/audit` | `S-05` | Public Demo or Authenticated | Workspace audit stream (`GET /audit-events` or `/demo/audit-events` + sandbox local events). |
| `/login` | `A-01` | Guest (redirect `/` if active user unless `?next=`) | Sign In form; includes link back to Public Demo Mode. |
| `/register` | `A-02` | Guest | Account creation form; auto-signs in or confirms workspace session cleanly. |
| `/forgot-password` | `A-03` | Guest | Uniform anti-enumeration confirmation state (`POST /auth/forgot-password`). |
| `/reset-password` | `A-04` | Guest | Reads `?token=` query param (`POST /auth/reset-password`); redirects to `/login` on completion. |
| `/settings/profile` | `A-05` | Authenticated Required (`RequireAuth`) | Unauthenticated visitors redirect to `/login?next=/settings/profile`. |

### 4.2 Workspace Mode Resolution (`useWorkspaceMode`)
- **`"workspace"` Mode:** `auth.status === "authenticated" && auth.user !== null`. All reads/writes target `/api/v1/{dashboard,invoices,audit-events}` with `Authorization: Bearer <inMemoryToken>`.
- **`"demo"` Mode:** Unauthenticated session. Reads hydrated from `/api/v1/demo/*` and overlaid with visitor-scoped `DemoSandboxStore` (`sessionStorage`), ensuring:
  - Demo edits, sample extractions (`POST /api/v1/demo/extract-sample`), approvals, and rejections never mutate shared backend PostgreSQL demo rows.
  - "Reset Demo Sandbox" button clears `sessionStorage` demo key and re-fetches pristine `/api/v1/demo/*` data.
  - On user sign-in or registration, clear any stale local upload `File` refs and switch immediately to isolated User Workspace state (zero cross-contamination between demo and live workspace data).

---

## 5. Authentication, CSRF & Same-Origin API Client Architecture

### 5.1 Bootstrap Sequence (On Initial Page Load)
1. App mounts in `"initializing"` auth state (non-blocking skeleton for protected routes; `/`, `/invoices`, `/audit` may attempt silent refresh first before deciding Demo vs Workspace so returning users stay signed in across full page reloads).
2. `AuthContext` calls `POST /api/v1/auth/refresh` (with `credentials: "include"` and `X-CSRF-Token` read from `document.cookie` cookie `invoiceflow_csrf_token`, if present).
   - **Important detail:** Verify whether first-load refresh without a CSRF cookie requires handling `401 AUTH_TOKEN_INVALID` (no session) cleanly without flashing an error banner. When no `invoiceflow_refresh_token` / CSRF cookie exists, transition silently to `status = "anonymous"` (Public Demo Mode).
   - If `200 OK`, store returned `access_token` strictly in closure/state memory, call `GET /api/v1/auth/profile` (or populate user from `AuthTokenResponse`), and enter `"workspace"` mode.

### 5.2 Single-Flight Token Refresh & Concurrent `401` Queue
When multiple components (e.g., Dashboard summary + Invoice list) receive `401 AUTH_TOKEN_EXPIRED` concurrently:
1. Maintain a single module-level `refreshPromise: Promise<string | null> | null` lock inside `src/lib/api.ts` / `AuthContext`.
2. Subsequent `401` responses await the same in-flight `refreshPromise` instead of firing parallel `POST /api/v1/auth/refresh` requests (which would trigger refresh-token replay detection on rotated tokens!).
3. Once resolved:
   - If a fresh `access_token` is returned, replay the failed request once with the updated `Authorization: Bearer` header.
   - If refresh returns `401 AUTH_TOKEN_INVALID` or `401 AUTH_REFRESH_REUSE_DETECTED`, clear in-memory `access_token`, clear `user`, trigger `SessionExpiredModal` (if the user was previously authenticated on a protected/workspace route) so they can re-authenticate or return to Demo Mode cleanly.

### 5.3 Double-Submit CSRF & Cookie Mechanics
- Read non-HttpOnly cookie `invoiceflow_csrf_token` from `document.cookie`.
- Attach `X-CSRF-Token: <value>` automatically on mutating/cookie-validated auth endpoints (`POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all`, etc.).
- Surface `403 CSRF_VALIDATION_FAILED` cleanly via retryable session refresh / re-login prompt, never crashing the UI.

### 5.4 Protected Document Preview & Client-Side File Handling (`GAP-05`)
- Backend does not persist uploaded binaries (`persisted_original_file = false`; `GET /api/v1/invoices/{id}/document` returns `501 DOCUMENT_PERSISTENCE_DISABLED`).
- Therefore:
  1. During upload (`S-03`), keep a temporary in-memory `Map<string, File>` (`sessionFileCache`, bounded cleanly and cleared on logout/tab close) mapping `invoice.id -> File`.
  2. When navigating directly from Upload -> Review Workbench (`S-04`), render the held `File` locally via `URL.createObjectURL(file)` (`useObjectUrl` revokes on unmount) so the reviewer immediately sees their PDF/image side-by-side.
  3. If the reviewer reloads `/invoices/:id` or returns later (`S-04c`), show the structured `"Preview unavailable in MVP (zero-storage security policy)"` panel with an optional **"Attach local file for side-by-side comparison"** dropzone that creates an in-memory `ObjectURL` without hitting the server.
  4. For Demo assets (`GET /api/v1/demo/assets/{asset_key}`), fetch using `fetch()` and render via `ObjectURL` (`Blob`); if a seeded key returns `404 NOT_FOUND` (`GAP-08`), `DocumentViewer` gracefully switches to the structured SVG/placeholder invoice preview card rather than an error crash.

---

## 6. Server State, Data Formatting & Error Normalization

### 6.1 Lightweight Cache & Invalidation Pattern (Zero Extra Dependencies)
Use structured resource hooks backed by `AuthContext` + `DemoSandboxContext`:
- **Dashboard (`S-01`)** refetches after any invoice upload, sample extraction, field save, approve, reject, or delete mutation.
- **Invoice List (`S-02`)** synchronizes query filters (`status`, `validation_status`, `duplicate_status`, `vendor_id`, `search`, `sort_by`, `sort_dir`, `page`, `page_size`) in URL search params and aborts superseded requests with `AbortController`.
- **Review Workbench (`S-04`)** disables mutation controls during in-flight `PATCH` / `POST /validate` / `POST /approve` / `POST /reject`, prevents stale overwrites on terminal (`approved` / `rejected`) invoices, and handles `409 Conflict` by reloading the canonical invoice snapshot and showing an informative banner.

### 6.2 Strict Decimal Arithmetic (`src/lib/decimal.ts`)
- Never call `parseFloat()` or `Number()` for financial totals, taxes, discounts, unit prices, or quantities.
- Implement pure integer fixed-point helpers (using `BigInt` scaled to 4 decimal places for `qty * unit_price`, half-up rounding to 2 decimal places for monetary comparison) for live row previews inside `S-04` line-item editing:
  - Example: `formatMoney("1250.00", "USD")` -> `"$1,250.00"` (or `Intl.NumberFormat` on parsed integer major/minor parts, or string grouping so large `NUMERIC(14, 2)` totals never lose precision).
  - Highlight client-side tolerance indicators (`|qty * unit_price - line_total| > "0.02"`, aggregate tolerance `> "0.05"`), while clearly marking server `validation.py` as the authoritative source of truth upon `Save` / `Re-validate`.

### 6.3 Centralized Error & Cold-Start Handling
- `src/lib/api.ts` normalizes every non-2xx JSON response using the FastAPI envelope `{ error: { code, message, details } }` into `ApiClientError`.
- Rate limiting (`429 RATE_LIMITED`) displays retry guidance without clearing form inputs or discarding the uploaded `File` in `S-03`.
- Render cold-start (`useColdStartNotice`) shows a calm non-blocking banner (`"Waking free-tier backend service..."`) whenever a request takes `> 2500ms` (`COLD_START_THRESHOLD_MS`).

---

## 7. Cloudflare Pages Same-Origin Proxy (`frontend/functions/api/[[path]].ts`)

For production deployment on Cloudflare Pages (`*.pages.dev`), implement a Cloudflare Pages Function at `frontend/functions/api/[[path]].ts`:
- Forwards `/api/*` requests to `env.BACKEND_ORIGIN` (configured in Cloudflare Pages environment variables, pointing to the Render service URL).
- Preserves HTTP method, body stream, `Authorization`, `Content-Type`, `X-CSRF-Token`, `Cookie`, and `Origin`/`Referer` semantics carefully (forwarding trusted Cloudflare site `Origin` / proxy verification as configured in `BACKEND_CORS_ORIGINS` and `AUTH_TRUSTED_ORIGINS`).
- Passes back all upstream response headers including multi-value `Set-Cookie` headers (`headers.getSetCookie()` / preserving `Set-Cookie` entries intact so both `invoiceflow_refresh_token` and `invoiceflow_csrf_token` cookies reach the browser).
- Streams binary and CSV downloads (`Content-Type: text/csv`, `Content-Disposition`) without buffering corruption.

---

## 8. Verifiable Implementation Milestones

Do not combine unrelated milestones into giant unverified commits. After **each** milestone, run `npx tsc --noEmit`, `npm test`, and `npm run build` inside `frontend/`.

| Milestone | Scope | Key Deliverables | Verification Exit Criteria |
| :--- | :--- | :--- | :--- |
| **M2.1 — Foundation, Tokens & Routing Skeleton** | Design tokens, fonts, icons, core types, API base & proxy | Install `react-router-dom`, `recharts`; align `index.css` CSS variables to `DESIGN-TOKENS.md`; complete `types/api.ts` matching Pydantic schemas; create `src/lib/decimal.ts`, `src/components/ui/*` primitives (`input`, `select`, `dialog`, `table`, `textarea`), `src/components/brand/*`, and `frontend/functions/api/[[path]].ts`. | `tsc`, Vitest tests for `decimal.ts` (2dp/4dp precision, zero `float` drift, negative/null handling) & `npm run build` pass. |
| **M2.2 — AuthContext, CSRF Interceptor & Auth Screens (`A-01..A-05`)** | Complete authentication & workspace session lifecycle | **Step 7.10 Completed (`A-01..A-05`, `M-01`, `R-05`–`R-06`) & Public Demo Hardened.** Implemented `AuthContext` (in-memory PyJWT, silent boot refresh, single-flight `401` lock, `X-CSRF-Token` injection, logout/logout-all, `SessionExpiredDialog` `M-01` with safe `?next`), `services/authApi.ts`, `authValidation.ts`, hardened `sanitizeNextPath`, route guards, screens `A-01` (`/login`), `A-02` (`/register`), `A-03` (`/forgot-password`), `A-04` (`/reset-password`), `A-05` (`/settings/profile`: canonical `GET/PATCH /auth/profile`, Argon2id `POST /change-password` token rotation + prior `token_version` invalidation, and `Sign Out All Devices`), plus hardened `DemoSandbox` (corrupt `sessionStorage` schema recovery, unsaved-change Reset Confirmation dialog, empty-private-account entry messaging, and real synthetic PDF/PNG serving via `backend/app/demo/assets.py` for all 8 seeded demo keys — resolving `GAP-08`). | Verified `19` Vitest test files (`125` tests incl. `ProfileSettingsPage.test.tsx`, `demoSandboxHardening.test.tsx`, `AuthPages.test.tsx`), `test_step710_account_and_demo_pg.py`, `87` backend pytest PG18 tests, live multi-viewport Chrome DevTools QA Journeys A–E (`1440x900`, `1280x800`, `768x1024`, `390x844`), and `0` `/demo/assets/*` `404` responses. |
| **M2.3 — App Shell, Mode Banner & Dashboard (`S-01`) + Global Audit (`S-05`)** | Responsive shell & executive read views | **AppShell (Step 7.2), `S-01` Dashboard (Step 7.4) & `S-05` Global Audit (`/audit`, Step 7.9) Completed.** Implemented `DashboardPage.tsx`, `KpiCard` x4, `SpendCharts`, `DashboardDateFilterBar`, `useDashboardData`, plus `AuditLogPage.tsx` (`/audit`), shared `AuditEventCard.tsx` + `auditLog.ts` (readable diffs, redaction, deletion handling, URL filter persistence & date-range checks), `useAuditLog`, `DemoSandbox` global audit merging, backend `audit_service.py` `q`/`actor_type`/`date_from`/`date_to`/SQL join & `(created_at DESC, id DESC)` tie-breaking. | Verified Demo vs User `workspaceCache` isolation & invalidation, `113` Vitest tests (`17` files), `84` backend pytest integration tests, and multi-viewport Chrome DevTools QA (`1440x900`, `1280x800`, `768x1024`, `390x844`). |
| **M3.1 — Invoice History (`S-02`), CSV Export (`M-04`) & Upload/Sample Modal (`S-03`)** | List filtering, export & document intake | **`S-02` / `R-03` History (Step 7.5), `S-03` Upload/Sample (Step 7.6) & `M-04` CSV Export (Step 7.9) Completed.** Implemented `InvoicesPage.tsx`, `InvoiceFiltersBar`, `InvoiceTable`, `DeleteInvoiceDialog`, `UploadSampleModal` (`S-03`/`S-03b`), `ExportCsvDialog` (`M-04` `summary`/`line_items` + CWE-1236 notice), `demoCsvExport.ts` (client-side DemoSandbox CSV using identical CWE-1236 + BigInt decimal rules), and backend `export.csv` `max_rows=5000` protection. | Verified `17` Vitest test files (`113` tests), `84` backend `pytest` PG18 tests (`test_invoices_list_pg.py`, `test_step79_audit_csv_pg.py`), live HTTP CSV integrity checks, and Chrome DevTools QA across 4 viewports. |
| **M3.2 — Split-Screen Review Workbench (`S-04`, `S-04b..g`, `M-02`, `M-03`)** | Core HITL verification & immutable terminal workflow | **Steps 7.7 & 7.8 Completed (`S-04`, `R-01`, `R-02`, `S-04b..g`, `M-02`, `M-03`).** Implemented full split-screen Review Workbench, sticky lazy `pdfjs-dist` `<canvas>` PDF renderer, `S-04c` `501` zero-storage privacy card, authoritative validation summary + clickable field jumps, side-by-side duplicate candidate comparison (`DuplicateComparisonPanel`), eligibility gating (`invoiceWorkflow.ts`), standard `ApproveInvoiceDialog` (`S-04e`), `DuplicateOverrideDialog` (`M-02` checkbox + `>= 5` char justification), `RejectInvoiceDialog` (`M-03` permanent rejection + `>= 5` char reason), `expected_updated_at` optimistic concurrency (`409 STALE_UPDATE`) across save/approve/reject, cache invalidation across List & Dashboard, and full `DemoSandbox` session-only approval/rejection simulation. | Verified `15` frontend test files (`105` Vitest unit/component tests), `81` backend `pytest` tests (including `test_step78_workflows_pg.py` concurrency & transactional suites against PostgreSQL 18), and live multi-viewport Chrome DevTools Journeys A–F (`1440x900`, `1280x800`, `768x1024`, `390x844`). |
| **M4 — Accessibility, Visual Polish & Production Preview** | Step 7.11 responsive, keyboard, accessibility and performance verification | **Completed with documented limits.** 49 public screen/viewport combinations plus seven authenticated settings checks; synthetic extraction/review/decisions/export, private registration/login/profile, upload error recovery and induced session expiry. Route/chart/PDF splitting, bounded cache, headings, reduced motion and focus recovery verified. | 131 frontend tests, typecheck/lint/build and 87 PG18 tests pass. Chrome/axe and Lighthouse evidence: [Step 7.11 report](STEP-7.11-COMPLETION-REPORT.md). Live Gemini success was verified in Step 8.1; assistive-technology and cross-browser/cloud deployment QA remain later work. |
| **M5 — CI, Preview Deployment & Launch Readiness** | Production pipeline & verification | Enable/verify frontend CI workflow (`.github/workflows/`), deploy Cloudflare Pages preview with `BACKEND_ORIGIN` pointed at Render service, verify Same-Origin `/api/*` cookies (`HttpOnly`, `SameSite=Lax`, `X-CSRF-Token`) end-to-end without purchased domains. | Green GitHub Actions CI + verified live smoke test on Cloudflare Pages <-> Render <-> Neon. |

---

## 9. Risk & Mitigation Matrix

| Risk | Mitigation in Plan |
| :--- | :--- |
| Concurrent React effects trigger duplicate `POST /auth/refresh` causing token reuse revocation | Enforce single-flight `refreshPromise` mutex in `src/lib/api.ts`; write dedicated Vitest test simulating simultaneous `401` responses. |
| Cloudflare Pages stripping multiple `Set-Cookie` headers on proxy | Explicit `getSetCookie()` / multi-header preservation inside `frontend/functions/api/[[path]].ts` and end-to-end verification in M5. |
| Render `15-min` cold start triggers premature user abandonment or timeout | `DEFAULT_TIMEOUT_MS = 15000` (already in `src/lib/api.ts`) + `COLD_START_THRESHOLD_MS = 2500` non-blocking wake banner (`ColdStartBanner`). |
| Seeded demo `asset_key` mismatch (`GAP-08`) displays broken preview image | **Resolved in Step 7.10:** `backend/app/demo/assets.py` deterministically renders synthetic PDF/PNG bytes for all 8 `seed.py` `demo_asset_key`s via `/api/v1/demo/assets/{asset_key}`, while `DocumentViewer` retains a structured preview fallback for unexpected offline/`404` failures. |
| JavaScript IEEE-754 float rounding on invoice totals (`0.1 + 0.2`) | Strict `src/lib/decimal.ts` fixed-point string parser/formatter; zero `Number()`/`parseFloat()` math on currency or line items. |
