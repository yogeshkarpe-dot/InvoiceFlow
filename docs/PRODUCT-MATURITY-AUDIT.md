# Product maturity audit â€” Step 10.6A

## Latest local milestone — Step 10.6C (2026-12-13)

**Local UX refinement complete; GO for owner review of Step 10.6D. Step 10.6D has not started and final release closure remains paused.** No commit, push, deployment, production write or real Gemini request occurred. Prior owner and Step 10.6B changes remain uncommitted and preserved.

- UX-018, UX-033, UX-063 and UX-060 are resolved and verified: persistent workspace identity, guarded sample-context switching, removal of the unused public chooser, and linked keyboard-accessible review tabs.
- All 61 original confirmed findings have final resolved dispositions. UX-024 is adopted selectively without a table rewrite; UX-042/061/062 are implemented with financial precision and controls preserved. All 127 B content dispositions remain accounted for.
- Backend: 158 passed, one intentional live skip; frontend: 153 passed; eight grouped browser tests passed. TypeScript, ESLint, Ruff, production build and whitespace checks pass. 37 captured states and 78 responsive/capability checks pass; controlled 43-second recovery uses one request. Known-secret scan passes; local QA sessions revoked.
- No backend source/schema/dependency/hosting change in C. Production remains at its prior approved release; no local candidate is claimed deployed. Future publication requires separate authorization and fresh exact-SHA CI for the combined B/C candidate.
- Figma access unavailable; existing specifications/tokens/screenshots used. No pixel-equivalence or comprehensive WCAG claim.

See the [UX remediation report](PRODUCT-UX-REMEDIATION-REPORT.md), [complete finding ledger](qa/step10.6c/finding-status.md), [file inventory](qa/step10.6c/changed-files.md) and [evidence](qa/step10.6c/). Historical entries below apply to their stated milestones.


## Step 10.6B implementation status (2026-12-13)

This historical audit is preserved. The local remediation candidate resolves and verifies all six High findings: 57 of 61 confirmed findings resolved, three partial, one deferred. Four additional design recommendations remain deferred. See the [remediation report](PRODUCT-CONTENT-REMEDIATION-REPORT.md) and [finding-level ledger](qa/step10.6b/finding-status.md). No commit, push, deployment or production data change occurred. Final release closure remains paused; Step 10.6C has not started.

2026-12-13 Â· Analysis and planning only. **Final release closure is paused for owner review. Commercial-product readiness is NO-GO pending remediation and acceptance.** Prior technical portfolio verification remains valid within its documented scope; it does not establish the commercial product experience requested here. No application source, financial rules, APIs, infrastructure or production records were changed.

## Executive assessment

Audited **10 customer routes** including the not-found route, plus shared controls and interaction states. Captured **37 screenshots/states** in two browser walkthroughs. Reviewed both anonymous and authenticated local-fixture flows, enabled extraction through a deterministic local provider, and the deployed anonymous sign-in/sample entry. Identified **61 confirmed issues** â€” 6 High, 47 Medium and 8 Low â€” plus **4 separate design recommendations**. No Critical issue and no new credential disclosure was demonstrated. Observable copy, behavior and hierarchy are assessed; no inference about AI or human authorship is made. Priority groups across all65 entries are P0=6, P1=47 and P2=12; four P2 entries are recommendations rather than confirmed defects.

The strongest problems are inaccurate hosted intake promises, a misleading route behind the flagged-invoice KPI, and widespread presentation of internal state as product content. Screens contain useful finance workflows, but users repeatedly have to decode implementation details before acting. A professionally designed AP tool should emphasize exception resolution and review decisions, while presenting demo and privacy restrictions clearly and once where relevant.

Most serious examples are Sign In to Upload Live on a site with live extraction disabled; authentication copy promising a Gemini extraction queue although processing is synchronous and hosted intake is off; an empty private workspace inviting an unsupported upload; and a Flagged Issues count2 whose destination returns only1 invoice and excludes the possible duplicate. These are verified workflow/content defects, not speculative opinions about visual taste.

