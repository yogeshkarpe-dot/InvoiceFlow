# InvoiceFlow AI v1.0.0

**Prepared release notes — not published.** Approved application: `ae46dd0cae9e90020e840f5922b3636f01933bfd` (`release/portfolio-v1-ux`). Final documentation-inclusive release commit/tag remains subject to approval and matching CI.

InvoiceFlow is an AI-assisted accounts payable workspace for reviewing invoices, finding discrepancies and recording approval decisions.

## Highlights

- Review invoice information and line items alongside a document, correct details and inspect financial checks.
- Identify possible duplicates and make explicit approval/rejection decisions with activity history.
- Follow currency-aware dashboard indicators into filtered invoices and export summary or line-item CSV.
- Explore fictional samples without registration or AI credentials; use authenticated private workspaces separately.
- Use a responsive interface with clearer product language, capability-aware controls and keyboard-operated review tabs.

[Try the live demo](https://invoiceflow-b6x.pages.dev). Choose **Invoice options** and a sample invoice. Demo changes stay in your browser tab; **Reset Demo** restores the baseline.

## Verification

Recorded release results: 158 backend tests passed with one intentional live-provider skip, 153 frontend tests passed and eight local browser groups passed. [Exact-head GitHub CI](https://github.com/yogeshkarpe-dot/InvoiceFlow/actions/runs/49148136234) passed all three required jobs. Production verification passed 14 public and 16 authenticated groups with unchanged financial fingerprints and completed session cleanup. See [production acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) for evidence and provenance.

## Hosted-demo boundaries

Live AI extraction is deliberately disabled, including after sign-in. Samples contain fictional data and use prepared results; real Gemini extraction was separately verified locally. Do not submit confidential invoices. Original uploads are not retained, default recovery email is unavailable and free-tier backend cold starts are expected. The accepted pytest test-tool advisory remains mitigated, not resolved. This release does not claim enterprise readiness or comprehensive accessibility certification.

[Local setup](../README.md#local-setup) · [Documentation](README.md) · [Security review](SECURITY-REVIEW.md) · [Operations](OPERATIONS-RUNBOOK.md) · [Full changelog](../CHANGELOG.md)
