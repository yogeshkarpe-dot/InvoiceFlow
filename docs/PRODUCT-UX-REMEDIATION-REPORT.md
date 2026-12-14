# Product UX remediation — Step 10.6C

Local implementation work plan, created before source edits. Existing Step 10.6B and owner changes are preserved. No production, Git publication, infrastructure or real Gemini actions are authorized.

| Finding | Proposed implementation | Verification |
|---|---|---|
| UX-018 (partial) | Keep the shell's persistent workspace indicator; remove redundant page-level mode pills. | Public/private header identity, seven viewports. |
| UX-033 (partial) | Explicit sign-out consequence; route context changes through the existing unsaved-work confirmation and return to the demo dashboard. Avoid a second authentication mode. | Cancel preserves draft/account; confirm changes context once; no stale private invoice. |
| UX-063 (partial) | Remove the redundant public file-format chooser; sample selection is the public intake action. Keep enabled private upload and local review attachment. | Demo never uploads; enabled private file checks and attachments still work. |
| UX-060 (deferred) | Roving keyboard tabs with linked panels, arrows/Home/End and visible focus; remove duplicate mobile tab navigation. | Keyboard tests, semantic relationships, focus and responsive browser checks. |
| UX-024 (recommendation) | Keep concise list hierarchy from 10.6B; avoid a table rewrite without evidence. | Inspect search/filter/table/empty states and keyboard row actions. |
| UX-042 (recommendation) | Move repeated arithmetic explanation into optional calculation details; keep discrepancies prominent. | Decimal values and validation/decision restrictions unchanged. |
| UX-061 (recommendation) | Retain editable four-decimal inputs to preserve precision; assess compact read-only presentation individually. | Precision regression; no automatic rounding of financial inputs. |
| UX-062 (recommendation) | One mobile review tab set; document/fields/activity panels rather than duplicated navigation. | Mobile/tablet panel visibility and keyboard access. |

Preserve tokens, typography, branding and accessible primitives. Review auth, dashboard, list and decision journeys before deciding on additional visual changes. No new dependency or backend change is planned. Figma access has not yet been independently established; existing approved specifications and before screenshots are the visual reference.

## Executive summary and decision

2026-12-13: **GO for owner review and Step 10.6D within the accepted portfolio scope.** Step 10.6D has not started. All work remains local and uncommitted. No deployment, infrastructure change, production database request/write or real Gemini request was performed.

The four remaining confirmed findings are resolved and verified locally. The original 61 confirmed findings now have a final resolved status, with the 57 Step 10.6B fixes preserved and covered by the current regression suite. The four additional recommendations are dispositioned individually below. This is acceptance of the audited corrections, not a claim of commercial readiness or comprehensive accessibility conformance.

The changes retain the existing branding, fonts, colors, tokens, layouts and financial workflow. No backend source, schema, dependency or deployment configuration changed in this step. Existing Step 10.6B backend/frontend changes and owner documentation remain in the working tree. Current branch is `main`, HEAD `c188705fbfe641f01b1b455d24589c25a5609409`; this is not a newly committed remediation revision. Production remains at its previously approved revision; local changes are not represented as deployed.

## Findings, root causes and final dispositions

