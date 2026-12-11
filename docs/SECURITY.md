# Security Architecture & Hardening — InvoiceFlow AI

**Step 10.1 production policy (2026-12-11):** Initial synthetic portfolio deployment keeps live extraction disabled and originals discarded. Standard SMTP is blocked on Render Free; production without SMTP returns uniform503 PASSWORD_RECOVERY_UNAVAILABLE before account lookup, with no token creation/leak. Pages routes/methods are allowlisted; bodies/results stream, all API responses are no-store, hop-by-hop and spoofed forwarding credentials are stripped. Both configured DB URLs require production TLS. Runtime pool is2+1 with10-second checkout/connect timeouts. No new persistent storage or paid provider. See [runbook](DEPLOYMENT.md) for exact settings and remaining deployment acceptance gates.

**Version:** 1.0  
**Related Docs:** [ARCHITECTURE.md](ARCHITECTURE.md) | [API_CONTRACT.md](API_CONTRACT.md) | [DEPLOYMENT.md](DEPLOYMENT.md)

---

## Step 9 verification and production gates (2026-12-10)

The [release report](RELEASE-READINESS-REPORT.md) supersedes historical assumptions below. High application hardening defects are corrected; durable private-document review and confidential Free Tier processing remain blocked. Public synthetic demo can proceed to separately authorized Step 10 with live extraction disabled. See [deployment prerequisites](DEPLOYMENT-PREREQUISITES.md).

