# Manual Backend API Testing Guide — InvoiceFlow AI

**Collection:** [InvoiceFlow-AI.postman_collection.json](postman/InvoiceFlow-AI.postman_collection.json)  
**Environment Template:** [InvoiceFlow-AI.local.postman_environment.json](postman/InvoiceFlow-AI.local.postman_environment.json)  
**API Contract:** [API_CONTRACT.md](API_CONTRACT.md)

---

## 1. Local Prerequisites

1. **PostgreSQL Database Running:** Ensure local PostgreSQL has the `invoiceflow` database created and migrations applied:
   ```powershell
   cd backend
   .\.venv\Scripts\alembic.exe upgrade head
   .\.venv\Scripts\python.exe -m app.demo.seed
   ```
2. **Backend Environment Configuration (`backend/.env`):**
   - Set `DATABASE_URL` to your local PostgreSQL connection string.
   - Generate a secure local `AUTH_SECRET` (`>= 32` random characters; required if testing with `APP_ENV=production`).
   - Set `GEMINI_API_KEY` (optional for demo/non-AI auth/isolation tests; required for live `POST /api/v1/invoices/upload` extraction).
   - Keep `ALLOW_LOCAL_DEV_UNAUTHENTICATED_EXTRACTION=false` while testing authenticated workflows and isolation.
3. **Start FastAPI Server:**
   ```powershell
   cd backend
   .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --workers 1
   ```
4. **Verify Health & Interactive Swagger UI:**
   - Health: `GET http://127.0.0.1:8000/api/v1/health` (`database: "ok"`, `demo_seeded: true`)
   - OpenAPI Spec: `GET http://127.0.0.1:8000/openapi.json`
   - Swagger Docs: `http://127.0.0.1:8000/docs`

---

## 2. Importing Into Postman

1. Open Postman → **Import** → select both:
   - `docs/postman/InvoiceFlow-AI.postman_collection.json`
   - `docs/postman/InvoiceFlow-AI.local.postman_environment.json`
2. Select the **InvoiceFlow AI — Local Development** environment.
3. Populate your own temporary local test secrets in the environment (never commit real passwords or keys):
   - `user_a_password` (e.g., an 8+ char letter+digit test passphrase)
   - `user_a_new_password` (a different 8+ char letter+digit test passphrase)
   - `user_b_password` (an independent test passphrase for User B isolation tests)
4. Ensure Postman **Cookie Jar** is enabled for `127.0.0.1` so Postman stores the `HttpOnly` `invoiceflow_refresh_token` (`Path=/api/v1/auth`) cookie automatically during `/auth/register`, `/auth/login`, `/auth/refresh`, and `/auth/change-password`.
   - The collection scripts automatically copy `access_token` into `{{access_token}}` and `invoiceflow_csrf_token` from response cookies into `{{csrf_token}}`.

---

## 3. Recommended Execution Order

Execute the 13 numbered folders inside the collection in order:

1. **01. Health:** Confirms backend startup, PostgreSQL connectivity, and seeded demo state (`200 OK`).
2. **02. Authentication:** Tests `GET /auth/session` (demo mode), `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh` (with `Origin` + `X-CSRF-Token` + cookie), `POST /auth/forgot-password` (uniform `200 OK`), `POST /auth/reset-password`, and `POST /auth/logout`.
   - *Password Reset Token Note:* In local `development` mode without SMTP configured, `forgot-password` queues the single-use reset token inside the internal dev outbox rather than returning it over HTTP. Use a local dev log/script or configure a local Mailpit/SMTP trap if testing step `02.6 Reset Password` interactively.
3. **03. User Profile:** Retrieves `GET /auth/profile`, updates `full_name` via `PATCH /auth/profile`, and tests `POST /auth/change-password`. *(Tip: restore original `user_a_password` or update env variable before continuing if running manually).*
4. **04. Invoice Upload:** Uploads synthetic files (`samples/northstar_clean.pdf`, `samples/apex_freight_missing_tax.pdf`, etc.) via `POST /api/v1/invoices/upload` (`201 Created`). Requires `GEMINI_API_KEY` configured cleanly.
5. **05. Extraction:** Lists User A invoices (`GET /invoices`), inspects detail (`GET /invoices/{{invoice_id}}`), checks MVP non-persisted document behavior (`GET /invoices/{{invoice_id}}/document` -> `501 DOCUMENT_PERSISTENCE_DISABLED`), and corrects extracted header/line items (`PATCH /invoices/{{invoice_id}}`).
6. **06. Validation:** Re-runs deterministic `Decimal` validation (`POST /invoices/{{invoice_id}}/validate`).
7. **07. Duplicate Detection:** Uploads another invoice triggering duplicate detection (`POST /invoices/upload` -> inspect `duplicate_status` & `duplicate_details`) and validates it (`POST /invoices/{{duplicate_invoice_id}}/validate`).
8. **08. Approval and Rejection:** Tests `POST /approve` (plus idempotent re-approve), duplicate override approval (`confirm_duplicate_override: true` + `duplicate_override_reason`), `POST /reject` (requiring `rejection_reason >= 5` chars), and `DELETE /invoices/{{draft_invoice_id}}` (`204 No Content`).
9. **09. Dashboard:** Retrieves single-currency KPIs and chart series (`GET /dashboard/summary`).
10. **10. Export:** Downloads CWE-1236 safe CSV exports (`summary` and `line_items`).
11. **11. Audit History:** Inspects per-invoice audit events and workspace-wide `/audit-events`.
12. **12. Demo Workspace:** Exercises anonymous read-only demo endpoints (`/demo/samples`, `/demo/extract-sample`, `/demo/validate-sandbox`, `/demo/dashboard/summary`, `/demo/invoices`, `/demo/invoices/{id}`, `/demo/invoices/{id}/audit-events`, `/demo/audit-events`, `/demo/assets/{key}`).
13. **13. Negative and Isolation Tests:** Registers/authenticates User B (`{{user_b_access_token}}`), confirms `401 AUTH_REQUIRED`, `403 CSRF_VALIDATION_FAILED`, `404 INVOICE_NOT_FOUND` across all of User A's and Demo's IDs, `409 CONFLICT` mutating approved records, `422` invalid UUID/JSON, and `415` unsupported SVG uploads.

---

## 4. Security Verification Notes

- Never paste real company invoices, customer PII, or production secrets into local manual test collections.
- For browser-level CORS testing, verify `Origin: http://localhost:5173` succeeds while unknown origins omit `Access-Control-Allow-Origin`.
- Verify `/invoices/{{invoice_id}}/document` and `/demo/assets/cascade-supply-eur` always include `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`.
