# Security Architecture & Hardening — InvoiceFlow AI

**Version:** 1.0  
**Related Docs:** [ARCHITECTURE.md](ARCHITECTURE.md) | [API_CONTRACT.md](API_CONTRACT.md) | [DEPLOYMENT.md](DEPLOYMENT.md)

---

## 1. Threat Model & Assets at Risk

| Asset / Surface | Primary Threats | Mitigation Summary |
| :--- | :--- | :--- |
| **Google Gemini API Key & Free Quota** | Unauthenticated upload spam exhausting 500 RPD quota or incurring unauthorized inference | Authenticated User Bearer token required for `/invoices/upload` & `/retry-extraction`; IP/user rate-limiting; Public Demo uses zero-cost synthetic replay |
| **Neon PostgreSQL (1 GB Free Tier)** | Storage exhaustion via oversized/spam uploads; cross-user or demo/live leakage | `5 MB` upload cap, `500 MB` aggregate `BYTEA` soft limit, DB `CHECK` constraints + query scoping on `(is_demo, user_id)` |
| **File Upload Pipeline** | Spoofed extensions (`evil.exe` renamed `.pdf`), SVG XSS payloads, zip bombs, memory spikes | Magic-byte inspection (`%PDF-`, PNG, JPEG, WEBP), SVG explicitly rejected, streaming size check `<= 5 MB`, `X-Content-Type-Options: nosniff` |
| **LLM / Prompt Pipeline** | Indirect prompt injection inside vendor PDFs attempting to force fake math approval or leak prompt/secrets | Strict Pydantic `response_schema` JSON extraction; prompt contains zero secrets; math validation & duplicate checks run strictly in deterministic Python |
| **Database Queries & User Isolation** | SQL injection via search/filter inputs; one user accessing or inferring another user's invoices, vendors, or audit trail | Parameterized SQLAlchemy 2.0 ORM queries only; mandatory `(is_demo = false AND user_id = current_user.id)` filtering returning `404` on cross-user lookups; Demo edits confined to browser `sessionStorage` |
| **Authentication & Session Tokens** | Credential stuffing, weak passwords, stale tokens surviving password change/reset, refresh-token replay | Per-user salted `hashlib.scrypt` password hashing; `token_version` checked on every request; opaque 256-bit refresh tokens stored SHA-256 hashed with single-use rotation & family-wide replay revocation |
| **Password Reset Flow** | Account enumeration via email lookup, reusable/stale reset tokens, token leakage in logs or API responses | Uniform `200 OK` anti-enumeration response; 30-min SHA-256 hashed single-use token invalidating all refresh tokens & bumping `token_version` on reset; never logged in production |
| **AI Cost & Abuse** | Anonymous unrestricted Gemini API calls exhausting quota or exposing billing | Public Demo Mode never calls Gemini; all live AI extraction endpoints require authenticated User Bearer access + IP/user rate limiting |
| **CSV Export** | Formula injection (`CWE-1236`) executing macros/formulas in Excel/Google Sheets when opening malicious vendor names | Escape leading `=`, `+`, `-`, `@`, `\t`, `\r` in all exported text columns by prefixing `'` |
| **Cross-Origin API (`pages.dev` → `onrender.com`)** | CSRF, credential sniffing, overly permissive CORS (`*`) | Exact CORS origin allowlist (`CORS_ORIGINS` + local dev), stateless Bearer header instead of cookies, HTTPS everywhere |

---

## 2. Authentication, Password Security & Session Design

1. **Independent User Accounts (`1 User = 1 Private Workspace`):**
   - Replaces the earlier single shared passcode with real self-serve user accounts (`users`) while deliberately excluding enterprise multi-tenancy (teams/orgs) and RBAC role matrices.
   - Normalized email (`value.strip().lower()`) enforces uniqueness cleanly without case-sensitivity bugs.
   - Password policy requires `>= 8` characters (`<= 128` max to bound scrypt input), containing at least one ASCII letter and one digit.
2. **Memory-Hard Password Hashing (`hashlib.scrypt`):**
   - Zero extra dependency cost using Python 3.12 stdlib `hashlib.scrypt` (`n=16384, r=8, p=1, dklen=32`) with a 16-byte `secrets.token_bytes(16)` salt encoded as `scrypt$16384$8$1$<salt_b64>$<hash_b64>`.
   - Verified strictly using `hmac.compare_digest` to prevent timing attacks; login also runs dummy scrypt work on unknown emails to normalize response timing.