## Target accounts-payable experience

These are design hypotheses grounded in the implemented invoice workflow, not interviews or validated customer research.

| Persona | Business goal and daily task | Technical knowledge | Information that matters |
|---|---|---|---|
| AP specialist/bookkeeper | Receive invoices, correct extracted details, resolve exceptions and prepare an accurate ledger | Comfortable with invoices and spreadsheets; no software implementation knowledge assumed | Supplier, invoice number/date, due date, amount/currency, missing fields, duplicate evidence, action required |
| Finance manager | Review approvals and exceptions, understand approved obligations and oversee processing | Finance specialist; no need to understand JWT, ORM or storage APIs | Pending decisions, monetary exposure by currency, reviewer/reason/history, clear distinction between approved and paid |
| Accountant | Inspect classification-ready invoice detail, trace corrections and export usable records | Understands accounting terminology and spreadsheet imports | Exact decimals, original versus corrected values, tax/subtotal/total reconciliation, currency, export scope and field meanings |
| Small-business owner | Understand what needs attention and make a decision quickly | Variable bookkeeping and technology experience | Plain issue explanations, clear consequences, confidence that changes were saved, transparent demo limitations |

The core journey is understand the product â†’ choose a sample or supported intake â†’ review invoice details against the document â†’ understand and correct exceptions â†’ recheck â†’ approve/reject â†’ inspect activity â†’ export. Existing approvals record a review decision; they do not pay the invoice. The app has individual user workspaces, not implemented multi-person approval routing. Do not imply shared-team roles, payments, supplier portals, purchase-order matching or accounting integrations that do not exist.

Primary content should answer what the invoice is, what needs attention and what action is available. Contextual help may explain why a calculation or duplicate check matters, what happens to the source file, currency scope and irreversible decisions. Library names, token details, field identifiers, schema representations, hosting explanations and internal error codes belong in developer documentation or optional support diagnostics. Security/privacy consequences remain visible in plain language.

Use a calm, concise and specific tone. Prefer Invoice details, Check amounts, Possible duplicate, Activity and Export invoices. Use invoice number, supplier/vendor, subtotal, tax, discount, due date and approval in their normal accounting sense. Retain exact figures and currency codes. Use one consistent supplier/vendor term across the product; this audit recommends Supplier while preserving existing backend vendor identifiers.

## Scope, environment and access

Current application source was read without modification. Local production build at http://localhost:4174 used the isolated fixture API at http://127.0.0.1:8001 and existing local PostgreSQL invoiceflow_step8_e2e. Created one clearly synthetic local audit account and one local fixture invoice. The fixture provider exercises existing extraction code without calling Gemini. Production inspection was anonymous/read-only at https://invoiceflow-b6x.pages.dev. No production account, invoice, session reset or infrastructure change was made.

Reviewed source routes, settings, shared shells, dialogs, toasts, tooltips, API clients/error mappings, backend validation text and audit formatting. References were FIGMA-HANDOFF.md, FRONTEND_SPEC.md, SCREEN-INVENTORY.md, design tokens, prior screenshots and current browser captures. Direct Figma canvas access was already unavailable and was not asserted as restored. Attached examples in the request were treated as reported concerns; this audit independently confirms the source and newly captured UI. Authenticated hosted disabled-state evidence is reused from Step10.5B and the current shared source, not a new production login. No pixel-perfect claim.

Initial local API started before PostgreSQL was awake and recovered once the existing isolated cluster was started. Two screenshot attempts failed due to audit selectors, not proven product defects: Reject... was initially sought as Reject Invoice, and Clear Reference was sought after a full reload had already discarded the local file. Rejection was recaptured with the actual button label. The private privacy card is source-reviewed with prior production visual-reference evidence. These failures are recorded in coverage.json and are not counted as defects.