| ID | Original problem / root cause | Correction and final disposition |
|---|---|---|
| UX-018 | Page-level mode pills repeated shell and sidebar identity. | **Resolved and verified.** Keep persistent shell identity (`Demo mode` / `Private Workspace`, compact `Demo` / `Private` on mobile); remove redundant dashboard/list/activity/review pills and repeated demo footer headings. Contextual modal disclosure remains. |
| UX-033 | Sign-out/sample context change could leave an unsaved private review without passing the navigation guard or move into an unrelated invoice. | **Resolved and verified.** Explicit sign-out consequence; route the context action through the existing dirty-work confirmation, cancel retains draft/account, confirm switches once and returns to `/`. Busy guard prevents duplicate sign-out submissions. Browser verifies focus return to the initiating action. |
| UX-063 | Public sample selection included a file chooser that could not process a public file. | **Resolved and verified.** Demo selection offers sample invoices directly; enabled private intake still validates/processes files. Local visual-reference attachment remains available in review. |
| UX-060 | Custom tabs lacked complete keyboard and panel relationships; mobile had duplicate tab navigation. | **Resolved and verified.** One shared native-button tab pattern with roving focus, linked IDs, selected announcements, wraparound arrows and Home/End. One tablist per viewport; desktop split preview preserved. |
| UX-024 | Recommendation: list hierarchy and redundant supporting content. | **Adopted selectively.** Preserve the concise list hierarchy from B and all search/filter/export/table controls; remove repeated mode pills. A wholesale table redesign is rejected because the current row/table controls pass the workflow and responsive checks and no further concrete defect justified it. |
| UX-042 | Recommendation: repeated arithmetic readouts compete with financial issues. | **Implemented and verified.** Native `Calculation details` disclosure; remove repeated successful row formulas. Missing values, mismatch amounts, blockers and decision consequences remain outside the disclosure. |
| UX-061 | Recommendation: four-decimal visual density. | **Implemented and verified.** Read-only quantity/rate strings remove insignificant trailing zeros only; editable values preserve precision. Monetary totals remain two-decimal. No number conversion or financial rounding introduced. |
| UX-062 | Recommendation: competing mobile summary/tab/navigation layers. | **Implemented and verified.** Single fields/document/activity tablist; redundant mobile step header hidden. Persistent navigation, status labels, issues and review decisions remain. |

The [complete 65-entry ledger](qa/step10.6c/finding-status.md) reconciles **61 confirmed findings plus four recommendations**, retaining original references and B statuses in the [JSON ledger](qa/step10.6c/finding-status.json). All 127 content occurrences retain their individually recorded [B dispositions](qa/step10.6b/content-dispositions.md); no technical identifier or business rule was renamed for appearance.

## Additional verified improvements

- At 360px the approved amount `$14,690.00` exceeded its KPI text box (scroll width 122px versus 120px) and used ellipsis. The compact value style now displays it fully (120px / 120px), allowing wrapping for larger values rather than concealing digits. [Before](qa/step10.6c/kpi-360-before.png), [after](qa/step10.6c/kpi-360-after.png), [measurements](qa/step10.6c/kpi-after.json).
- The dashboard queue is **Review next (3 pending)** with **View pending invoices**, distinguishing pending work from **Needs attention (2)**. Its link now preserves invoice-date scope. The flagged KPI still returns the financial discrepancy and possible duplicate without counting multiple issues twice. Targeted dashboard tests verify date/currency scope; browser attention-destination check verifies the two records.
- Authentication form receives greater emphasis by removing the duplicate benefits card and repeated capability request in its side panel. Capability-aware form messaging, password visibility controls, requirements, validation, form submission and demo access remain intact.
- Financial summary fields use at most two columns, avoiding narrow monetary inputs in the desktop split pane. Approval/rejection restrictions, editable precision, duplicate justification and immutable terminal decisions are unchanged.

## Before-and-after comparisons

| Before | After | Evidence |
|---|---|---|
| Multiple demo/private mode pills across shell and page | One persistent shell identity plus necessary contextual disclosure | [B dashboard](qa/step10.6b/dashboard.png), [C dashboard](qa/step10.6c/dashboard.png) |
| Public file chooser alongside samples | Sample selection without a nonfunctional public chooser | [B selection](qa/step10.6b/demo-sample-selection.png), [C selection](qa/step10.6c/demo-sample-selection.png) |
| Duplicate mobile review navigation and step row | One fields/document/activity set | [B mobile review](qa/step10.6b/mobile-review.png), [C mobile review](qa/step10.6c/mobile-review.png) |
| Always-expanded arithmetic explanation | Optional calculation details; issues remain prominent | [C review](qa/step10.6c/review-fields.png), [discrepancy](qa/step10.6c/financial-discrepancy.png) |
| Context switch not coordinated with dirty edits | Explicit leave confirmation; cancel preserves draft and returns focus | [confirmation](qa/step10.6c/workspace-unsaved-confirmation.png), [cancel](qa/step10.6c/workspace-switch-cancel.png), [confirmed dashboard](qa/step10.6c/workspace-switch-confirm.png) |
| Authentication benefits compete with the form | Restrained side panel and clear form action | [B sign-in](qa/step10.6b/login.png), [C sign-in](qa/step10.6c/login.png) |

