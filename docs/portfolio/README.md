# InvoiceFlow AI portfolio and presentation package

Prepared for **Yogesh Karpe**, independent developer. Application development and release closure remain complete; this package is presentation material only. Nothing has been committed, posted to a profile, recorded or externally published by this task.

**Sources of truth:** [published v1.0.0](https://github.com/yogeshkarpe-dot/InvoiceFlow/releases/tag/v1.0.0), tagged repository 2b64f3b3bde4975f7780c6d529171981549e20ed; application ae46dd0cae9e90020e840f5922b3636f01933bfd. The tagged repository contains later documentation with equivalent application/configuration trees. Prepared “not published” wording in historical checked-in notes is superseded by the verified release; no release history is rewritten here.

[Live demo](https://invoiceflow-b6x.pages.dev) · [Repository](https://github.com/yogeshkarpe-dot/InvoiceFlow).

## Documents and intended use

| Asset | Audience | How to use |
|---|---|---|
| [Case study](CASE-STUDY.md) | Business decision-makers, recruiters | Lead with workflow value; technical section and sourced outcomes follow |
| [85-second video script](DEMO-VIDEO-SCRIPT.md) | Portfolio video viewers | Record actual signed-out sample workflow; narration/captions/timing supplied |
| [Architecture overview](ARCHITECTURE-OVERVIEW.md) | Developers, technical clients | Five compact Mermaid diagrams with source references and trade-offs |
| [Profile copy](PROFILE-CONTENT.md) | Upwork, website, LinkedIn, resume | Review and adapt drafts manually; no fabricated client results or claims |
| [Technical interview guide](TECHNICAL-INTERVIEW-GUIDE.md) | Yogesh, interviewers | 60-second introduction, five-minute walkthrough, 25 source-linked questions/answers |
| [Client demo guide](CLIENT-DEMO-GUIDE.md) | Prospective clients | Five-minute demonstration, discovery questions, scope gaps and next steps |
| [Screenshot provenance](assets/ASSET-MANIFEST.json) | Asset reviewers | Eight unedited PNGs, source locations and SHA-256 hashes |
| [Local verification](VERIFICATION.json) | Package reviewer | Link/hash/scope/known-secret checks; not a new application acceptance test |

## Curated gallery

Eight real screenshots of fictional data; none has been generated, composited, cropped or retouched. Desktop 1440×900; mobile 390×844. The first two are approved production acceptance captures. The six archived Step 11 captures were restored byte-for-byte; they used GET/HEAD only and opened/cancelled dialogs without confirming decisions. No additional captures were made during this resumption.

| Image | Presentation purpose |
|---|---|
| [01 Dashboard](assets/01-invoice-dashboard.png) | Overview, currency scope, pending review and attention |
| [02 Invoice list](assets/02-invoices-requiring-attention.png) | Financial issue and possible duplicate in corresponding attention destination |
| [03 Sample selection](assets/03-sample-invoice-selection.png) | Fictional scenarios and honest no-live-processing disclosure |
| [04 Review](assets/04-invoice-review.png) | Document and captured invoice details |
| [05 Discrepancy](assets/05-financial-discrepancy.png) | Entered 1,440.00 versus calculated 1,390.00; difference 50.00 USD |
| [06 Decision](assets/06-approval-decision.png) | Approval confirmation and explicit no-payment consequence; rejection path is covered by the guides and existing acceptance evidence |
| [07 Activity](assets/07-activity-history.png) | Human-readable invoice events and possible-duplicate event |
| [08 Mobile](assets/08-mobile-document-review.png) | Responsive document panel and navigation |

![Invoice dashboard](assets/01-invoice-dashboard.png)

![Source review](assets/04-invoice-review.png)

The sample picker results and existing seeded invoices are different fixtures: Cascade's picker sample total is 1,011.50 EUR while the seeded reviewed invoice is 960.00 EUR. Do not edit a video to imply those are a single continuous unchanged extraction result. The screenshot set is a gallery of scenarios, not one chronological processing session. Approval and rejection are both implemented; no new rejection still is required to prove behavior already covered by [production acceptance](../PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md).

## Claim and evidence boundaries

- Say “independently developed portfolio product,” never “delivered for a paying customer.”
- Hosted sample processing is prepared fictional output; live Gemini is disabled, including after login. Local live extraction was separately verified with fictional documents.
- Recorded counts are 158 backend passes / 1 intentional skip, 153 frontend passes, 8 local browser groups, 14 public and 16 authenticated production groups. These are reused release evidence, not fresh runs for this package.
- All 61 findings were reconciled and 127 content occurrences accounted for; this is not comprehensive accessibility or enterprise certification.
- Performance figures retain their original bfe43db revision, sample size and measurement limits. No time savings, adoption, financial benefit or measured extraction accuracy is invented.
- Original files are discarded, recovery delivery unavailable and free-tier cold starts/capacity limits expected. The pytest advisory is mitigated, not resolved. Backup restore, Figma equivalence and comprehensive WCAG conformance were not established.
- Licensing terms have not changed. Source visibility is not a grant of open-source reuse rights.

Technical evidence: [architecture](../ARCHITECTURE.md), [local setup/testing](../TESTING.md), [AI verification](../INTEGRATION-TEST-REPORT.md), [security review](../SECURITY-REVIEW.md), [performance](../PERFORMANCE-REPORT.md), [release acceptance](../PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md). Release publication and closure were independently verified before this presentation task; archived closure checkpoints were not restored into the working tree.

## Remaining manual work

1. Rehearse the video in a fresh signed-out tab using only fictional visitor-local samples; confirm labels and amounts before recording.
2. Record real footage and narration with an available free recorder; add accurate captions and review the export for private information.
3. Review profile copy for each destination's length limits and your preferred voice; publish only when you choose.
4. If you want this package in GitHub, review its isolated branch and separately authorize a documentation commit/push. No release tag or production deployment needs to change.
