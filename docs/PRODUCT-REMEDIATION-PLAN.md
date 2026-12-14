# Product remediation plan ? owner review

## Latest local milestone — Step 10.6C (2026-12-13)

**Local UX refinement complete; GO for owner review of Step 10.6D. Step 10.6D has not started and final release closure remains paused.** No commit, push, deployment, production write or real Gemini request occurred. Prior owner and Step 10.6B changes remain uncommitted and preserved.

- UX-018, UX-033, UX-063 and UX-060 are resolved and verified: persistent workspace identity, guarded sample-context switching, removal of the unused public chooser, and linked keyboard-accessible review tabs.
- All 61 original confirmed findings have final resolved dispositions. UX-024 is adopted selectively without a table rewrite; UX-042/061/062 are implemented with financial precision and controls preserved. All 127 B content dispositions remain accounted for.
- Backend: 158 passed, one intentional live skip; frontend: 153 passed; eight grouped browser tests passed. TypeScript, ESLint, Ruff, production build and whitespace checks pass. 37 captured states and 78 responsive/capability checks pass; controlled 43-second recovery uses one request. Known-secret scan passes; local QA sessions revoked.
- No backend source/schema/dependency/hosting change in C. Production remains at its prior approved release; no local candidate is claimed deployed. Future publication requires separate authorization and fresh exact-SHA CI for the combined B/C candidate.
- Figma access unavailable; existing specifications/tokens/screenshots used. No pixel-equivalence or comprehensive WCAG claim.

See the [UX remediation report](PRODUCT-UX-REMEDIATION-REPORT.md), [complete finding ledger](qa/step10.6c/finding-status.md), [file inventory](qa/step10.6c/changed-files.md) and [evidence](qa/step10.6c/). Historical entries below apply to their stated milestones.


## Step 10.6B completed locally (2026-12-13)

Owner-authorized correctness/content implementation is complete locally: capability-aware intake/recovery, accurate attention navigation, safe business-readable financial/error/activity messages and confidence disclosure. All six High findings pass local verification. [Status for every finding](qa/step10.6b/finding-status.md) and [all 127 content occurrences](qa/step10.6b/content-dispositions.md) supersede planning-only status for that slice. Remaining: UX-018/033/063 partial, UX-060 deferred, four layout/density recommendations deferred. Step 10.6C requires separate authorization; no final release closure or external deployment has begun. See [full report](PRODUCT-CONTENT-REMEDIATION-REPORT.md).

Step10.6A ? Planning only. Final release closure is paused. **NO-GO to resume final release closure on the basis of this audit alone.** Owner approval of the selected scope and subsequent implementation, regression and acceptance evidence are required. Do not proceed to Step10.7, publish v1.0.0 or begin Step11 automatically.

## Scope and implementation order

Preserve the application architecture, branding, internal identifiers/API contracts, financial logic, ownership, audit immutability and privacy restrictions. No new business features are proposed. The smallest meaningful core slice should fit roughly14?20 engineering hours including regression, within the repository's24-hour implementation discipline; estimates require confirmation before scheduling. The65-entry catalog groups repeated presentation defects rather than implying65 independent feature projects. Optional visual polish and commercial capability expansion are outside that core slice.

1. Establish shared capability-state messaging and product vocabulary.
2. Correct P0 promises and the exception-count/destination mismatch.
3. Introduce presentation-only validation/error/event labels, then replace shared copy and its route-specific duplicates.
4. Remove redundant technical explanation and repair accessible tabs without weakening decision controls.
5. Run deterministic regressions, visual acceptance and a task walkthrough; only then request a new release/deployment authorization.

## P0 ? Capability honesty and financial navigation

Issues ? UX-001, UX-002, UX-003, UX-004, UX-005, UX-006.

Exact affected source files

- `frontend/src/components/dashboard/KpiCard.tsx`
- `frontend/src/components/invoices/InvoiceManagementStates.tsx`
- `frontend/src/components/layout/AuthLayout.tsx`
- `frontend/src/components/upload/FileDropzoneCard.tsx`
- `frontend/src/pages/auth/LoginPage.tsx`
- `frontend/src/pages/auth/RegisterPage.tsx`

Dependencies and approach ? reuse the existing health capability, distinguish pending/disabled/enabled/unavailable states and remove unsupported promises from shared auth, public upload and private empty states. Dashboard flagged count currently uses validation failed OR possible duplicate, while its link uses validation failed only. Reuse the existing attention queue if it represents the same set and scope; otherwise propose the smallest explicit union filter in the existing list/API contract. Do not fabricate a client-side count or drop duplicates to match the existing destination. A small additive filter, if needed, requires API documentation and tests before implementation. Estimated core effort3?5 hours.