- Production startup validates strong independent signing/proxy secrets, HTTPS origins, TLS database URL, secure cookies, bounded token lifetimes, non-debug logs and SMTP TLS when configured. Pages sends a server-only `PROXY_SHARED_SECRET`; backend requires it for production `/api/*` except health. Forwarded IP is ignored without that secret. Run Uvicorn with `--no-proxy-headers --no-access-log`; application request logs omit queries/headers/bodies.
- Refresh/logout require a trusted Origin or Referer **and** CSRF double-submit token; missing both origin headers is rejected. Existing rotating hashed refresh tokens, replay revocation, reset expiry and token-version invalidation remain unchanged. SMTP/network delivery errors retain a uniform recovery response and log only exception type, not recipient/token/error text. Production reset delivery still needs configured SMTP.
- Body limits apply before multipart parsing, including streamed data: <=5 MiB file +64 KiB multipart envelope, <=1 MiB other bodies, 15-second transfer timeout, three concurrent uploads/two password operations. Accepted raw uploads cannot cross the disk spool threshold. PNG structural/CRC and JPEG segment/frame checks enforce <=25M pixels and <=10000 per dimension; PDF remains <=5 pages. Inspection is not malware scanning or a hard PDF CPU/decompression sandbox.
- Live provider defaults: one concurrent extraction, 10 attempts/minute and 100/rolling-day across all accounts, retries included; max one retry, <=30 seconds per attempt, 8192 output tokens, <=200 lines. Registration also has a global 50/hour cap. Limiter storage is bounded to 4096 keys with per-scope expiry. All counters are in-memory, single-process, reset on restart; they are not durable distributed/monthly guarantees. Demo never consumes Gemini attempts. Public deployment should set `LIVE_EXTRACTION_ENABLED=false`.
- Decimal precision is bounded before persistence; expanded CSV output has a 5000-row cap before ORM loading. Formula-triggering text is neutralized while valid negative Decimal cells remain numeric. Generic exception logs omit traceback/raw exception strings; DB target logs omit query credentials. Correlation IDs support safe request diagnostics.
- Static Pages headers include CSP (no inline/eval script), frame denial, nosniff, no-referrer, permissions restrictions and HTTPS HSTS. Local browser checks apply that real policy to actual preview responses; deployed enforcement is a Step 10 check.
- Original uploads are **not saved**. PostgreSQL retains extraction/metadata/audits, not document bytes; a refreshed session may have no source preview and owner document request returns501. `MAX_LIVE_STORAGE_BYTES` is currently an unused future allowance, not an enforced storage quota. Render Free filesystem is ephemeral. Do not claim durable original storage.
- [Gemini unpaid-service terms](https://aistudio.google.com/docs/terms) may permit product improvement/human review and prohibit submitting sensitive/confidential/personal information; EEA/Switzerland/UK client availability also has paid-service restrictions. Send only synthetic non-confidential documents in demonstrations, preserve `gemini-3.5-flash-lite`, keep billing disabled and make no regulatory certification claims. Zero application storage is not zero provider retention.
- Secret scan found no current key in five historical `.env.example` versions or 815 reachable text/config objects. Secret `.env` remains ignored/untracked. npm scan is clean; one Moderate pytest development-tool advisory remains, mitigated with a private CI temporary root. See sanitized evidence and scan scope in the report. No Git history was rewritten.

Historical threat descriptions must not be interpreted as implemented storage or a fixed provider quota; model allowances and free hosting terms must be rechecked at deployment.

## 1. Threat Model & Assets at Risk

| Asset / Surface | Primary Threats | Mitigation Summary |
| :--- | :--- | :--- |
| **Google Gemini API Key & Free Quota** | Unauthenticated upload spam exhausting model/project-specific quota or incurring unauthorized inference | Authenticated User Bearer token required for live uploads; per-user and aggregate attempt limits; Public Demo uses zero-provider synthetic replay |
| **Neon PostgreSQL** | Metadata/audit storage growth; cross-user or demo/live leakage | `5 MB` upload cap, originals discarded, DB `CHECK` constraints + query scoping on `(is_demo, user_id)`; future durable storage needs an enforced quota |
| **File Upload Pipeline** | Spoofed extensions, SVG XSS payloads, malformed containers, memory spikes | PDF/PNG/JPEG structural allowlist, dimension/page/body/admission bounds, SVG/WEBP rejected, `X-Content-Type-Options: nosniff` |
| **LLM / Prompt Pipeline** | Indirect prompt injection inside vendor PDFs attempting to force fake math approval or leak prompt/secrets | Strict Pydantic `response_schema` JSON extraction; prompt contains zero secrets; math validation & duplicate checks run strictly in deterministic Python |
| **Database Queries & User Isolation** | SQL injection via search/filter inputs; one user accessing or inferring another user's invoices, vendors, or audit trail | Parameterized SQLAlchemy 2.0 ORM queries only; mandatory `(is_demo = false AND user_id = current_user.id)` filtering returning `404` on cross-user lookups; composite cross-workspace PostgreSQL FKs; Demo edits confined to browser `sessionStorage` |
| **Authentication & Session Tokens** | Credential stuffing, weak passwords, XSS token theft, stale tokens surviving password change/reset, refresh-token replay | Argon2id (`19 MiB, t=2, p=1`) password hashing; PyJWT (`HS256`) access tokens held strictly in frontend memory with `iss`/`aud`/`nbf`/`exp`/`sub`/`tv` validation; opaque refresh tokens stored SHA-256 hashed in `refresh_tokens` and delivered strictly in `HttpOnly; SameSite=Lax; Secure` cookies (`Path=/api/v1/auth`) with single-use `FOR UPDATE` rotation and durable family-wide replay revocation |
| **Password Reset Flow** | Account enumeration via email lookup, reusable/stale reset tokens, host-header poisoning, token leakage in logs or API responses | Uniform `200 OK` anti-enumeration response; reset URLs built strictly from `TRUSTED_FRONTEND_BASE_URL`; 30-min SHA-256 hashed single-use token invalidating all refresh tokens & bumping `token_version` on reset; never logged or returned in API responses |
| **AI Cost & Abuse** | Anonymous unrestricted Gemini API calls exhausting quota or exposing billing | Public Demo Mode never calls Gemini; all live AI extraction endpoints require authenticated User Bearer access + IP/user rate limiting |
| **CSV Export** | Formula injection (`CWE-1236`) executing macros/formulas in Excel/Google Sheets when opening malicious vendor names | Escape leading `=`, `+`, `-`, `@`, `\t`, `\r` in all exported text columns by prefixing `'` |
| **Cross-Origin API & CSRF (`pages.dev` → `onrender.com`)** | CSRF on cookie endpoints, credential sniffing, third-party cookie blocking, overly permissive CORS (`*`) | Same-origin Cloudflare Pages Functions proxy (`frontend/functions/api/[[path]].ts`), explicit `CORS_ORIGINS` allowlist with `allow_credentials=True`, and `Origin`/`Referer` + Double-Submit `X-CSRF-Token` checks on `/auth/refresh` and `/auth/logout` |

---

## 2. Authentication, Password Security & Session Design

1. **Independent User Accounts (`1 User = 1 Private Workspace`):**
   - Replaces the earlier single shared passcode with real self-serve user accounts (`users`) while deliberately excluding enterprise multi-tenancy (teams/orgs) and RBAC role matrices.
   - Normalized email (`value.strip().lower()`) enforces uniqueness cleanly without case-sensitivity bugs.
   - Password policy requires `>= 8` characters (`<= 128` max to bound hashing input), containing at least one ASCII letter and one digit.
2. **Memory-Hard Password Hashing (`Argon2id` via `argon2-cffi`):**
   - Configured to OWASP baseline parameters (`memory_cost=19456` KiB / `19 MiB`, `time_cost=2`, `parallelism=1`, `hash_len=32`, `salt_len=16`), producing unique per-password salts and constant-time verification via `PasswordHasher.verify`.
   - Benchmarked on the development host against Render's `512 MB` RAM single-worker constraint (`~44.95 ms` hash / `~43.89 ms` verify at `19 MiB` vs. `~758.18 ms` for `scrypt n=32768`), keeping concurrent logins responsive without risking OOM under `--workers 1`.
   - Login and password verification execute a precomputed dummy Argon2id check when the email does not exist, is inactive, or uses a locked legacy sentinel hash (`!LEGACY_LOCKED_UNUSABLE!`), normalizing latency against account-enumeration timing leaks.
3. **In-Memory Short-Lived PyJWT Access Token + Rotating `HttpOnly` Refresh Cookie:**
   - **Access Token (`15 min` default TTL, `ACCESS_TOKEN_TTL_SECONDS=900`):** Signed with **PyJWT** (`HS256`) carrying `{ "typ": "access", "sub": "<user_uuid>", "tv": <token_version>, "jti": "<uuid>", "iss": "invoiceflow-api", "aud": "invoiceflow-spa", "iat": ..., "nbf": ..., "exp": ... }` using `AUTH_SECRET` (`>= 32` chars in non-dev). Decoder strictly enforces `algorithms=["HS256"]`, `require=["exp", "iat", "nbf", "iss", "aud", "sub", "jti", "tv", "typ"]`, signature, expiry, issuer, audience, and DB `is_active` + `token_version`.
   - **Frontend Memory-Only Rule:** Access tokens MUST remain strictly inside frontend application JavaScript memory (`React` context/closure) and MUST NEVER be written to `localStorage` or `sessionStorage`. Page reloads restore the session silently via `POST /api/v1/auth/refresh` using the `HttpOnly` cookie.
   - **Refresh Cookie (`7 days` default TTL, `REFRESH_TOKEN_TTL_SECONDS=604800`):** Opaque `secrets.token_urlsafe(32)` secret stored **only** as its SHA-256 hex digest in `refresh_tokens` with `family_id` and delivered **exclusively** via an `HttpOnly`, `SameSite=Lax`, `Secure` (auto-enabled outside `development`/`test`) cookie (`invoiceflow_refresh_token`, `Path=/api/v1/auth`). Raw refresh tokens are NEVER returned in JSON response bodies.
   - **Single-Use Rotation & Durable Replay Detection:** `POST /api/v1/auth/refresh` hashes the cookie token, locks the row via `SELECT ... FOR UPDATE`, flushes the new successor token before updating `replaced_by_id`, and checks `revoked_at IS NULL`. If `revoked_at IS NOT NULL` (replay detected!), the service updates all tokens in `family_id` (`revoked_at = now()`) and **commits the family revocation BEFORE raising `401 AUTH_REFRESH_REUSE_DETECTED`** so FastAPI exception handling never rolls back the lockout.
   - **Immediate Global Session Invalidation:** `POST /auth/change-password`, `POST /auth/reset-password`, and `POST /auth/logout` (`revoke_all=true`) atomically increment `users.token_version` AND revoke all active `refresh_tokens`.
4. **Password Reset Flow (`POST /auth/forgot-password`, `POST /auth/reset-password`):**
   - `forgot-password` validates email format cleanly and **always returns the identical `200 OK` message** whether or not the account exists or is inactive, preventing email enumeration.
   - Reset links use `TRUSTED_FRONTEND_BASE_URL` (validating HTTPS in production) rather than trusting request `Host` or `Origin` headers (preventing host-header reset-link poisoning).
   - Generates a high-entropy URL token (`secrets.token_urlsafe(32)`), stores only SHA-256 `token_hash` with `30-minute` expiry (`PASSWORD_RESET_TOKEN_TTL_SECONDS=1800`), marks prior unused tokens for the user used, and dispatches via configurable `PasswordResetNotifier`:
     - Uses optional free SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) when configured.
     - In `APP_ENV=development|test`, records links in an internal non-production dev/test outbox without ever returning reset tokens inside HTTP responses or printing tokens in `APP_ENV=production` logs.
   - `reset-password` consumes the token atomically (`used_at = now()`), hashes the new password with Argon2id, increments `token_version`, and revokes all user `refresh_tokens`.
