# Security Architecture & Hardening — InvoiceFlow AI

**Version:** 1.0  
**Related Docs:** [ARCHITECTURE.md](ARCHITECTURE.md) | [API_CONTRACT.md](API_CONTRACT.md) | [DEPLOYMENT.md](DEPLOYMENT.md)

---

## 1. Threat Model & Assets at Risk

| Asset / Surface | Primary Threats | Mitigation Summary |
| :--- | :--- | :--- |
| **Google Gemini API Key & Free Quota** | Unauthenticated upload spam exhausting 500 RPD quota or incurring unauthorized inference | Operator Bearer auth required for `/invoices/upload` & `/retry-extraction`; rate-limiting; Public Demo uses zero-cost synthetic replay |
| **Neon PostgreSQL (1 GB Free Tier)** | Storage exhaustion via oversized/spam uploads; cross-contamination of demo & live data | `5 MB` upload cap, `500 MB` aggregate `BYTEA` soft limit, strict `is_demo` workspace partitioning |
| **File Upload Pipeline** | Spoofed extensions (`evil.exe` renamed `.pdf`), SVG XSS payloads, zip bombs, memory spikes | Magic-byte inspection (`%PDF-`, PNG, JPEG, WEBP), SVG explicitly rejected, streaming size check `<= 5 MB`, `X-Content-Type-Options: nosniff` |
| **LLM / Prompt Pipeline** | Indirect prompt injection inside vendor PDFs attempting to force fake math approval or leak prompt/secrets | Strict Pydantic `response_schema` JSON extraction; prompt contains zero secrets; math validation & duplicate checks run strictly in deterministic Python |
| **Database Queries & Visitor Isolation** | SQL injection via search/filter inputs; cross-visitor data exposure in Public Demo Mode | Parameterized SQLAlchemy 2.0 ORM/bound queries only; strict `is_demo` row filtering; interactive demo edits stay in each visitor's browser `sessionStorage` |
| **AI Cost & Abuse** | Anonymous unrestricted Gemini API calls exhausting quota or exposing billing | Public Demo Mode never calls Gemini; all live AI extraction endpoints require Operator authentication + IP rate limiting |
| **CSV Export** | Formula injection (`CWE-1236`) executing macros/formulas in Excel/Google Sheets when opening malicious vendor names | Escape leading `=`, `+`, `-`, `@`, `\t`, `\r` in all exported text columns by prefixing `'` |
| **Cross-Origin API (`pages.dev` → `onrender.com`)** | CSRF, credential sniffing, overly permissive CORS (`*`) | Exact CORS origin allowlist (`CORS_ORIGINS` + local dev), stateless Bearer header instead of cookies, HTTPS everywhere |

---

## 2. Authentication & Session Design

1. **Why Single-Operator Passcode Auth:** Fits a 3-day portfolio build cleanly without building account registration, password reset emails, or OAuth apps, while enforcing strict authentication on all live AI and database mutation paths.
2. **Credential Verification:**
   - `OPERATOR_PASSCODE` is stored only in server environment variables (Render Secrets / local `.env`), never committed to Git and never bundled into `frontend/`.
   - Login checks passcode using `hmac.compare_digest` (or `sha256` hash compare) to prevent timing attacks.
3. **Token Format:**
   - Server issues an `HMAC-SHA256` signed stateless token (`base64url(payload).base64url(signature)`) signed with `AUTH_SECRET` (`>= 32` random bytes), containing `{ "sub": "operator", "iat": ..., "exp": ... }` (`8-hour` TTL).
   - `POST /api/v1/auth/login` is rate-limited to `5 requests/minute/IP` to thwart brute-force guessing.
4. **Why Bearer Header in `sessionStorage` Over Cookies:**
   - Cloudflare Pages (`*.pages.dev`) and Render (`*.onrender.com`) are different eTLD+1 sites. Browsers increasingly block third-party `SameSite=None` cookies across different domains.
   - Using `Authorization: Bearer <token>` stored in browser `sessionStorage` works reliably across domains, clears automatically when the browser tab/session closes, and eliminates ambient CSRF risk.
5. **Protected Document Viewing Without Token-in-URL Leakage:**
   - Never pass `?token=...` in query strings (`<iframe src="...?token=...">`), which leaks tokens in browser history and server access logs.
   - Frontend fetches `GET /api/v1/invoices/{id}/document` using `fetch()` + `Authorization: Bearer` and renders the binary response via `URL.createObjectURL(blob)`.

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

Lightweight in-memory sliding-window rate limiter keyed by client IP (reading `X-Forwarded-For` safely behind Render's reverse proxy, taking the leftmost/trusted client hop):
- `POST /api/v1/auth/login`: `5 req / min`
- `POST /api/v1/demo/extract-sample`: `20 req / min`
- `POST /api/v1/demo/validate-sandbox`: `60 req / min`
- `POST /api/v1/invoices/upload` & `POST .../retry-extraction`: `10 req / min` (protects Gemini Free Tier ~10–15 RPM limit!)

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
- **Cross-Visitor Isolation:** Public Demo Mode reads only synthetic `is_demo = true` seed data and isolates all visitor sample extractions, edits, approvals, and rejections inside each visitor's browser `sessionStorage`. One visitor can never observe another visitor's session edits or uploaded documents.
- **No Anonymous Unrestricted AI Access:** Unauthenticated requests are strictly prohibited from calling Google Gemini API.
- **CORS Policy:** `allow_origins` reads explicit comma-separated `CORS_ORIGINS` (e.g. `https://invoiceflow.pages.dev,http://localhost:5173`). Never set `allow_origins=["*"]` when `allow_credentials` or Authorization headers are in use.
- **Error Sanitization:** Never return Python stack traces, SQL queries, `DATABASE_URL`, or raw Gemini API keys in `500` responses or `extraction_error` strings.
- **Public Demo Data Policy:** Demo UI banner explicitly reminds visitors: *"Public Demo Mode uses synthetic invoices only. Do not enter sensitive or confidential financial information."*
- **Secrets & Environment Files:** Never hardcode credentials or commit `.env` files. Only sanitized `.env.example` placeholders belong in Git.
- **No Unapproved Paid Services:** Do not deploy or activate paid plans, billing accounts, or paid add-ons on any provider without explicit owner permission.
