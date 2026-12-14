# Product writing and UX standards

## Step 10.6B application note

The implemented local candidate is documented in [the content remediation report](PRODUCT-CONTENT-REMEDIATION-REPORT.md). Use neutral Invoice options entry controls, authoritative capability descriptions, exact financial discrepancy values and an explicit distinction between estimated/sample scores and measured accuracy. Vendor remains the existing finance-facing entity label; original sample document wording is preserved. Existing machine CSV headers remain stable for accounting import compatibility. Technical fields remain only in optional diagnostics or engineering documentation. Layout repetition, tab keyboard behavior and four density/hierarchy recommendations remain explicit Step 10.6C work.

Step10.6A ? Proposed standard for owner review. No implementation has been changed. Applies to desktop, tablet, mobile, screen-reader text, notifications, downloads and operation-specific errors. Existing Stream Fold branding, design tokens and financial/business rules are preserved.

## Purpose and tone

Write for a person processing invoices, not for the engineer operating the service. Use calm, specific sentences and familiar verbs. Acknowledge uncertainty without blaming the user. Avoid claims about accuracy, security certification, automation, payment or persistence that the product cannot substantiate. Prefer one helpful sentence over a paragraph explaining the architecture. Do not use exclamation marks, forced reassurance or model/library names as evidence of quality.

The immediate task determines hierarchy: invoice identity and status, exception and amount, correction, decision, then supporting detail. Keep exact money, currency, dates, source availability and decision consequences visible. Prefer sentence case for headings/buttons/statuses while keeping proper nouns, invoice identifiers and ISO currency values intact. Keep existing accessible focus styles, semantic colors and label associations.

## Reusable patterns

| Surface | Standard | Actual before | Proposed after |
|---|---|---|---|
| Page heading | Name the task or content | Invoice History & Queue | Invoices |
| Sign-in description | Promise only currently available capability | Gemini extraction queue | Sign in to your account. Live processing is unavailable in this hosted demo. |
| Primary button | Verb plus object when needed | Update Password & Rotate Tokens | Change password |
| Demo entry | One mode label plus concise consequence | Public Demo Sandbox / Synthetic Data / Browser-isolated edits | Demo mode. Sample invoices; changes stay in this tab. |
| Sample action | Emphasize what happens, not test machinery | Or Try Public Demo Synthetic Fixtures (No Auth Needed) | Try a sample invoice |
| Sample result | Explicitly identify example output | Structured JSON completed via demo/model/version | Sample invoice ready for review |
| Live result | Describe extracted task result | Gemini Pydantic JSON schema extraction | Invoice details ready for review |
| Error title | Failed task, not internal code | TOTAL_MISMATCH | Invoice total does not match |
| Error body | What happened, consequence, next step | subtotal_amount + tax_amount - discount_amount does not equal total_amount | Calculated total USD1,390.00; invoice total USD1,440.00. Review the USD50.00 difference before approving. |
| Success toast | Confirm the requested effect | Demo sandbox corrections saved | Changes saved in demo mode |
| Empty state | State absence and an available next step | Upload your first PDF? Gemini extraction | No invoices yet. Live processing is unavailable here. Explore sample invoices. |
| Loading | Explain present progress without a false time promise | free-tier API or serverless database? a few seconds | Loading your workspace. This demo may take up to a minute. |
| Profile security | Explain consequences | increments token_version? HTTP401 | Changing your password signs out other devices. You stay signed in here. |
| Document privacy | Keep limitation and next action | zero-storage privacy and free-tier memory constraints | Original file unavailable. Attach a copy for comparison; it stays in this browser and is not uploaded. |
| Approval | State lock and payment boundary | permanently locks edits (409 Conflict) | Approved invoices cannot be edited. Approval does not send a payment. |
| Demo reset | State scope before confirming | sessionStorage? seeded data | Remove your changes in this tab and restore the sample invoices. Account data will not change. |
| Export | Describe content and scope | Private Workspace Stream | Your invoices ? Summary / Line items |

## Product vocabulary

| Preferred product wording | Discouraged main-UI term | Boundary |
|---|---|---|
| Sample invoice | synthetic fixture, seeded record | Retain synthetic/non-confidential disclosure in privacy/help where material. |
| Demo mode | Public Demo Sandbox | Internal sandbox identifiers remain unchanged. |
| Try a sample | deterministic replay | Never imply a real model request occurred. |
| Activity / Activity history | audit ledger, compliance ledger | Audit is acceptable in advanced finance documentation; no certification implication. |
| Your workspace | authenticated isolated persistent workspace | Do not imply multi-user organization features. |
| Invoice details | extracted metadata | Extraction detail can remain in optional help. |
| Supplier | vendor in some screens, counterparty in others | Pick one display term consistently; keep backend vendor names and APIs intact. |
| Invoice total | grand total / aggregate total / total_amount | Use Invoice total throughout the UI; maintain fields and calculations. |
| Due date | due_date=null, payment date | Due date is when payment is expected; it is not proof of an actual payment. |
| Not provided | null, omitted nullable field |0.00 remains a real numeric value. Blank optional fields are not automatically blockers. |
| Needs review | needs_review | Status label only; no enum rename. |
| Checks passed | Math Passed, deterministic validation passed | Passing checks does not mean approved or correct in every respect. |
| Processing failed | failed, extraction exception | Distinguish processing failure from financial discrepancy. |
| Possible duplicate | hash/normalized-key duplicate signal | Show what matched and require existing explicit review controls. |
| Approved invoice total | Approved Spend | Never label it Paid or cash spent. Preserve currency/date scope. |
| Change password | rotate Argon2id/tokens | Keep implementation details in technical documentation. |
| Sign in again | refresh token expired, JWT invalid | Preserve session revocation and safe recovery. |
| Original file unavailable |501, persisted_original_file=false | Keep the no-retention disclosure. |
| File check | magic bytes/pypdf/container gate | Keep supported types,5 MB and5-page limits. |
| Technical details | Raw AI JSON as a primary tab | Optional support access only when useful and authorized. |
| Support reference | exception/code as a prominent headline | Keep structured codes and request IDs internally. |
| Calculated / Invoice / Difference | expected/actual/delta with raw field keys | Include exact amounts, signs and currency and meaningful line numbers. |