5. **Same-Origin Proxy Architecture & CSRF Protection:**
   - **Same-Origin Cloudflare Pages Functions Proxy:** Because Cloudflare Pages (`*.pages.dev`) and Render (`*.onrender.com`) occupy distinct eTLD+1 sites, browsers restrict third-party cookies across origins without custom purchased domains. Hosting a zero-cost Cloudflare Pages Function (`frontend/functions/api/[[path]].ts`) proxies `/api/*` on the same `.pages.dev` origin to Render so `HttpOnly; SameSite=Lax; Secure` cookies work reliably as first-party cookies without purchasing a domain.
   - **CSRF Defenses on Cookie Endpoints:** `POST /api/v1/auth/refresh` and cookie-authenticated `POST /api/v1/auth/logout` enforce TWO independent CSRF checks: (a) trusted `Origin` (or `Referer` origin fallback) matching `TRUSTED_ORIGINS`/`CORS_ORIGINS`, and (b) Double-Submit CSRF verification requiring `X-CSRF-Token` request header to match the readable `invoiceflow_csrf_token` cookie (`constant_time_equals`).
   - **CORS Policy:** FastAPI `CORSMiddleware` sets `allow_credentials=True` with explicit `CORS_ORIGINS` (never `["*"]`), explicit methods, and allowed headers including `Authorization`, `Content-Type`, and `X-CSRF-Token`.