## Route and interaction coverage

| Route or surface | Evidence and findings |
|---|---|
| / demo entry/dashboard | Local desktop/mobile screenshots, deployed anonymous visit, KPI/filter source and read-only fixture API. Financial scope and count-to-destination mismatch reviewed. |
| /invoices | Search/no-results, status and advanced filters, sorting/pagination/export, deletion source and CSV dialog. Existing eight-row fixture does not exercise browser multi-page clicking; paging logic/API evidence reused. |
| /invoices/:id | Desktop/mobile fields/PDF, raw JSON, activity, mismatch/duplicate states, approval/rejection dialogs, line editing/validation/toast source and existing local fixture extraction. |
| /audit | Chronological records, filters, event/actor display, changed fields and metadata fallbacks. |
| /login | Local/deployed screenshots, empty-form validation and successful local sign-in. |
| /register | Local screenshot and source; local fixture account creation via supported API. No production signup. |
| /forgot-password | Local form/source plus known production unavailable behavior; no production recovery email requested. |
| /reset-password | Missing/invalid link and clearly noncredential illustrative link states, no real reset submitted. |
| /settings/profile | Authenticated local screenshot, profile/save/password/session actions and notifications source-reviewed. No password change needed for this audit. |
| Not-found route | Local screenshot and fallback copy. Development-only component showcase excluded from customer-route count. |
| Upload/sample/progress/result | Sample cards and replay, local file validation, enabled fixture upload/progress/result, hosted disabled source and prior capture. |
| Confirmations/reset/errors | Approval/rejection/export/reset demo captured. Loading and DB error deliberately intercepted in the local browser. Session expiry, unsaved navigation, conflict and provider failure source-reviewed with prior regression evidence. |
| Navigation/accessibility | Desktop/mobile layout captures, labelled controls and shared tooltip/source inspection; tab implementation lacks the expected arrow-key/roving-focus implementation. A local ArrowRight probe kept focus on Extracted Fields & Math instead of advancing to the next tab; tab-keyboard.json records the result. Full assistive-technology testing remains outstanding. |

All requested interactions were either walked through or explicitly source-reviewed. The audit does not claim every combinatorial state or mutation was rerun. See coverage.json, coverage-extra.json and the detailed issue evidence below.

## Financial domain assessment

Retain the existing Decimal calculations, validation tolerances, currency isolation, explicit duplicate review, required rejection reasons, immutability and append-only history. No calculation error was established in this audit. Present calculated amount, invoice amount and difference with currency; translate field identifiers and line references without changing schema or error codes. Never replace an omitted tax or total with0.00. Label missing optional information distinctly from an approval blocker.

Approved Spend currently means approved invoice value, not cash paid. Use Approved invoice total and retain currency/date context. AI confidence is a provider-reported or fixture value, not evidence of accounting accuracy. Average confidence should not be a leading finance KPI. Approval confirmation must continue to say it does not send a payment. Duplicate guidance should show matching invoice facts and preserve explicit justification. Existing export snake_case headers may have integration consumers; label the UI clearly and treat changes to exported column names as a separate compatibility decision.

## Confirmed issues and recommendations

The catalog is the counting authority. Each entry contains exact source evidence and a proposed implementation/test boundary. High severity here describes customer trust or financial-workflow impact; it does not imply a security exploit.