3. **Short-Lived Access Token + Rotating Opaque Refresh Token:**
   - **Access Token (`15 min` default TTL, `ACCESS_TOKEN_TTL_SECONDS=900`):** `HMAC-SHA256` signed token carrying `{ "typ": "access", "sub": "<user_uuid>", "tv": <token_version>, "jti": "<uuid>", "iat": ..., "exp": ... }` signed with `AUTH_SECRET` (`>= 32` random bytes). Protected endpoints load the `User` row by primary key, verify `is_active = True`, and verify `payload["tv"] == user.token_version`.
   - **Refresh Token (`7 days` default TTL, `REFRESH_TOKEN_TTL_SECONDS=604800`):** Opaque `secrets.token_urlsafe(32)` secret stored **only** as its SHA-256 hex digest in `refresh_tokens` with `family_id`.
   - **Single-Use Rotation & Replay Detection:** `POST /api/v1/auth/refresh` hashes the presented token, finds the row with row lock (`FOR UPDATE` on PostgreSQL), verifies `expires_at > now()`, and checks `revoked_at IS NULL`. If `revoked_at IS NOT NULL` (a previously rotated token was replayed!), the service **immediately revokes all active tokens sharing `family_id`** (locking out both attacker and stolen chain) and responds `401 AUTH_REFRESH_REUSE_DETECTED`.
   - **Immediate Global Session Invalidation:** `POST /auth/change-password`, `POST /auth/reset-password`, and `POST /auth/logout` (`revoke_all=true`) atomically increment `users.token_version` AND mark all active `refresh_tokens` revoked so compromised access tokens expire instantaneously rather than surviving for 15 minutes.
4. **Password Reset Flow (`POST /auth/forgot-password`, `POST /auth/reset-password`):**
   - `forgot-password` validates email format cleanly and **always returns the identical `200 OK` message** whether or not the account exists, preventing email enumeration.
   - Generates a high-entropy URL token (`secrets.token_urlsafe(32)`), stores only SHA-256 `token_hash` with `30-minute` expiry (`PASSWORD_RESET_TOKEN_TTL_SECONDS=1800`), marks prior unused tokens for the user expired, and dispatches via configurable `PasswordResetNotifier`:
     - Uses optional free SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`) when configured.
     - In `APP_ENV=development|test`, records links in an internal non-production dev/test outbox without ever returning reset tokens inside HTTP responses or printing tokens in `APP_ENV=production` logs.
   - `reset-password` consumes the token atomically (`used_at = now()`), hashes the new password, increments `token_version`, and revokes all user `refresh_tokens`.
5. **Why Bearer Header in `sessionStorage` Over Cookies:**
   - Cloudflare Pages (`*.pages.dev`) and Render (`*.onrender.com`) are different eTLD+1 sites. Browsers increasingly block third-party `SameSite=None` cookies across different domains.
   - Storing access + refresh tokens in `sessionStorage` (cleared automatically when closing the tab/session, zero ambient CSRF vector) paired with `Authorization: Bearer <access_token>` and automatic client-side refresh (`POST /auth/refresh`) works reliably cross-origin.
6. **Protected Document Viewing Without Token-in-URL Leakage:**
   - Never pass `?token=...` in query strings (`<iframe src="...?token=...">`), which leaks tokens in browser history and server access logs.
   - Frontend fetches `GET /api/v1/invoices/{id}/document` using `fetch()` + `Authorization: Bearer` and renders any returned binary via `URL.createObjectURL(blob)`.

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

Lightweight in-memory sliding-window rate limiter keyed by client IP (reading `X-Forwarded-For` safely behind Render's reverse proxy) or authenticated `user_id` / normalized email:
- `POST /api/v1/auth/register`: `5 req / min / IP`
- `POST /api/v1/auth/login`: `5 req / min / IP` and `10 req / 15 min / email`
- `POST /api/v1/auth/refresh`: `20 req / min / IP`
- `POST /api/v1/auth/forgot-password`: `5 req / min / IP` and `3 req / 15 min / email`
- `POST /api/v1/auth/reset-password`: `5 req / min / IP`
- `POST /api/v1/auth/change-password`: `5 req / min / user`
- `POST /api/v1/demo/extract-sample`: `20 req / min / IP`
- `POST /api/v1/demo/validate-sandbox`: `60 req / min / IP`
- `POST /api/v1/invoices/upload` & `POST .../retry-extraction`: `10 req / min / user` (protects Gemini Free Tier ~10–15 RPM limit!)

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