6. **Protected Document Viewing Without Token-in-URL Leakage:**
   - Never pass `?token=...` in query strings (`<iframe src="...?token=...">`), which leaks tokens in browser history and server access logs.
   - Frontend fetches `GET /api/v1/invoices/{id}/document` using `fetch()` + `Authorization: Bearer` header (held in memory) and renders any returned binary via `URL.createObjectURL(blob)`.

---

## 3. File Upload & Document Handling Hardening

- **Size Enforcement:** Reject uploads `> 5,242,880` bytes (`5 MB`) before reading full payload into memory (check `Content-Length` if provided and enforce bounded byte counter while reading chunked upload stream).
- **Allowed Formats (Strict Allowlist):**
  - `application/pdf` → magic header `%PDF-` + valid `pypdf` structure + non-encrypted + `1..5` pages
  - `image/png` → magic bytes `\x89PNG\r\n\x1a\n` + valid `IHDR` dimensions
  - `image/jpeg` → magic bytes `\xff\xd8\xff` + valid marker header
- **Explicitly Rejected Formats:** `.svg` (XSS vector), `.webp`, `.html`, `.xml`, `.zip`, `.docx`, executables, encrypted PDFs, PDFs `> 5` pages, or files whose extension/`Content-Type` disagrees with magic bytes.
- **Passive In-Memory Processing Only:** Backend never executes shell tools (`pdftotext`, `ghostscript`, `ImageMagick`) and **does not persist original uploaded files** to disk or database in MVP — bytes pass strictly in memory to Gemini API (`Part.from_bytes`) and are discarded immediately after extraction.
- **Zero Sensitive Logging:** Never log uploaded document bytes, extracted vendor/invoice text, or `GEMINI_API_KEY`; log only truncated `file_sha256` prefix, MIME type, size, page count, model, and timing.
- **Safe Serving Headers:** `/invoices/{id}/document` and `/demo/assets/{key}` always set `X-Content-Type-Options: nosniff` and safe `Content-Security-Policy: sandbox` (or `default-src 'none'`) so uploaded files cannot execute scripts in the API origin context.

---

## 4. AI Safety & Prompt Injection Defenses

1. **Untrusted Input Boundary:** All uploaded file bytes and extracted text/metadata are treated as untrusted external data. Never render extracted fields via raw HTML (`dangerouslySetInnerHTML`) and never concatenate them into SQL strings.
2. **Schema-Locked Output:** Gemini receives `response_mime_type="application/json"` and `response_schema=GeminiWireInvoiceSchema`, preventing arbitrary markdown/script structures from entering business logic. Responses are strictly validated into `ExtractedInvoiceData` via Pydantic v2 before persistence.
3. **No Invented Data:** Prompt instructions and schema enforce `null` when fields are missing or illegible—never guessing missing numbers, dates, or currencies.
4. **Post-Extraction Sanitization:**
   - Strings stripped of null bytes (`\x00`) and bounded to column max lengths before PostgreSQL insertion.
   - Amounts parsed strictly as `Decimal` (rejecting `NaN`, `Infinity`, scientific surprises).