## Capability and mode messaging

Use existing authoritative backend capability data. Distinguish pending, explicitly disabled, enabled/ready and failed/unavailable checks. Unknown capability must not create a live-processing promise or actionable live upload. Authentication screens, empty states, top navigation, upload cards, progress, retry buttons and mobile navigation must follow the same policy. Do not add hardcoded deployment flags to solve copy inconsistency.

Hosted default: one persistent Demo mode indicator, a clear sample entry, no Sign in to upload live promise. An account starts empty and cannot intake live invoices on this hosted deployment; say so before sign-up. Private-to-demo transitions must disclose sign-out and handle unsaved work. Do not silently switch financial context. Local live workflow remains supported when explicitly enabled. It can say Extract invoice details; it must retain genuine outage, timeout and rate-limit feedback.

Provider name, model and schema version are not ordinary progress messages. When Gemini data-handling terms matter, keep the provider disclosure in an accessible privacy notice before an actual live submission. Never replace it with an unsupported no-retention claim about the provider. Demo progress/result should say sample, not AI generated. Confidence is uncalibrated provider-reported metadata or illustrative fixture data; no accuracy percentage, guarantee or business KPI can be inferred.

## Financial and decision standards

- Preserve authoritative Decimal math, tolerances, required fields, date bounds and currency isolation. Never silently coerce missing fields to zero or combine currencies without conversion support.
- Show one primary discrepancy with a concise amount comparison and field-navigation action. Field messages should be short; the calculation breakdown can be expanded. Do not hide blockers to reduce visual density.
- A duplicate warning explains matching facts. Keep explicit duplicate confirmation and recorded reason. A rejection reason stays required. Approval/rejection locks stay explicit.
- The same word must mean the same state in lists, review, charts, history, toasts and CSV UI. Approved, paid and exported are different concepts; only implemented states may be shown.
- Display precision compactly only where it preserves meaning. Keep exact editable values and spreadsheet exports. Four-decimal unit rates/quantities may be necessary; do not change their stored precision.
- Activity should identify the actor, action, invoice, timestamp and changed business fields. Preserve stored append-only events; render old/unknown metadata with safe labels instead of rewriting history. A timezone remains available, even if the default display is localized.
- Keep export filters, layout, number of records and currency information visible. Do not rename contractual CSV columns as a casual copy change.

## Error, loading and recovery standards

Every error answers what failed, what the user should understand and what they can do next. Map known codes and field paths in one presentation layer. Unknown cases receive an operation-specific safe fallback and a diagnostic reference only where actionable. Do not display raw exceptions, HTTP labels, database errors or schema objects. Avoid promising that a write did not occur when its outcome is ambiguous; use existing reconciliation before offering retry.

Read requests may retry within existing bounded behavior. Writes need an in-flight guard and safe result reconciliation. Loading feedback must not continually restart a timer, issue uncontrolled polling or promise a few seconds during a measured40-plus-second wake. Keep previously loaded data visible when safe. Recovery email unavailable is not an email-sent success; explain the limitation before wasting an email entry where possible.

## Accessibility and visual hierarchy

Keep visible field labels and specific validation associations. Aria-labels should describe user actions, not internal states. Controls with tab semantics need the complete keyboard/focus/panel pattern. Use text and icons with color, never color alone. Tooltip information cannot be the only way to understand a blocking issue or irreversible consequence. Dialogs need sensible initial focus, focus containment, Escape behavior and focus return.

Reduce repeated headings, badges and explanatory cards before removing essential controls. Preserve existing components/tokens and test390px/360px views. Test sticky controls against actual content visibility. These standards do not prescribe an unsolicited redesign or a new design system.

## Review checklist

For every changed surface, check business meaning, supported capability, demo/private scope, financial precision, accessible labels, error action, unknown state and privacy consequence. Review English copy in context with accounting/product judgment. Tests should assert outcomes and required disclosures, preserve underlying code/enum assertions internally, and avoid preserving an obsolete developer phrase merely because an older text assertion expects it.

## Verified interaction standards — Step 10.6C

- Keep one persistent workspace indicator in the shell, with a concise mobile version. Repeat the scope only where a contextual action could change workspace or affect a user's data.
- Route workspace-changing actions through the same unsaved-work confirmation as navigation. Cancel preserves draft and account, returns focus to the trigger, and performs no sign-out. Confirm runs once and enters a predictable dashboard context, never a stale invoice.
- Tab interfaces use linked tab/panel IDs, selected state, one roving tab stop, arrow wrap and Home/End. Use one visible tablist per context; preserve desktop document/data split layout and mobile focus order.
- Progressive calculation details may hide repeated explanation, never financial discrepancies, missing required data, important totals or approval restrictions.
- Read-only quantity/rate display may trim insignificant zeros using decimal strings. Editable precision and all financial calculations remain unchanged. Never ellipsize a financially important total.
- A pending-work queue is not the same as a flagged-exception KPI. Label both honestly and preserve date scope on their destinations.

Verified locally in the [C report](PRODUCT-UX-REMEDIATION-REPORT.md). These standards preserve the established brand and do not mandate a new design system or visual redesign.