| ID | Finding | Priority / severity | Classification | Source |
|---|---|---|---|---|
| UX-001 | Shared authentication layout promises unavailable hosted intake | P0 / High | Confirmed | [frontend/src/components/layout/AuthLayout.tsx:55](../frontend/src/components/layout/AuthLayout.tsx#L55) |
| UX-002 | Sign-in promises an extraction queue that does not exist | P0 / High | Confirmed | [frontend/src/pages/auth/LoginPage.tsx:104](../frontend/src/pages/auth/LoginPage.tsx#L104) |
| UX-003 | Registration promises Gemini processing | P0 / High | Confirmed | [frontend/src/pages/auth/RegisterPage.tsx:126](../frontend/src/pages/auth/RegisterPage.tsx#L126) |
| UX-004 | Public upload action points to disabled live workflow | P0 / High | Confirmed | [frontend/src/components/upload/FileDropzoneCard.tsx:287](../frontend/src/components/upload/FileDropzoneCard.tsx#L287) |
| UX-005 | Private empty states promise disabled invoice intake | P0 / High | Confirmed | [frontend/src/components/invoices/InvoiceManagementStates.tsx:97](../frontend/src/components/invoices/InvoiceManagementStates.tsx#L97) |
| UX-006 | Flagged-invoice KPI destination excludes duplicates | P0 / High | Confirmed | [frontend/src/components/dashboard/KpiCard.tsx:159](../frontend/src/components/dashboard/KpiCard.tsx#L159) |
| UX-007 | Security implementation advertised as selling points | P1 / Medium | Confirmed | [frontend/src/components/layout/AuthLayout.tsx:64](../frontend/src/components/layout/AuthLayout.tsx#L64) |
| UX-008 | Session TTL mechanics on sign-in | P1 / Medium | Confirmed | [frontend/src/pages/auth/LoginPage.tsx:184](../frontend/src/pages/auth/LoginPage.tsx#L184) |
| UX-009 | Recovery entry promises email before availability is known | P1 / Medium | Confirmed | [frontend/src/pages/auth/ForgotPasswordPage.tsx:133](../frontend/src/pages/auth/ForgotPasswordPage.tsx#L133) |
| UX-010 | Reset-link state exposes token storage details | P1 / Medium | Confirmed | [frontend/src/pages/auth/ResetPasswordPage.tsx:199](../frontend/src/pages/auth/ResetPasswordPage.tsx#L199) |
| UX-011 | Invalid-reset state uses implementation vocabulary | P1 / Medium | Confirmed | [frontend/src/pages/auth/ResetPasswordPage.tsx:166](../frontend/src/pages/auth/ResetPasswordPage.tsx#L166) |
| UX-012 | Account page reads like an identity record inspector | P1 / Medium | Confirmed | [frontend/src/pages/settings/ProfileSettingsPage.tsx:195](../frontend/src/pages/settings/ProfileSettingsPage.tsx#L195) |
| UX-013 | Password action advertises hashing and rotation | P1 / Medium | Confirmed | [frontend/src/components/settings/ChangePasswordCard.tsx:156](../frontend/src/components/settings/ChangePasswordCard.tsx#L156) |
| UX-014 | Password form exposes token_version and HTTP failures | P1 / Medium | Confirmed | [frontend/src/components/settings/ChangePasswordCard.tsx:305](../frontend/src/components/settings/ChangePasswordCard.tsx#L305) |
| UX-015 | Password submit label bundles a hidden implementation operation | P1 / Medium | Confirmed | [frontend/src/components/settings/ChangePasswordCard.tsx:348](../frontend/src/components/settings/ChangePasswordCard.tsx#L348) |
| UX-016 | Profile exposes access-token expiry | P2 / Low | Confirmed | [frontend/src/components/settings/ProfileDetailsCard.tsx:242](../frontend/src/components/settings/ProfileDetailsCard.tsx#L242) |
| UX-017 | Password and sign-out toasts use token terminology | P1 / Medium | Confirmed | [frontend/src/pages/settings/ProfileSettingsPage.tsx:166](../frontend/src/pages/settings/ProfileSettingsPage.tsx#L166) |
| UX-018 | Demo identity repeated as technical isolation badges | P1 / Medium | Confirmed | [frontend/src/components/layout/TopContextBar.tsx:129](../frontend/src/components/layout/TopContextBar.tsx#L129) |
| UX-019 | Sidebar advertises architecture instead of navigation | P2 / Low | Confirmed | [frontend/src/components/layout/SidebarNav.tsx:254](../frontend/src/components/layout/SidebarNav.tsx#L254) |
| UX-020 | Dashboard introduction written for implementers | P1 / Medium | Confirmed | [frontend/src/pages/DashboardPage.tsx:139](../frontend/src/pages/DashboardPage.tsx#L139) |
| UX-021 | AI confidence appears as an unqualified quality percentage | P1 / Medium | Confirmed | [frontend/src/pages/DashboardPage.tsx:149](../frontend/src/pages/DashboardPage.tsx#L149) |
| UX-022 | Approved spend can be interpreted as paid cash | P1 / Medium | Confirmed | [frontend/src/components/dashboard/KpiCard.tsx:148](../frontend/src/components/dashboard/KpiCard.tsx#L148) |
| UX-023 | Flagged-invoice explanation mixes unrelated terminal counts | P1 / Medium | Confirmed | [frontend/src/components/dashboard/KpiCard.tsx:109](../frontend/src/components/dashboard/KpiCard.tsx#L109) |
| UX-024 | Invoice-list prose and headings are redundant | P2 / Low | UX recommendation | [frontend/src/pages/InvoicesPage.tsx:178](../frontend/src/pages/InvoicesPage.tsx#L178) |
| UX-025 | List description uses seeded and authenticated workspace vocabulary | P1 / Medium | Confirmed | [frontend/src/pages/InvoicesPage.tsx:186](../frontend/src/pages/InvoicesPage.tsx#L186) |
| UX-026 | Sample selection heading overwhelms the choice | P1 / Medium | Confirmed | [frontend/src/components/upload/DemoSampleFixtureList.tsx:133](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L133) |
| UX-027 | Sample promise is expressed as database and API operations | P1 / Medium | Confirmed | [frontend/src/components/upload/DemoSampleFixtureList.tsx:137](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L137) |
| UX-028 | Missing due date shown as a code literal | P1 / Medium | Confirmed | [frontend/src/components/upload/DemoSampleFixtureList.tsx:22](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L22) |
| UX-029 | Sample discrepancy uses an internal error code | P1 / Medium | Confirmed | [frontend/src/components/upload/DemoSampleFixtureList.tsx:32](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L32) |
| UX-030 | Upload helper names parsers and magic bytes | P1 / Medium | Confirmed | [frontend/src/components/upload/FileDropzoneCard.tsx:142](../frontend/src/components/upload/FileDropzoneCard.tsx#L142) |
| UX-031 | Enabled upload sidebar documents the extraction implementation | P1 / Medium | Confirmed | [frontend/src/components/upload/DemoSampleFixtureList.tsx:81](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L81) |
| UX-032 | Capability-loading and capability-error messages are conflated | P1 / Medium | Confirmed | [frontend/src/components/upload/UploadSampleModal.tsx:136](../frontend/src/components/upload/UploadSampleModal.tsx#L136) |
| UX-033 | Trying a sample after sign-in requires a forced context transition | P1 / Medium | Confirmed | [frontend/src/components/upload/UploadSampleModal.tsx:138](../frontend/src/components/upload/UploadSampleModal.tsx#L138) |
| UX-034 | Progress labels expose provider classes, schema and prompt versions | P1 / Medium | Confirmed | [frontend/src/components/upload/ExtractionProgressPanel.tsx:180](../frontend/src/components/upload/ExtractionProgressPanel.tsx#L180) |
| UX-035 | Extraction result renders raw error codes | P1 / Medium | Confirmed | [frontend/src/components/upload/ExtractionProgressPanel.tsx:376](../frontend/src/components/upload/ExtractionProgressPanel.tsx#L376) |
| UX-036 | Generic extraction 503 still talks about provider configuration | P1 / Medium | Confirmed | [frontend/src/hooks/useInvoiceExtraction.ts:214](../frontend/src/hooks/useInvoiceExtraction.ts#L214) |
| UX-037 | Validation summary exposes uppercase codes | P1 / Medium | Confirmed | [frontend/src/components/review/ValidationIssuesPanel.tsx:64](../frontend/src/components/review/ValidationIssuesPanel.tsx#L64) |
| UX-038 | Validation messages leak snake_case financial fields | P1 / Medium | Confirmed | [frontend/src/components/review/LedgerInputField.tsx:131](../frontend/src/components/review/LedgerInputField.tsx#L131) |
| UX-039 | Missing values shown as null | P1 / Medium | Confirmed | [frontend/src/components/review/LedgerInputField.tsx:21](../frontend/src/components/review/LedgerInputField.tsx#L21) |
| UX-040 | Vendor section explains zero versus null instead of invoice details | P2 / Low | Confirmed | [frontend/src/components/review/ExtractedInfoForm.tsx:55](../frontend/src/components/review/ExtractedInfoForm.tsx#L55) |
| UX-041 | Financial helper exposes Decimal representation | P1 / Medium | Confirmed | [frontend/src/components/review/ExtractedInfoForm.tsx:215](../frontend/src/components/review/ExtractedInfoForm.tsx#L215) |
| UX-042 | Inline financial feedback repeats an entire technical formula | P2 / Low | UX recommendation | [frontend/src/components/review/ExtractedInfoForm.tsx:295](../frontend/src/components/review/ExtractedInfoForm.tsx#L295) |
| UX-043 | Source viewer privacy card describes infrastructure constraints | P1 / Medium | Confirmed | [frontend/src/components/review/InvoiceDocumentViewer.tsx:255](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L255) |
| UX-044 | Source viewer includes a permanent fingerprint footer | P2 / Low | Confirmed | [frontend/src/components/review/InvoiceDocumentViewer.tsx:450](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L450) |
| UX-045 | Raw extraction JSON is a primary review tab | P1 / Medium | Confirmed | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:83](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L83) |
| UX-046 | Approval dialog includes HTTP conflict implementation | P1 / Medium | Confirmed | [frontend/src/components/review/WorkflowDecisionModals.tsx:109](../frontend/src/components/review/WorkflowDecisionModals.tsx#L109) |
| UX-047 | Duplicate reason explains matching algorithms instead of evidence | P1 / Medium | Confirmed | [frontend/src/components/review/DuplicateComparisonPanel.tsx:160](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L160) |
| UX-048 | Demo decisions mix simulated and permanent language | P1 / Medium | Confirmed | [frontend/src/components/review/WorkflowDecisionModals.tsx:401](../frontend/src/components/review/WorkflowDecisionModals.tsx#L401) |
| UX-049 | Review toast reports a deterministic status enum | P1 / Medium | Confirmed | [frontend/src/hooks/useInvoiceReview.ts:617](../frontend/src/hooks/useInvoiceReview.ts#L617) |
| UX-050 | Activity heading and description imply a compliance ledger | P1 / Medium | Confirmed | [frontend/src/pages/AuditLogPage.tsx:257](../frontend/src/pages/AuditLogPage.tsx#L257) |
| UX-051 | Activity fallback displays unknown event names verbatim | P1 / Medium | Confirmed | [frontend/src/lib/auditLog.ts:129](../frontend/src/lib/auditLog.ts#L129) |
| UX-052 | Activity cards directly render backend summary text | P1 / Medium | Confirmed | [frontend/src/components/audit/AuditEventCard.tsx:169](../frontend/src/components/audit/AuditEventCard.tsx#L169) |
| UX-053 | Export dialog exposes implementation modes | P1 / Medium | Confirmed | [frontend/src/components/invoices/ExportCsvDialog.tsx:251](../frontend/src/components/invoices/ExportCsvDialog.tsx#L251) |
| UX-054 | Reset demo explains browser storage internals | P1 / Medium | Confirmed | [frontend/src/contexts/DemoSandboxContext.tsx:126](../frontend/src/contexts/DemoSandboxContext.tsx#L126) |
| UX-055 | Cold-start helper reveals hosts and promises a few seconds | P1 / Medium | Confirmed | [frontend/src/components/dashboard/DashboardStates.tsx:19](../frontend/src/components/dashboard/DashboardStates.tsx#L19) |
| UX-056 | Shared error component makes internal codes prominent | P1 / Medium | Confirmed | [frontend/src/components/ui/error-state.tsx:44](../frontend/src/components/ui/error-state.tsx#L44) |
| UX-057 | Render failure action is an implementation term | P2 / Low | Confirmed | [frontend/src/components/feedback/ErrorBoundary.tsx:59](../frontend/src/components/feedback/ErrorBoundary.tsx#L59) |
| UX-058 | Session-expiry wording describes discarded memory state | P1 / Medium | Confirmed | [frontend/src/components/auth/SessionExpiredDialog.tsx:47](../frontend/src/components/auth/SessionExpiredDialog.tsx#L47) |
| UX-059 | Not-found page exposes routing terminology | P2 / Low | Confirmed | [frontend/src/pages/NotFoundPage.tsx:18](../frontend/src/pages/NotFoundPage.tsx#L18) |
| UX-060 | Custom tabs lack the expected tab keyboard pattern | P2 / Low | Confirmed | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:85](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L85) |
| UX-061 | Four-decimal display and repeated line totals make review dense | P2 / Low | UX recommendation | [frontend/src/components/review/LineItemsEditor.tsx:177](../frontend/src/components/review/LineItemsEditor.tsx#L177) |
| UX-062 | Mobile review duplicates navigation and validation summaries | P2 / Low | UX recommendation | [frontend/src/pages/InvoiceReviewPage.tsx:450](../frontend/src/pages/InvoiceReviewPage.tsx#L450) |
| UX-063 | Public file dropzone invites an action that never processes that file | P1 / Medium | Confirmed | [frontend/src/components/upload/FileDropzoneCard.tsx:263](../frontend/src/components/upload/FileDropzoneCard.tsx#L263) |
| UX-064 | Profile field help exposes MVP and audit actor internals | P2 / Low | Confirmed | [frontend/src/components/settings/ProfileDetailsCard.tsx:205](../frontend/src/components/settings/ProfileDetailsCard.tsx#L205) |
| UX-065 | Provider-score use in sample review implies measured extraction | P1 / Medium | Confirmed | [frontend/src/components/review/ReviewStepHeader.tsx:105](../frontend/src/components/review/ReviewStepHeader.tsx#L105) |

## Observable visual quality

Preserve the Stream Fold brand, existing color roles, financial typography, responsive document/field layout and clearly labelled inputs. Desktop registration and account screenshots show consistent component styling. The issues are hierarchy and content density rather than a basis for a complete redesign. Desktop review has repeated validation/status surfaces and a long narrow inline error column. Mobile review places multiple section/status controls and long disclosures before useful fields. Whole-value quantities/rates routinely show four decimal places; presentation can be compacted while preserving stored precision and editable exactness.

These are observational design judgments, not measured user-performance claims. Four such recommendations are deliberately separate from61 confirmed content/behavior issues. No customer interview, task-completion rate or conversion effect was fabricated. Preserve functional confirmations and field-level errors; consolidate duplicated explanation instead of hiding financial risk.

## Recommended decision

Approve the P0/P1 plan before implementation, then evaluate the scoped P2 navigation/accessibility cleanup. The product vocabulary and complete disposition inventory are in UX-CONTENT-AUDIT.md; implementation order and acceptance criteria are in PRODUCT-REMEDIATION-PLAN.md. No recommendation was implemented. Commercial release messaging and final v1.0.0 closure remain paused. Do not resume Step10.7 or begin Step11 from this audit.