5. **Zero Authority Delegation:** Gemini never decides `validation_status`, `duplicate_status`, or `approved`/`rejected` state. All accounting truth is verified deterministically in Python.

---

## 5. Rate Limiting & Abuse Controls

Lightweight in-memory sliding-window rate limiter keyed by authenticated proxy client IP (or actual connection peer when no verified proxy secret) or authenticated `user_id` / normalized email:
- `POST /api/v1/auth/register`: `5 req / min / IP`
- `POST /api/v1/auth/login`: `5 req / min / IP` and `10 req / 15 min / email`
- `POST /api/v1/auth/refresh`: `20 req / min / IP`
- `POST /api/v1/auth/forgot-password`: `5 req / min / IP` and `3 req / 15 min / email`
- `POST /api/v1/auth/reset-password`: `5 req / min / IP`
- `POST /api/v1/auth/change-password`: `5 req / min / user`
- `POST /api/v1/demo/extract-sample`: `20 req / min / IP`
- `POST /api/v1/demo/validate-sandbox`: `60 req / min / IP`
- `POST /api/v1/invoices/upload` & `POST .../retry-extraction`: `10 req / min / user`; aggregate provider attempt limits above also apply. Actual provider quota is model/project-specific.

*(Note: Because Render Free runs `--workers 1`, an in-memory dictionary with periodic stale-key cleanup gives accurate per-instance limiting at \$0 without needing Redis.)*

---

## 6. CSV Formula Injection Protection (`CWE-1236`)

Every string cell in `services/csv_export.py` (and frontend sandbox CSV exporter) passes through:

```python
DANGEROUS_CSV_PREFIXES = ("=", "+", "-", "@", "\t", "\r")

def sanitize_csv_cell(value: str | None) -> str:
    if value is None:
        return ""
    text = str(value).replace("\x00", "")
    if text.startswith(DANGEROUS_CSV_PREFIXES):
        return "'" + text
    return text
```

Numeric columns (`subtotal_amount`, `tax_amount`, `discount_amount`, `total_amount`, `quantity`, `unit_price`, `line_total`) are validated `Decimal` values (never raw free text).

---

## 7. CORS, Parameterization, Visitor Isolation & Secrets Hygiene

- **Parameterized Queries Only:** All database lookups, filters, and `ILIKE` search queries must use SQLAlchemy 2.0 ORM expressions or bound parameters (`bindparams`), never string formatting.
- **Strict Cross-User & Cross-Visitor Isolation:** Public Demo Mode routes (`/api/v1/demo/*`) query strictly synthetic `is_demo = true AND user_id IS NULL` rows, while visitor sample extractions, edits, approvals, and rejections remain isolated in each browser's `sessionStorage`. Authenticated live endpoints query strictly `is_demo = false AND user_id = current_user.id` on `vendors`, `invoices`, and `audit_events` (and verify parent ownership on `invoice_line_items` / `invoice_documents`); requesting another user's or demo UUID through `/invoices/*` always returns `404` (`INVOICE_NOT_FOUND`).
- **No Anonymous Unrestricted AI Access:** Unauthenticated requests are strictly prohibited from calling Google Gemini API (and `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION` is blocked at config validation if `APP_ENV=production`).
- **Zero Auth Secrets in Logs/Responses:** Password hashes, raw reset tokens, raw refresh tokens, `AUTH_SECRET`, and `GEMINI_API_KEY` are never logged or returned after issuance/reset consumption.
- **CORS Policy:** `allow_origins` reads explicit comma-separated `CORS_ORIGINS` (e.g. `https://invoiceflow.pages.dev,http://localhost:5173`). Never set `allow_origins=["*"]` when `allow_credentials` or Authorization headers are in use.
- **Error Sanitization:** Never return Python stack traces, SQL queries, `DATABASE_URL`, or raw Gemini API keys in `500` responses or `extraction_error` strings.
- **Public Demo Data Policy:** Demo UI banner explicitly reminds visitors: *"Public Demo Mode uses synthetic invoices only. Do not enter sensitive or confidential financial information."*
- **Secrets & Environment Files:** Never hardcode credentials or commit `.env` files. Only sanitized `.env.example` placeholders belong in Git.
- **No Unapproved Paid Services:** Do not deploy or activate paid plans, billing accounts, or paid add-ons on any provider without explicit owner permission.