## Accessibility and interaction verification

Targeted checks address WCAG 2.2 AA keyboard operation (2.1.1), focus order/visibility (2.4.3/2.4.7), reflow (1.4.10) and name/role/value relationships (4.1.2). Native tab buttons retain Enter/Space activation; horizontal arrows wrap, Home/End select first/last, and associated panels remain addressable. Inactive panels are hidden. Document and data tabs share the same responsive context without resetting invoice drafts.

The browser verifies one mobile tablist, selected state and panel IDs, keyboard switching, nested unsaved-dialog cancellation with focus return, and confirmation to demo without a stale private invoice. Existing browser groups cover keyboard mobile menu, local document attachment/PDF controls, decisions, duplicate override and error recovery. Existing Radix focus containment/Escape behavior and reduced-motion CSS remain in place; no unnecessary new ARIA or accessibility dependency was added.

No full screen-reader, all-browser, contrast or WCAG certification audit was performed. Tests use Chrome on Windows; other browser/assistive-technology combinations remain a limitation.

## Browser and responsive verification

Actual local production preview: `http://localhost:4174`; isolated deterministic API: `http://127.0.0.1:8001`. PostgreSQL is the dedicated loopback `invoiceflow_step8_e2e` database on port 55433. Local synthetic accounts and fixtures only. Capability-disabled/error responses are controlled browser intercepts, not production configuration changes.

| Viewport | Customer routes checked | Horizontal overflow | Result |
|---|---:|---|---|
| 1920 × 1080 | 10 | None detected | PASS |
| 1440 × 900 | 10 | None detected | PASS |
| 1366 × 768 | 10 | None detected | PASS |
| 1024 × 768 | 10 | None detected | PASS |
| 768 × 1024 | 10 | None detected | PASS |
| 390 × 844 | 10 | None detected | PASS |
| 360 × 800 | 10 | None detected | PASS |

The matrix comprises 70 route/viewport checks plus eight capability/private-workspace checks: **78 PASS**, no page errors. [Matrix](qa/step10.6c/matrix.json). The 10 routes include dashboard, list, activity, sign-in, registration, recovery, reset, review, not-found and authenticated profile. This is not 37 states at every viewport.

All **37 audited route/state captures** were revisited (31 core plus six extra), including sample/result, financial discrepancy, duplicate review, approval/rejection dialogs, export, empty search, reset, mobile navigation, private enabled upload/progress/result, privacy reference, and loading/error. [Core coverage](qa/step10.6c/coverage.json), [extra coverage](qa/step10.6c/coverage-extra.json). Visual inspection included dashboard, sign-in, mobile review, full financial amounts and the unsaved-work dialog; automated captures support, rather than replace, visual judgment.

Controlled cold-start test delays the local dashboard response by **43 seconds**, then releases it. The existing notice appears and the dashboard recovers with **one summary request**, below the existing 60-second timeout. This is fault simulation, not a new production cold-start measurement or an artificial delay in the application. [Interaction results](qa/step10.6c/interactions.json), [loading](qa/step10.6c/cold-start-43s-loading.png), [recovered](qa/step10.6c/cold-start-43s-recovered.png). Separate controlled 503/error and manual retry states are captured; no keep-alive or unbounded polling was introduced.

## Exact regression commands and observed results

