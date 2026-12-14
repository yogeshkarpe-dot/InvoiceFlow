# Five-minute client demonstration

Purpose: demonstrate a completed independent portfolio product, then discover a client's requirements. This is not a pitch for an already certified financial service. [Live demo](https://invoiceflow-b6x.pages.dev).

## Guided flow

| Time | Show and do | Explain / ask |
|---|---|---|
| 0:00–0:40 | Dashboard, pending review and attention items. | “These are fictional records. Live AI is off here. Where does invoice review begin in your team?” |
| 0:40–1:20 | Needs attention → discrepancy and possible duplicate. Preserve existing filters when returning. | “The indicator opens its corresponding records. Which issues must stop approval, and which require an explanation?” |
| 1:20–2:00 | Invoice options → Clean USD Invoice → Sample ready for review → Review Invoice. | “This is prepared sample processing, not live inference. Local live extraction was verified separately.” Compare source, vendor and line items. |
| 2:00–2:50 | In that newly created browser-local sample, set total 999.00 → save → inspect calculated 1540.00 / difference 541.00 → restore 1540.00. | Explain that human correction and financial checks remain independent of AI estimates. Ask about taxes, discounts and rounding rules. |
| 2:50–3:35 | Open approval confirmation; confirm only in the visitor-local sample. Show rejection on a different visitor-local sample if useful. | Approval records a decision, not a payment. Terminal records lock; rejection requires a reason. No existing private or shared financial record should be changed. |
| 3:35–4:15 | Activity history, invoice list filters and CSV menu. | “What information must your accountant receive? Which actions need a durable record?” |
| 4:15–5:00 | Brief mobile view, then return to dashboard. | Summarize implemented scope and disclose gaps; agree on discovery rather than promise a ready commercial deployment. |

If mutations are not appropriate for a meeting, open and cancel dialogs and use the supplied screenshots to discuss completed behavior. The portfolio preparation itself did not execute decisions. For any recording/demo, stay signed out and use only the public visitor-local sample workflow. Never use the private verification account or real invoices.

## Discovery questions

1. How do invoices arrive, in which formats/languages and at what monthly volume?
2. Which entities, currencies, tax jurisdictions and rounding rules apply?
3. What currently identifies a duplicate, and who can override one?
4. Who reviews, approves and substitutes for an absent approver? Are amount thresholds required?
5. Are purchase-order, receipt or contract matches needed? Those are not implemented matching features here.
6. Which accounting/ERP systems and export formats are required?
7. What are document retention, deletion, residency and access requirements?
8. What evidence must be retained for decisions, corrections and overrides?
9. What are recovery, backup, availability and peak-volume expectations?
10. What documents may an AI provider process, with what consent and regional restrictions?

## Customization opportunities versus current gaps

| Possible engagement | What v1.0.0 already demonstrates | What needs separate commercial work |
|---|---|---|
| Domain-specific invoice review | Fields, lines, checks, corrections | Client-specific schemas, tax/currency rules and acceptance datasets |
| Approval process | Explicit approve/reject and history | Roles, delegations, multiple approval levels and separation of duties |
| Accounting handoff | Summary/line-item CSV | Confirmed integration API, mapping, reconciliation and retry requirements |
| Document intake | Local optional Gemini adapter; public samples | Approved privacy terms, durable budgets, audience controls and live hosting capacity |
| Operational use | Manual releases and rollback | Reliable email recovery, tested backups/restores, retention, monitoring and support commitments |

## Suggested paid-engagement next steps

Offer a bounded discovery session and process map, then a written scope with exclusions and acceptance criteria. Use approved anonymized or fictional examples first. Follow with a small technical proof of fit for the highest-risk integration, privacy or calculation requirement. Estimate implementation and infrastructure only after those findings; agree on handover and support separately. No rates, savings, delivery deadline or compliance certification are invented by this package.

State the current limits directly: hosted live extraction off; no durable originals/default recovery email; free-tier cold starts and limited capacity; process-local quotas; unverified backup restore; mitigated unresolved pytest advisory; no comprehensive WCAG or regulatory certification. Source visibility does not grant a license: licensing remains an owner decision. See [case study](CASE-STUDY.md) and [technical discussion](ARCHITECTURE-OVERVIEW.md).
