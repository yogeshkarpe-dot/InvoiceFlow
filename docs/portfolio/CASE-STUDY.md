# InvoiceFlow AI: from invoice intake to an accountable review decision

**Independent portfolio product by Yogesh Karpe.** Published v1.0.0; not a commission for a paying client. [Live demo](https://invoiceflow-b6x.pages.dev) · [Source](https://github.com/yogeshkarpe-dot/InvoiceFlow) · [Release](https://github.com/yogeshkarpe-dot/InvoiceFlow/releases/tag/v1.0.0).

## Product and audience

InvoiceFlow is an AI-assisted accounts payable workspace for reviewing invoice information, detecting discrepancies and recording decisions. It demonstrates a practical workflow for small-business owners, accountants, finance managers and accounts payable specialists who need visibility into what requires attention.

The design addresses familiar risks: retyping invoice fields, checking arithmetic manually, overlooking repeat bills, coordinating approvals through messages and reconstructing why a decision was made. These are the product's target problems, not claims from customer research or measured client outcomes.

## The workflow opportunity

An illustrative manual process is: receive a PDF by email, retype it into a spreadsheet, check amounts, search previous entries for duplicates, request approval and retain correspondence separately. Information and decisions become scattered.

InvoiceFlow's implemented alternative brings captured details, source comparison, financial checks and review actions together:

1. Select a fictional sample, or use a separately configured local upload.
2. Review captured vendor, invoice and line-item information.
3. Inspect missing information, arithmetic discrepancies and possible duplicates.
4. Correct details and revalidate before deciding.
5. Approve or reject explicitly, inspect activity and export CSV.

This is a demonstrated workflow improvement, not a measured reduction in processing time. Approval records a review decision; it does not initiate payment.

![Invoice overview](assets/01-invoice-dashboard.png)

## What was built

The responsive product includes dashboard statistics/charts, date/currency scope, invoice search/filter/sort/pagination, document review, header and line-item correction, deterministic checks, duplicate warnings, approval/rejection, activity history and summary/line-item CSV. Accounts have separate private workspaces and session restoration. The public demo works without registration or provider credentials.

The hosted experience uses fictional invoices and prepared sample results. Live AI extraction is intentionally disabled, including after registration. Real Google Gemini extraction was separately verified locally with non-confidential samples. These are different paths; the demo does not pretend to make live AI requests.

![Business-readable financial discrepancy](assets/05-financial-discrepancy.png)

## Product decisions

- Make attention actionable: the dashboard's attention count includes financial problems and possible duplicates, and links to the corresponding invoices without double-counting an invoice.
- Keep human judgment visible: checks passing does not imply approval. Decisions are explicit and terminal records are locked.
- Explain unavailable capabilities honestly: account creation does not promise hosted live processing, and unavailable recovery email does not produce an email-sent success message.
- Preserve context: demo changes stay in a visitor's tab; switching from private work to samples explains sign-out and protects genuine unsaved work.
- Present finances clearly: currency remains explicit, no exchange-rate conversion is implied, and estimated extraction confidence is not presented as measured accuracy.

## Technical view for developers and recruiters

The application is a two-unit modular monolith: React/TypeScript SPA and FastAPI service. Cloudflare Pages serves static assets; its same-origin Function forwards permitted API requests to Render. Neon PostgreSQL stores structured records and activity. Gemini is a backend-only optional adapter. [Architecture presentation](ARCHITECTURE-OVERVIEW.md).

Important challenges included maintaining refresh-cookie/CSRF behavior across hosting providers, protecting owner-scoped queries, separating financial truth from probabilistic extraction, handling duplicate signals and concurrent decisions transactionally, and accommodating free-tier wake-up delays. The implementation uses in-memory access tokens, rotating refresh sessions, database ownership constraints, Decimal arithmetic, row locking and stale-update checks. It avoids retaining original upload bytes; local references must be reattached after browser memory is lost.

Tests isolate the provider transport while exercising real API, persistence and financial workflows. Live-provider verification is separately opt-in. Releases were reviewed and CI-gated before manual production deployment; both rollback branches remain available. This approach trades infrastructure complexity for limited free-tier capacity, cold starts and process-local usage limits.

## Verified outcomes, not business estimates

| Evidence | Recorded result |
|---|---|
| Local backend/frontend | 158 backend passed, 1 intentional live-provider skip; 153 frontend passed |
| Local browser integration | 8 grouped tests passed |
| Production acceptance | 14 public and 16 authenticated verification groups passed |
| Product maturity work | 61 audit findings reconciled; 127 content occurrences dispositioned |
| Financial integrity at acceptance | Eight financial fingerprints unchanged; verification sessions/reset tokens cleaned up |
| Final release CI | All three required jobs passed on tagged commit 2b64f3b3bde4975f7780c6d529171981549e20ed |

These are recorded engineering results, not newly rerun tests or proof of customer adoption. The deployed application is ae46dd0; tagged v1.0.0 includes later documentation with identical application trees. [Final CI](https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/49232841152) · [Acceptance](../PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) · [Local remediation evidence](../PRODUCT-UX-REMEDIATION-REPORT.md).

Historical warm API samples on the earlier bfe43db release recorded dashboard median 152 ms with n=5 and zero errors over 20 measured warm requests. This small, unthrottled sample is not a v1.0.0 performance guarantee. The observed 42.922-second cold start illustrates the hosting trade-off; controlled approximately 43-second recovery was separately tested. [Measurement limitations](../PERFORMANCE-REPORT.md).

## Boundaries and commercial opportunities

Hosted live extraction is off; use fictional/non-confidential data. Durable original documents and default recovery email are unavailable. Free-tier capacity, process-local quotas and unverified backup restoration limit operational guarantees. The accepted pytest development-tool advisory remains mitigated, not resolved. Direct Figma comparison and comprehensive WCAG conformance were not established. No regulatory compliance, extraction accuracy, enterprise readiness or availability certification is claimed.

Commercial follow-on work would begin with discovery, not an assumption that this demo can hold valuable client data. Priorities could include document retention/access policies, recovery delivery, tested backup restoration, durable usage budgets, role-based approval requirements and accounting-system exports. Each needs separate requirements, security, cost and acceptance review. No such enhancement is part of v1.0.0 or promised here.

Explore the [live samples](https://invoiceflow-b6x.pages.dev), then review the [client demonstration guide](CLIENT-DEMO-GUIDE.md) to discuss a specific invoice workflow.