Acceptance ? in hosted live-off mode, no page or CTA implies signing in enables processing; the demo path is available before account creation; users can explain what signing up does; the flagged count2 reaches both local fixture invoices and no unrelated records; date/currency scope remains coherent. A null/unavailable capability is safe. Enabled local live extraction still works through the existing deterministic test adapter. No Gemini request is needed.

Required tests ? capability matrix, route destination/KPI-set equality and disabled CTA browser checks. Run existing backend, frontend, browser, typecheck, ESLint, Ruff and production build checks after the selected implementation.

## P1 ? Customer comprehension and workflow continuity

Issues ? UX-007, UX-008, UX-009, UX-010, UX-011, UX-012, UX-013, UX-014, UX-015, UX-017, UX-018, UX-020, UX-021, UX-022, UX-023, UX-025, UX-026, UX-027, UX-028, UX-029, UX-030, UX-031, UX-032, UX-033, UX-034, UX-035, UX-036, UX-037, UX-038, UX-039, UX-041, UX-043, UX-045, UX-046, UX-047, UX-048, UX-049, UX-050, UX-051, UX-052, UX-053, UX-054, UX-055, UX-056, UX-058, UX-063, UX-065.

Exact affected source files

- `frontend/src/components/audit/AuditEventCard.tsx`
- `frontend/src/components/auth/SessionExpiredDialog.tsx`
- `frontend/src/components/dashboard/DashboardStates.tsx`
- `frontend/src/components/dashboard/KpiCard.tsx`
- `frontend/src/components/invoices/ExportCsvDialog.tsx`
- `frontend/src/components/layout/AuthLayout.tsx`
- `frontend/src/components/layout/TopContextBar.tsx`
- `frontend/src/components/review/DuplicateComparisonPanel.tsx`
- `frontend/src/components/review/ExtractedInfoForm.tsx`
- `frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx`
- `frontend/src/components/review/InvoiceDocumentViewer.tsx`
- `frontend/src/components/review/LedgerInputField.tsx`
- `frontend/src/components/review/ReviewStepHeader.tsx`
- `frontend/src/components/review/ValidationIssuesPanel.tsx`
- `frontend/src/components/review/WorkflowDecisionModals.tsx`
- `frontend/src/components/settings/ChangePasswordCard.tsx`
- `frontend/src/components/ui/error-state.tsx`
- `frontend/src/components/upload/DemoSampleFixtureList.tsx`
- `frontend/src/components/upload/ExtractionProgressPanel.tsx`
- `frontend/src/components/upload/FileDropzoneCard.tsx`
- `frontend/src/components/upload/UploadSampleModal.tsx`
- `frontend/src/contexts/DemoSandboxContext.tsx`
- `frontend/src/hooks/useInvoiceExtraction.ts`
- `frontend/src/hooks/useInvoiceReview.ts`
- `frontend/src/lib/auditLog.ts`
- `frontend/src/pages/AuditLogPage.tsx`
- `frontend/src/pages/DashboardPage.tsx`
- `frontend/src/pages/InvoicesPage.tsx`
- `frontend/src/pages/auth/ForgotPasswordPage.tsx`
- `frontend/src/pages/auth/LoginPage.tsx`
- `frontend/src/pages/auth/ResetPasswordPage.tsx`
- `frontend/src/pages/settings/ProfileSettingsPage.tsx`

Dependencies and approach ? capability messages first, then one presentation mapper for known validation/error/event fields and safe unknown fallbacks. Keep codes and request IDs for diagnostics. Apply shared wording to fields, summary, progress, toasts, audit and auth so one issue is not translated differently in each place. Do not mutate historical audit summaries or backend identifiers. Use the single demo-mode explanation at entry/reset points. Keep the provider privacy notice before actual live submission. Recovery availability may need a minimal non-sensitive backend capability; document that proposal and maintain an honest unavailable state until it exists. Estimated shared-core effort6?8 hours; optional deep diagnostics are deferred.

Acceptance ? no developer terminology from the inventory remains as a primary customer message except approved technical support disclosures; all numeric discrepancy details remain accurate; missing and zero remain distinct; sample output is explicitly sample output; no average score implies measured accuracy; approval does not imply payment; private-to-demo transition explains sign-out and preserves existing unsaved-work safeguards. Unknown errors are safe and recovery actions work.