| Working directory | Command / setup | Result |
|---|---|---|
| `backend` | Set `TEST_DATABASE_URL` to the isolated loopback `_e2e` URL; `.venv/Scripts/python scripts/integration.py test` | **158 passed, 1 intentional live-provider skip**, two existing dependency deprecation warnings; 27.04s |
| root | `backend/.venv/Scripts/ruff check backend` | PASS |
| root | `npm.cmd --prefix frontend test -- --maxWorkers=2` | **153 passed**, 23 files; 23.54s |
| root | `npm.cmd --prefix frontend run typecheck` | PASS |
| root | `npm.cmd --prefix frontend run lint` | PASS |
| root | `npm.cmd --prefix frontend run build` | PASS |
| `frontend` | Set `TEST_DATABASE_URL` as above, `E2E_BACKEND_URL=http://127.0.0.1:8001`, `E2E_BASE_URL=http://localhost:4174`, existing external `PLAYWRIGHT_MODULE`; `npm.cmd run test:e2e` | **8 grouped tests passed**, 49.5s |
| root | `node .integration/product-ux-browser.cjs`; `node .integration/product-ux-extra.cjs` | 31 + 6 states observed, screenshots saved |
| root | `node .integration/product-ux-matrix.cjs` | 78 PASS; zero page errors |
| root | `node .integration/product-ux-interactions.cjs` | Keyboard, context cancel/confirm, 43-second recovery PASS |
| root | `node .integration/ux-kpi-after.cjs` | Full 360px KPI digits; no text overflow |
| root | Isolated `TEST_DATABASE_URL`; `backend/.venv/Scripts/python .integration/ux-local-session-cleanup.py` | Synthetic local QA sessions cleaned; zero active QA refresh sessions |
| root | `backend/.venv/Scripts/python .integration/ux-release-scan.py` | No known production secret matches or tracked real environment files |
| root | `git diff --check` | PASS (existing LF/CRLF notices only) |

Three focused unit tests add tab semantics/keyboard coverage, dirty workspace cancel/confirm coverage and exact decimal-display/clean-switch coverage. Existing upload test now asserts the public chooser is absent while private upload tests remain. Dashboard test adds queue date-scope assertions. Shell test asserts identity in the persistent header. No assertions were deleted to bypass financial/security failures. An initial queue-prop placement error was corrected before the final passing run.

QA scripts and logs under `.integration` are ignored local tooling, not release contents. Sanitized coverage/results/screenshots are retained under `docs/qa/step10.6c/`. The known-secret scan compares actual secret bytes privately and reports only match paths/counts; it is not a new exhaustive Git-history audit. [Secret result](qa/step10.6c/secret-scan.json), [session cleanup](qa/step10.6c/local-session-cleanup.json).

## Files, limitations and next gate

The [complete C-specific inventory](qa/step10.6c/changed-files.md) lists 20 frontend source/test paths, seven documentation paths and every evidence file. It explicitly separates this step from the larger preserved B/owner working tree. There is no migration or production credential change.

The approved Figma file was unavailable: the read-only connection attempt returned an access error (reference `81aa25e5-5f6a-4027-aa4b-483808ab5505`). Existing design specifications, tokens and A/B screenshots were used; direct canvas or pixel-perfect equivalence is not claimed. Original [A evidence](qa/step10.6a/) and [B evidence](qa/step10.6b/) remain intact.

Hosted live extraction remains disabled; enabled local extraction was exercised with deterministic fixtures, never Gemini. Original-document discard, unavailable default password recovery, free-tier cold starts/capacity, model confidence limitations and demo temporary storage remain accepted portfolio limits. No new High defect was identified in the targeted checks. This does not establish support for unrestricted commercial financial processing.

**GO for Step 10.6D owner review.** Any later release still requires separately authorized staging/commit, exact-SHA CI and compatible deployment review of the combined B/C candidate. No commit, push, deployment or subsequent milestone is authorized or performed here. Final release closure remains paused.
