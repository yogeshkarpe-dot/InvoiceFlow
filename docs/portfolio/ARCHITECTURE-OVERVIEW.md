# Architecture presentation: InvoiceFlow AI v1.0.0

For interview walkthroughs and technical client discussions. Explain the problem solved by each boundary before naming its library. Release2b64f3b contains the application deployed at ae46dd0 plus final documentation; application/configuration trees are equivalent.

## 1. System responsibilities

```mermaid
flowchart LR
  UI["React + TypeScript SPA"] --> Proxy["Same-origin Pages Functions proxy"]
  Proxy --> API["FastAPI domain services"]
  API --> DB[("PostgreSQL")]
  API -. "Optional backend-only provider" .-> AI["Gemini extraction adapter"]
```

The proxy is a forwarding boundary, not a second business backend. The backend owns validation, ownership, decisions and persistence. No queue, object store or separate auth service is implemented. [Canonical architecture](../ARCHITECTURE.md).

## 2. Invoice workflow

```mermaid
flowchart TD
  Intake["Sample selection or enabled private upload"] --> Capture["Prepared sample fields or schema-validated provider fields"]
  Capture --> Checks["Financial and duplicate checks"]
  Checks --> Human["Review source and correct details"]
  Human --> Checks
  Human --> Decision["Explicit approval or rejection"]
  Decision --> History["Activity history and CSV export"]
```

Private workflow state changes commit with their activity. Approved/rejected invoices cannot be edited. Public demo state changes stay in the visitor's sessionStorage; shared sample rows are not updated. These are distinct persistence paths, not an offline clone of all backend behavior.

## 3. Authentication and scope

```mermaid
sequenceDiagram
  participant B as Browser
  participant P as Pages Function
  participant A as FastAPI
  participant D as PostgreSQL
  B->>P: Sign in over HTTPS
  P->>A: Forward with server-only proxy credential
  A->>D: Verify account; create hashed refresh session
  A-->>B: Access token in memory; first-party refresh and CSRF cookies
  B->>P: Private GET with Bearer access token
  P->>A: Forward to fixed backend
  A->>D: Query with authenticated owner scope
  B->>P: Refresh with trusted Origin and matching CSRF header
  P->>A: Forward cookie-authenticated request
  A->>D: Lock and rotate refresh session
  A-->>B: New access token and rotated cookie
```

The diagram abbreviates responses through the proxy. Refresh is HttpOnly/Secure/SameSite=Lax on the Pages host, scoped to/api/v1/auth. The readable CSRF cookie is checked against the header. Proxy authentication does not replace account authentication. Demo scope is is_demo=true/user_id null; private scope requires is_demo=false/current owner. [Auth service](../../backend/app/services/auth_service.py) · [Workspace filters](../../backend/app/services/workspace.py) · [Proxy](../../frontend/functions/api/[[path]].ts).

## 4. Probabilistic suggestions versus financial authority

```mermaid
flowchart LR
  File["Validated in-memory PDF or image"] --> Provider["Gemini adapter when enabled"]
  Provider --> Schema["Pydantic schema and sanitization"]
  Sample["Documented sample provider"] --> Fields["Structured invoice fields"]
  Schema --> Fields
  Fields --> Math["Decimal calculations and required-field checks"]
  Fields --> Duplicates["Scoped duplicate signals"]
  Math --> Gate["Review and approval controls"]
  Duplicates --> Gate
```

Missing information remains null; model confidence is not independently measured accuracy. Line math tolerance is 0.02 and aggregate tolerance 0.05. Duplicate detection uses file hash, normalized business identity and same-vendor/exact-total/date-window signals; it is not a claim of fraud detection. [Validation](../../backend/app/services/validation.py) · [Duplicates](../../backend/app/services/duplicate.py). Hosted live extraction is disabled; the sample path sends no Gemini request.

## 5. Deployment boundaries

```mermaid
flowchart LR
  User["Browser"] --> Static["Cloudflare Pages: static SPA"]
  User --> Function["Cloudflare Pages Functions: /api/*"]
  Function --> Render["Render Free: one Uvicorn worker"]
  Render -->|"Pooled TLS runtime connection"| Neon[("Neon Free PostgreSQL")]
  Operator["Authorized explicit migration operator"] -->|"Direct TLS connection; not startup"| Neon
  CI["GitHub Actions: lint, tests, build"] -. "Reviewed manual release" .-> Render
  CI -. "Reviewed manual release" .-> Static
```

CI is not a deployment job. Production settings are manually controlled; backend exact runtime/Free-Singapore details were owner-confirmed, while asset identity and API behavior were independently checked. The runtime engine pool is 2 plus 1 overflow, with pre-ping, recycling and bounded connection timeout. No startup migration or reseed. [Engine](../../backend/app/db/session.py) · [Operations](../OPERATIONS-RUNBOOK.md).

## Interview trade-offs

| Decision | Benefit | Boundary to explain |
|---|---|---|
| Modular monolith | Fewer operating components and clear transaction boundaries | Not evidence of high-scale throughput |
| No original retention | Avoid ephemeral-disk dependence and raw-file retention | Later review requires reattachment; no durable source repository |
| Same-origin proxy | First-party cookies and explicit trusted upstream | Requires matching server secrets and strict allowed routes |
| One worker / bounded pool | Controlled free-tier resource demand | Limited concurrency; process-local quotas reset on restart |
| Deterministic checks beside AI | Reproducible financial controls | Does not verify business legitimacy, tax compliance or payment authorization |
| Human terminal decisions | Clear activity and consistent transitions | No multi-level approval/RBAC or payment execution |

Read source against the [interview guide](TECHNICAL-INTERVIEW-GUIDE.md). Diagrams describe implemented responsibilities; Mermaid structural checks do not establish rendered layout quality or formal security assurance.