Required tests ? formatter known/unknown cases, component text/label assertions and representative browser journeys. Run existing backend, frontend, browser, typecheck, ESLint, Ruff and production build checks after the selected implementation.

## P2 ? Scoped hierarchy, consistency and accessibility

Issues ? UX-016, UX-019, UX-024, UX-040, UX-042, UX-044, UX-057, UX-059, UX-060, UX-061, UX-062, UX-064.

Exact affected source files

- `frontend/src/components/feedback/ErrorBoundary.tsx`
- `frontend/src/components/layout/SidebarNav.tsx`
- `frontend/src/components/review/ExtractedInfoForm.tsx`
- `frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx`
- `frontend/src/components/review/InvoiceDocumentViewer.tsx`
- `frontend/src/components/review/LineItemsEditor.tsx`
- `frontend/src/components/settings/ProfileDetailsCard.tsx`
- `frontend/src/pages/InvoiceReviewPage.tsx`
- `frontend/src/pages/InvoicesPage.tsx`
- `frontend/src/pages/NotFoundPage.tsx`

Dependencies and approach ? preserve tokens/layout and reduce content before considering spacing changes. Fix the tab keyboard pattern using the existing accessible primitive. Simplify account/overview titles and remove recurring implementation/status explanation. Four entries are design recommendations and require explicit owner acceptance; do not silently treat them as defects. Compact numeric presentation only in non-edit mode with precision retained. Estimated core accessibility/hierarchy effort3?4 hours; optional numeric polish may be deferred.

Acceptance ? keyboard users can move between tabs and associated panels as expected; mobile has a single clear section hierarchy; no hidden financial blocker or decision consequence; visible focus and field labels persist;360px and390px controls remain usable; no gratuitous redesign, new font, color palette or dashboard feature.

Required tests ? formatter known/unknown cases, component text/label assertions and representative browser journeys. Run existing backend, frontend, browser, typecheck, ESLint, Ruff and production build checks after the selected implementation.

## P3 ? optional, non-blocking polish

No P3 issue is counted as a confirmed defect in this audit. Candidates are locale/date presentation preferences, further table density tuning and optional support-detail formatting after observing users. Each requires a specific reviewed design and compatible source/test scope before scheduling. No new payments, supplier onboarding, team approval routing, confidence calibration, ERP integration, email service or storage feature is included.

## Regression and acceptance protocol

- Map acceptance to the issue IDs and127-occurrence disposition list. Verify actual rendered copy, not only string search; internal identifiers can remain.
- Test demo, signed-in private, local-enabled fixture processing and hosted-disabled capability. Include capability pending, malformed, missing, disabled and unavailable responses. Test recovery unavailable and genuine provider failure separately.
- Re-run the AP journey: sample selection ? invoice review ? discrepancy explanation ? exact correction ? validation ? explicit approval/rejection ? history ? CSV. Confirm no shared demo mutations, and no sample data enters private records accidentally.
- Test raw/nested validation codes, missing values, Decimal signs/tolerances and currencies, line-number focus targets, duplicate justification and immutable decisions. Test both known and newly introduced enum/error values.
- Retain auth memory-only storage, secure refresh cookies, CSRF/origin checks, session revocation, workspace isolation, CSV protection, source-file handling and ObjectURL cleanup.
- Run keyboard, tab focus, dialog focus return, responsive360/390/768/1024/1440 review and selected screen-reader checks. Capture new paired screenshots for the issue families.
- Use isolated local PostgreSQL and deterministic provider fixtures. No production writes or live Gemini calls are required for this plan. If a later deployment is approved, perform read-only public and separately authorized authenticated smoke checks at the exact new SHA.
- Allocate2?3 hours in the core estimate to regression and copy review. Broad feature work or a complete redesign is outside the24-hour cap and must be separately scoped.

## Owner decisions and release sequencing

Owner should approve the proposed Supplier versus Vendor display vocabulary, the6 P0 corrections, the shared-message approach and which4 optional design recommendations to include. No request for additional production credentials or records is needed for the current planning milestone.

Commercial positioning should remain constrained to the implemented AP review workflow. The hosted product cannot provide real live intake, durable originals, email recovery or multi-user approval routing today. Transparent wording can improve maturity but cannot turn unavailable functionality into commercial capability. Future feature scope requires separate product decisions; this audit does not authorize those changes.

After an approved implementation slice, create a new reviewed candidate with full regression and matching deployment evidence. Preserve existing rollback refs and production data. Repeat customer-oriented acceptance before resuming release closure. The earlier technical GO remains historical evidence, not automatic acceptance of the new commercial UX standard.
