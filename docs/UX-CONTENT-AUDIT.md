# Customer-facing content audit

## Step 10.6B occurrence review (2026-12-13)

The before inventory below remains historical evidence. All 127 occurrences are accounted for in the [complete after/disposition inventory](qa/step10.6b/content-dispositions.md): 122 resolved/reviewed presentation occurrences and five retained internal identifiers/comments that are not main customer copy. Necessary processor/privacy disclosures and optional technical diagnostics remain. See [implementation and tests](PRODUCT-CONTENT-REMEDIATION-REPORT.md).

2026-12-13 · Analysis only. Source excerpts are the exact anchors at the audited line numbers; multiline JSX paragraphs may continue on adjacent lines. Full screenshots are linked where captured. Some source examples describe local enabled-only UI, not the hosted disabled branch. Internal names and APIs stay unchanged.

## Findings with implementation boundaries

S means a localized copy/formatting change with tests, usually under two hours. M means a shared mapping/state/navigation change, roughly two to six hours depending on dependencies. Estimates are planning ranges, not summed promises. Every confirmed finding has source reproduction; UX recommendations are explicitly labelled. User impact statements are expert assessments, not measured research results.

### UX-001 — Shared authentication layout promises unavailable hosted intake

**Confirmed · P0 · High · Complexity M**

- Existing source anchor — `Sign in to access your isolated workspace, live Gemini PDF/image extraction, and`. [frontend/src/components/layout/AuthLayout.tsx:55](../frontend/src/components/layout/AuthLayout.tsx#L55)
- Evidence/reproduction — [Screenshot](qa/step10.6a/production-login.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Registration is presented as a way to unlock a capability that remains disabled.
- Proposed wording/interaction — Review invoices with clear checks and a complete activity history. Hosted demo uses sample invoices; live processing is unavailable here.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/layout/AuthLayout.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Enabled/disabled/unavailable capability matrices, local fixture flow, hosted CTA destinations and no live provider call. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-002 — Sign-in promises an extraction queue that does not exist

**Confirmed · P0 · High · Complexity S**

- Existing source anchor — `Access your isolated workspace, Gemini extraction queue, and persistent audit ledger.`. [frontend/src/pages/auth/LoginPage.tsx:104](../frontend/src/pages/auth/LoginPage.tsx#L104)
- Evidence/reproduction — [Screenshot](qa/step10.6a/login.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Both the unavailable capability and the queue metaphor misrepresent the synchronous implementation.
- Proposed wording/interaction — Sign in to your account. Live invoice processing is unavailable in this hosted demo.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/auth/LoginPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Enabled/disabled/unavailable capability matrices, local fixture flow, hosted CTA destinations and no live provider call. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-003 — Registration promises Gemini processing

**Confirmed · P0 · High · Complexity M**

- Existing source anchor — `Provision your isolated private workspace with Gemini extraction and persistent audit logs.`. [frontend/src/pages/auth/RegisterPage.tsx:126](../frontend/src/pages/auth/RegisterPage.tsx#L126)
- Evidence/reproduction — [Screenshot](qa/step10.6a/registration.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — People invest in account creation expecting a usable intake workflow.
- Proposed wording/interaction — Create an account. Your workspace starts empty; sample invoices remain in demo mode. Live processing is unavailable on this site.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/auth/RegisterPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Enabled/disabled/unavailable capability matrices, local fixture flow, hosted CTA destinations and no live provider call. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-004 — Public upload action points to disabled live workflow

**Confirmed · P0 · High · Complexity M**

- Existing source anchor — `Sign In to Upload Live →`. [frontend/src/components/upload/FileDropzoneCard.tsx:287](../frontend/src/components/upload/FileDropzoneCard.tsx#L287)
- Evidence/reproduction — [Screenshot](qa/step10.6a/production-sample-selection.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A plausible primary next step leads to a dead end on the hosted app.
- Proposed wording/interaction — Try a sample invoice. Offer Sign in separately without a live-processing promise.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/FileDropzoneCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Enabled/disabled/unavailable capability matrices, local fixture flow, hosted CTA destinations and no live provider call.

### UX-005 — Private empty states promise disabled invoice intake

**Confirmed · P0 · High · Complexity M**

- Existing source anchor — `? "Upload your first PDF or image invoice to populate your private ledger with structured Gemini extraction, validation alerts, and audit history."`. [frontend/src/components/invoices/InvoiceManagementStates.tsx:97](../frontend/src/components/invoices/InvoiceManagementStates.tsx#L97)
- Evidence/reproduction — [Screenshot](qa/step10.6a/private-empty.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — New accounts receive a call to action that cannot produce an invoice. Also update DashboardStates.
- Proposed wording/interaction — No invoices yet. Live processing is unavailable in this hosted demo. Try sample invoices in demo mode.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/invoices/InvoiceManagementStates.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Enabled/disabled/unavailable capability matrices, local fixture flow, hosted CTA destinations and no live provider call.

### UX-006 — Flagged-invoice KPI destination excludes duplicates

**Confirmed · P0 · High · Complexity M**

- Existing source anchor — `to="/invoices?validation_status=failed"`. [frontend/src/components/dashboard/KpiCard.tsx:159](../frontend/src/components/dashboard/KpiCard.tsx#L159)
- Evidence/reproduction — [Screenshot](qa/step10.6a/dashboard.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Local fixture count is 2; destination returns 1 and omits the possible duplicate. Finance users can miss an exception.
- Proposed wording/interaction — Needs attention → a list containing calculation failures OR possible duplicates, using the same scope as the displayed count.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/dashboard/KpiCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Enabled/disabled/unavailable capability matrices, local fixture flow, hosted CTA destinations and no live provider call.

### UX-007 — Security implementation advertised as selling points

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `<span>OWASP Argon2id password hashing (zero plaintext credentials)</span>`. [frontend/src/components/layout/AuthLayout.tsx:64](../frontend/src/components/layout/AuthLayout.tsx#L64)
- Evidence/reproduction — [Screenshot](qa/step10.6a/registration.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Finance users cannot judge libraries or token mechanisms and may overinterpret compliance-adjacent wording.
- Proposed wording/interaction — Your account is password protected. Your invoices are kept separate from demo data. Move implementation guarantees to technical documentation.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/layout/AuthLayout.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-008 — Session TTL mechanics on sign-in

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `Session expires in 15m (auto-refreshes up to 7d via HttpOnly cookie).`. [frontend/src/pages/auth/LoginPage.tsx:184](../frontend/src/pages/auth/LoginPage.tsx#L184)
- Evidence/reproduction — [Screenshot](qa/step10.6a/login.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A technical expiry description distracts from signing in and makes routine session handling appear a user responsibility.
- Proposed wording/interaction — Remove from the form. Explain Sign in again only when the session expires.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/auth/LoginPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-009 — Recovery entry promises email before availability is known

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `Enter your work email and we will issue single-use reset instructions if an active`. [frontend/src/pages/auth/ForgotPasswordPage.tsx:133](../frontend/src/pages/auth/ForgotPasswordPage.tsx#L133)
- Evidence/reproduction — [Screenshot](qa/step10.6a/recovery.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Current failure response is honest, but the initial form still invites an unavailable operation.
- Proposed wording/interaction — When recovery delivery is unavailable, show Password recovery is unavailable on this demo before requesting an email. Keep Back to sign in and Try demo.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/auth/ForgotPasswordPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-010 — Reset-link state exposes token storage details

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `<span>Single-use reset token ready in memory</span>`. [frontend/src/pages/auth/ResetPasswordPage.tsx:199](../frontend/src/pages/auth/ResetPasswordPage.tsx#L199)
- Evidence/reproduction — [Screenshot](qa/step10.6a/reset-ready.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Token memory state has no decision value and obscures the account-recovery task.
- Proposed wording/interaction — Reset link verified. Choose a new password.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/auth/ResetPasswordPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-011 — Invalid-reset state uses implementation vocabulary

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `<AlertTitle>Single-use token required</AlertTitle>`. [frontend/src/pages/auth/ResetPasswordPage.tsx:166](../frontend/src/pages/auth/ResetPasswordPage.tsx#L166)
- Evidence/reproduction — [Screenshot](qa/step10.6a/reset-invalid.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The user has a link problem, not a token-management task.
- Proposed wording/interaction — This reset link is invalid or has expired. Return to sign in; offer recovery only where delivery is available.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/auth/ResetPasswordPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-012 — Account page reads like an identity record inspector

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `Manage your authenticated identity, password credentials, and active session security.`. [frontend/src/pages/settings/ProfileSettingsPage.tsx:195](../frontend/src/pages/settings/ProfileSettingsPage.tsx#L195)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The task hierarchy is obscured by verbose security terminology and repeated account badges.
- Proposed wording/interaction — Account settings — update your name and password.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/settings/ProfileSettingsPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-013 — Password action advertises hashing and rotation

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `Rotate your Argon2id password and revoke previously issued refresh sessions.`. [frontend/src/components/settings/ChangePasswordCard.tsx:156](../frontend/src/components/settings/ChangePasswordCard.tsx#L156)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A sensitive action should state its effect in ordinary language.
- Proposed wording/interaction — Change your password. Other signed-in devices will be signed out.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/settings/ChangePasswordCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-014 — Password form exposes token_version and HTTP failures

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `<code className="font-mono-tabular text-text-primary">token_version</code>,`. [frontend/src/components/settings/ChangePasswordCard.tsx:305](../frontend/src/components/settings/ChangePasswordCard.tsx#L305)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The user is asked to interpret internal authorization machinery.
- Proposed wording/interaction — Changing your password signs out other devices. You will stay signed in here. Use Sign out everywhere to end this session too.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/settings/ChangePasswordCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-015 — Password submit label bundles a hidden implementation operation

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `<span>Update Password &amp; Rotate Tokens</span>`. [frontend/src/components/settings/ChangePasswordCard.tsx:348](../frontend/src/components/settings/ChangePasswordCard.tsx#L348)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The main action is hard to scan and differs from the business task.
- Proposed wording/interaction — Change password
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/settings/ChangePasswordCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-016 — Profile exposes access-token expiry

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `<span>Access Token Expires: {formatAuditTimestamp(expiresAt)}</span>`. [frontend/src/components/settings/ProfileDetailsCard.tsx:242](../frontend/src/components/settings/ProfileDetailsCard.tsx#L242)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The timestamp is not the actual end of a refreshable session and invites confusion.
- Proposed wording/interaction — Remove the access-token timestamp. Retain Last signed in where useful.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/settings/ProfileDetailsCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-017 — Password and sign-out toasts use token terminology

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `"Password rotated cleanly. Other device sessions and prior refresh tokens have been revoked.",`. [frontend/src/pages/settings/ProfileSettingsPage.tsx:166](../frontend/src/pages/settings/ProfileSettingsPage.tsx#L166)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Success messages should confirm the effect the user requested.
- Proposed wording/interaction — Password changed. Other devices have been signed out. / You have signed out on all devices.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/settings/ProfileSettingsPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-018 — Demo identity repeated as technical isolation badges

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `{mode === "user" ? "Private Workspace" : "Public Demo Sandbox"}`. [frontend/src/components/layout/TopContextBar.tsx:129](../frontend/src/components/layout/TopContextBar.tsx#L129)
- Evidence/reproduction — [Screenshot](qa/step10.6a/mobile-review.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Repeated implementation labels compete with invoice status and primary actions.
- Proposed wording/interaction — Demo mode. One concise explanation: Sample invoices; changes are temporary and visible only in this tab.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/layout/TopContextBar.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-019 — Sidebar advertises architecture instead of navigation

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `: "Demo Sandbox (Synthetic · v1.0 MVP)"}`. [frontend/src/components/layout/SidebarNav.tsx:254](../frontend/src/components/layout/SidebarNav.tsx#L254)
- Evidence/reproduction — [Screenshot](qa/step10.6a/dashboard.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The redundant sidebar footer adds density without helping the next task.
- Proposed wording/interaction — Demo mode; remove version/MVP/isolation card. Keep one persistent demo indicator.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/layout/SidebarNav.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-020 — Dashboard introduction written for implementers

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `? "Synthetic seeded workspace — monitor validation exceptions, duplicate risks, and approved spend."`. [frontend/src/pages/DashboardPage.tsx:139](../frontend/src/pages/DashboardPage.tsx#L139)
- Evidence/reproduction — [Screenshot](qa/step10.6a/dashboard.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — An unfamiliar visitor cannot readily identify the daily task or the action to take.
- Proposed wording/interaction — Overview — review invoices that need attention and see approved invoice totals.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/DashboardPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-021 — AI confidence appears as an unqualified quality percentage

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `Avg AI Confidence: {avgConfidenceLabel}`. [frontend/src/pages/DashboardPage.tsx:149](../frontend/src/pages/DashboardPage.tsx#L149)
- Evidence/reproduction — [Screenshot](qa/step10.6a/dashboard.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A fixture average or uncalibrated model score may be mistaken for accounting accuracy.
- Proposed wording/interaction — Remove aggregate confidence from the primary dashboard. For live records, optionally show provider-reported extraction confidence with a non-guarantee tooltip; mark sample values illustrative.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/DashboardPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-022 — Approved spend can be interpreted as paid cash

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `metric={`Approved Spend (${active_currency})`}`. [frontend/src/components/dashboard/KpiCard.tsx:148](../frontend/src/components/dashboard/KpiCard.tsx#L148)
- Evidence/reproduction — [Screenshot](qa/step10.6a/dashboard.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The system records decisions, not payment execution or bank reconciliation.
- Proposed wording/interaction — Approved invoice total (USD). Tooltip: Approved invoices only; this is not a payment total.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/dashboard/KpiCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-023 — Flagged-invoice explanation mixes unrelated terminal counts

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `? `Math/dup alerts · ${flaggedParts.join(" · ")}``. [frontend/src/components/dashboard/KpiCard.tsx:109](../frontend/src/components/dashboard/KpiCard.tsx#L109)
- Evidence/reproduction — [Screenshot](qa/step10.6a/dashboard.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A sublabel mixes rejected/failed counts with the exception count, weakening meaning.
- Proposed wording/interaction — Needs attention — calculation issues and possible duplicates. Display separate rejected/processing failures only if explicitly scoped.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/dashboard/KpiCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-024 — Invoice-list prose and headings are redundant

**UX recommendation · P2 · Low · Complexity S**

- Existing source anchor — `Invoice History &amp; Queue`. [frontend/src/pages/InvoicesPage.tsx:178](../frontend/src/pages/InvoicesPage.tsx#L178)
- Evidence/reproduction — [Screenshot](qa/step10.6a/invoices.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The title, count badge, workspace badge and explanatory sentence repeat the screen purpose.
- Proposed wording/interaction — Invoices. A single short empty-state or filter summary provides context.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/InvoicesPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-025 — List description uses seeded and authenticated workspace vocabulary

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `? "Search, filter, sort, and inspect seeded synthetic invoices in an isolated demo sandbox."`. [frontend/src/pages/InvoicesPage.tsx:186](../frontend/src/pages/InvoicesPage.tsx#L186)
- Evidence/reproduction — [Screenshot](qa/step10.6a/invoices.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Navigation becomes a technical explanation instead of a search-and-review task.
- Proposed wording/interaction — Find and review sample invoices. Private mode: Find and review your invoices.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/InvoicesPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-026 — Sample selection heading overwhelms the choice

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `Or Try Public Demo Synthetic Fixtures (No Auth Needed)`. [frontend/src/components/upload/DemoSampleFixtureList.tsx:133](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L133)
- Evidence/reproduction — [Screenshot](qa/step10.6a/demo-sample-selection.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The clearest safe path is wordy and visually secondary to the unusable upload path.
- Proposed wording/interaction — Try a sample invoice
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/DemoSampleFixtureList.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-027 — Sample promise is expressed as database and API operations

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `and zero database mutation.`. [frontend/src/components/upload/DemoSampleFixtureList.tsx:137](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L137)
- Evidence/reproduction — [Screenshot](qa/step10.6a/production-sample-selection.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Data-safety reassurance is useful but implementation explanations are excessive.
- Proposed wording/interaction — Explore sample invoices without uploading a file. Changes stay in this tab.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/DemoSampleFixtureList.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-028 — Missing due date shown as a code literal

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `subtitle: "Multi-currency EUR • due_date=null",`. [frontend/src/components/upload/DemoSampleFixtureList.tsx:22](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L22)
- Evidence/reproduction — [Screenshot](qa/step10.6a/demo-sample-selection.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A non-technical user must decode internal field naming and null semantics.
- Proposed wording/interaction — EUR invoice • Payment due date missing
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/DemoSampleFixtureList.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-029 — Sample discrepancy uses an internal error code

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `subtitle: "Blocking TOTAL_MISMATCH (+$90.00)",`. [frontend/src/components/upload/DemoSampleFixtureList.tsx:32](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L32)
- Evidence/reproduction — [Screenshot](qa/step10.6a/demo-sample-selection.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The error label is neither a user explanation nor an instruction.
- Proposed wording/interaction — Invoice total does not match — review the difference. Use the actual fixture delta, not a duplicated hardcoded marketing amount.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/DemoSampleFixtureList.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-030 — Upload helper names parsers and magic bytes

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `magic bytes &amp; <span className="font-mono-tabular">pypdf</span>`. [frontend/src/components/upload/FileDropzoneCard.tsx:142](../frontend/src/components/upload/FileDropzoneCard.tsx#L142)
- Evidence/reproduction — [Screenshot](qa/step10.6a/enabled-upload.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Valid file limits are useful; libraries and parsing mechanics are not.
- Proposed wording/interaction — PDF, JPG or PNG. Up to 5 MB and 5 PDF pages.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/FileDropzoneCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-031 — Enabled upload sidebar documents the extraction implementation

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `1. Magic-Byte &amp; 5-Page Container Gate`. [frontend/src/components/upload/DemoSampleFixtureList.tsx:81](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L81)
- Evidence/reproduction — [Screenshot](qa/step10.6a/enabled-upload.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Three explanatory cards repeat engineering architecture alongside the upload task.
- Proposed wording/interaction — Check the file → Extract invoice details → Review calculations and possible duplicates. Keep only brief task-level help if necessary.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/DemoSampleFixtureList.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-032 — Capability-loading and capability-error messages are conflated

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `: "Live extraction availability could not be confirmed. Synthetic samples remain available without Gemini processing. Close and reopen to check again."}`. [frontend/src/components/upload/UploadSampleModal.tsx:136](../frontend/src/components/upload/UploadSampleModal.tsx#L136)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The null state represents both pending and failure, so a normal check initially reads like an error.
- Proposed wording/interaction — Pending: Checking availability… Failure: We could not check invoice processing. Try again or explore samples. Disabled: Live processing is unavailable in this hosted demo.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/UploadSampleModal.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-033 — Trying a sample after sign-in requires a forced context transition

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `<Button onClick={() => void logout().then(() => workflow.resetWorkflow())}>Sign out and try synthetic samples</Button>`. [frontend/src/components/upload/UploadSampleModal.tsx:138](../frontend/src/components/upload/UploadSampleModal.tsx#L138)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The fallback for a disabled primary feature abandons the private-workspace journey.
- Proposed wording/interaction — Explain before transition: Open demo mode? You will be signed out; unsaved work must be handled first. Preserve security boundaries; do not mix samples into private records.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/UploadSampleModal.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-034 — Progress labels expose provider classes, schema and prompt versions

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `? "Step 2: Replaying documented DemoExtractionProvider fixture..."`. [frontend/src/components/upload/ExtractionProgressPanel.tsx:180](../frontend/src/components/upload/ExtractionProgressPanel.tsx#L180)
- Evidence/reproduction — [Screenshot](qa/step10.6a/extraction-progress.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The user needs progress and outcome, not a running architecture tutorial.
- Proposed wording/interaction — Sample: Preparing sample invoice… Live: Reading invoice details… Then: Checking amounts and duplicates…
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/ExtractionProgressPanel.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-035 — Extraction result renders raw error codes

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `<AlertTitle>{errorInfo.code}</AlertTitle>`. [frontend/src/components/upload/ExtractionProgressPanel.tsx:376](../frontend/src/components/upload/ExtractionProgressPanel.tsx#L376)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Internal failure identifiers do not explain how to recover.
- Proposed wording/interaction — Unable to process this invoice. Explain the mapped cause and next safe action. Keep diagnostics collapsible or internal.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/ExtractionProgressPanel.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-036 — Generic extraction 503 still talks about provider configuration

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `"Google Gemini extraction service is unavailable or not configured on the server right now.",`. [frontend/src/hooks/useInvoiceExtraction.ts:214](../frontend/src/hooks/useInvoiceExtraction.ts#L214)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A server configuration condition is presented as user-facing provider advice.
- Proposed wording/interaction — Invoice processing is temporarily unavailable. Try again later. Keep intentional disablement separate and avoid retry promises for unavailable capability.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/hooks/useInvoiceExtraction.ts` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-037 — Validation summary exposes uppercase codes

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `{issue.code}`. [frontend/src/components/review/ValidationIssuesPanel.tsx:64](../frontend/src/components/review/ValidationIssuesPanel.tsx#L64)
- Evidence/reproduction — [Screenshot](qa/step10.6a/financial-discrepancy.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Finance specialists must translate codes while acting on a monetary discrepancy.
- Proposed wording/interaction — Invoice total does not match. Calculated total USD1,390.00; invoice total USD1,440.00; difference USD50.00. Review amounts before approving.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/ValidationIssuesPanel.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-038 — Validation messages leak snake_case financial fields

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `<span className="font-mono-tabular font-semibold">{issue.code}:</span>{" "}`. [frontend/src/components/review/LedgerInputField.tsx:131](../frontend/src/components/review/LedgerInputField.tsx#L131)
- Evidence/reproduction — [Screenshot](qa/step10.6a/financial-discrepancy.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The same defect is repeated under the field, in the summary and in line items.
- Proposed wording/interaction — The displayed total differs from the calculated total. Format dynamic fields and line references with business labels.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/LedgerInputField.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-039 — Missing values shown as null

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `nullCaption?: string;`. [frontend/src/components/review/LedgerInputField.tsx:21](../frontend/src/components/review/LedgerInputField.tsx#L21)
- Evidence/reproduction — [Screenshot](qa/step10.6a/mobile-review.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — null is not a finance term and amber styling can imply an optional value blocks approval.
- Proposed wording/interaction — Not provided for missing values. A numeric zero stays 0.00; optional missing tax is not automatically an error.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/LedgerInputField.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-040 — Vendor section explains zero versus null instead of invoice details

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `Zero values (0.00) are preserved distinctly from omitted fields (null)`. [frontend/src/components/review/ExtractedInfoForm.tsx:55](../frontend/src/components/review/ExtractedInfoForm.tsx#L55)
- Evidence/reproduction — [Screenshot](qa/step10.6a/financial-discrepancy.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The user-facing form is dominated by implementation explanation.
- Proposed wording/interaction — Invoice details. Move absence/zero handling into concise field help only when relevant.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/ExtractedInfoForm.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-041 — Financial helper exposes Decimal representation

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `Amounts kept exact in Decimal string precision (no currency conversion)`. [frontend/src/components/review/ExtractedInfoForm.tsx:215](../frontend/src/components/review/ExtractedInfoForm.tsx#L215)
- Evidence/reproduction — [Screenshot](qa/step10.6a/financial-discrepancy.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Precision implementation distracts from the useful currency rule.
- Proposed wording/interaction — Amounts are shown in the invoice currency. No currency conversion is applied.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/ExtractedInfoForm.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-042 — Inline financial feedback repeats an entire technical formula

**UX recommendation · P2 · Low · Complexity M**

- Existing source anchor — `Informational Check (Subtotal + Tax − Discount):{" "}`. [frontend/src/components/review/ExtractedInfoForm.tsx:295](../frontend/src/components/review/ExtractedInfoForm.tsx#L295)
- Evidence/reproduction — [Screenshot](qa/step10.6a/financial-discrepancy.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Repeating long formulas and status boxes creates visual noise and a cramped error column.
- Proposed wording/interaction — Calculated total USD1,390.00 • Difference USD50.00. Use one primary issue and an expandable calculation breakdown.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/ExtractedInfoForm.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-043 — Source viewer privacy card describes infrastructure constraints

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `To satisfy zero-storage privacy and free-tier memory constraints, raw uploaded`. [frontend/src/components/review/InvoiceDocumentViewer.tsx:255](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L255)
- Evidence/reproduction — [Screenshot](qa/step10.6a/../step10.5b/private-reference.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A correct privacy limitation is buried under memory/free-tier/hash explanations.
- Proposed wording/interaction — Original file unavailable. InvoiceFlow does not keep original uploads. Attach a copy to compare it here; it stays in this browser and is not uploaded.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/InvoiceDocumentViewer.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-044 — Source viewer includes a permanent fingerprint footer

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `SHA-256 Digest: {invoice.file_sha256.slice(0, 12)}...{invoice.file_sha256.slice(-6)}`. [frontend/src/components/review/InvoiceDocumentViewer.tsx:450](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L450)
- Evidence/reproduction — [Screenshot](qa/step10.6a/financial-discrepancy.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A checksum consumes space without supporting ordinary invoice review.
- Proposed wording/interaction — Move the fingerprint to optional document details. Keep filename, page number, zoom and download controls visible.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/InvoiceDocumentViewer.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-045 — Raw extraction JSON is a primary review tab

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `{/* Figma S-04 Segmented Tabs (Extracted Fields & Math \| Audit Trail (N) \| Raw AI JSON) */}`. [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:83](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L83)
- Evidence/reproduction — [Screenshot](qa/step10.6a/review-json.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Primary navigation gives developer diagnostics the same prominence as financial review.
- Proposed wording/interaction — Invoice details / Activity. If support needs it, place technical extraction details behind a secondary disclosure.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-046 — Approval dialog includes HTTP conflict implementation

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `edits (409 Conflict). It does not execute any payment, transfer, or settlement.`. [frontend/src/components/review/WorkflowDecisionModals.tsx:109](../frontend/src/components/review/WorkflowDecisionModals.tsx#L109)
- Evidence/reproduction — [Screenshot](qa/step10.6a/approval.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A critical decision should explain its business consequence clearly. Preserve the payment disclaimer.
- Proposed wording/interaction — Approve this invoice? Approved invoices cannot be edited. Approval records your decision and does not send a payment.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/WorkflowDecisionModals.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-047 — Duplicate reason explains matching algorithms instead of evidence

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `? "Deterministic exact file hash or normalized vendor/invoice-number matching triggered. Review candidate records before overriding or rejecting."`. [frontend/src/components/review/DuplicateComparisonPanel.tsx:160](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L160)
- Evidence/reproduction — [Screenshot](qa/step10.6a/duplicate-review.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Technical heuristics do not help a reviewer decide whether the invoice is genuinely duplicated.
- Proposed wording/interaction — Possible duplicate — this invoice has matching details. Compare supplier, invoice number, date and amount before deciding. Show the actual matching evidence.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/DuplicateComparisonPanel.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-048 — Demo decisions mix simulated and permanent language

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `? "Simulating permanent rejection in Public Demo Sandbox (session-only; zero backend writes)."`. [frontend/src/components/review/WorkflowDecisionModals.tsx:401](../frontend/src/components/review/WorkflowDecisionModals.tsx#L401)
- Evidence/reproduction — [Screenshot](qa/step10.6a/rejection-confirmation.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Permanent sounds like a shared irreversible action, but the demo can be reset.
- Proposed wording/interaction — Reject this demo invoice? It will be locked in this demo tab. Reset demo to restore the sample. Private mode: Rejected invoices cannot be edited.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/WorkflowDecisionModals.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-049 — Review toast reports a deterministic status enum

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `description: `Deterministic status: ${updated.validation_status}.`,`. [frontend/src/hooks/useInvoiceReview.ts:617](../frontend/src/hooks/useInvoiceReview.ts#L617)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A saved operation is described using a raw backend status.
- Proposed wording/interaction — Checks complete. No issues found. / Checks complete. Review the highlighted issues.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/hooks/useInvoiceReview.ts` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-050 — Activity heading and description imply a compliance ledger

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `: "Chronological ledger-level trail of uploads, edits, deterministic validations, duplicate overrides, approvals, rejections, and deletions."}`. [frontend/src/pages/AuditLogPage.tsx:257](../frontend/src/pages/AuditLogPage.tsx#L257)
- Evidence/reproduction — [Screenshot](qa/step10.6a/activity.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The implementation has useful audit history but makes no accounting/compliance certification claim.
- Proposed wording/interaction — Activity — see who changed an invoice, what changed and when.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/AuditLogPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-051 — Activity fallback displays unknown event names verbatim

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `label: eventType.startsWith("auth.") ? "Security" : eventType,`. [frontend/src/lib/auditLog.ts:129](../frontend/src/lib/auditLog.ts#L129)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — A new enum can appear as auth.* or invoice.* without a safe product fallback.
- Proposed wording/interaction — Known events use friendly labels; unknown events use Activity recorded with support details available separately.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/lib/auditLog.ts` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-052 — Activity cards directly render backend summary text

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `{event.summary}`. [frontend/src/components/audit/AuditEventCard.tsx:169](../frontend/src/components/audit/AuditEventCard.tsx#L169)
- Evidence/reproduction — [Screenshot](qa/step10.6a/activity.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Stored summaries include synthetic replay/provider/field implementation vocabulary.
- Proposed wording/interaction — Use a presentation formatter: Invoice details updated / Invoice approved / Sample invoice added, with actor, time and changed fields. Preserve immutable stored events.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/audit/AuditEventCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-053 — Export dialog exposes implementation modes

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `{mode === "demo" ? "Demo Sandbox CSV" : "Private Workspace Stream"}`. [frontend/src/components/invoices/ExportCsvDialog.tsx:251](../frontend/src/components/invoices/ExportCsvDialog.tsx#L251)
- Evidence/reproduction — [Screenshot](qa/step10.6a/csv.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Streaming and sandbox terminology do not describe the content of the exported file.
- Proposed wording/interaction — Export invoices. Summary / Line items. Show active filters and the number of invoices being exported.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/invoices/ExportCsvDialog.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-054 — Reset demo explains browser storage internals

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `Only local <code className="font-mono text-[11px]">sessionStorage</code> sandbox state in`. [frontend/src/contexts/DemoSandboxContext.tsx:126](../frontend/src/contexts/DemoSandboxContext.tsx#L126)
- Evidence/reproduction — [Screenshot](qa/step10.6a/reset-demo.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The safety consequence matters; the browser storage API does not.
- Proposed wording/interaction — Reset demo? Your changes in this tab will be removed and sample invoices restored. Your account data will not change.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/contexts/DemoSandboxContext.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-055 — Cold-start helper reveals hosts and promises a few seconds

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `The free-tier API or serverless database is resuming after idle sleep. Your dashboard will`. [frontend/src/components/dashboard/DashboardStates.tsx:19](../frontend/src/components/dashboard/DashboardStates.tsx#L19)
- Evidence/reproduction — [Screenshot](qa/step10.6a/controlled-loading.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Observed wake is about43 seconds, so a few-seconds promise is inaccurate.
- Proposed wording/interaction — Loading your workspace. This may take up to a minute on this demo. If it does not finish, try again.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/dashboard/DashboardStates.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-056 — Shared error component makes internal codes prominent

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `{errorCode}`. [frontend/src/components/ui/error-state.tsx:44](../frontend/src/components/ui/error-state.tsx#L44)
- Evidence/reproduction — [Screenshot](qa/step10.6a/controlled-error.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Codes compete with the error explanation on every data-driven route.
- Proposed wording/interaction — Describe the failed task and recovery action. Optional support reference goes in secondary details.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/ui/error-state.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-057 — Render failure action is an implementation term

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `Retry Render`. [frontend/src/components/feedback/ErrorBoundary.tsx:59](../frontend/src/components/feedback/ErrorBoundary.tsx#L59)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Render is ambiguous to ordinary users and confused with the hosting provider.
- Proposed wording/interaction — Try again. If route recovery requires a reload, label Reload page and explain unsaved work implications.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/feedback/ErrorBoundary.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-058 — Session-expiry wording describes discarded memory state

**Confirmed · P1 · Medium · Complexity S**

- Existing source anchor — `{sessionExpiredReason} Any unsaved in-memory workspace state has been cleared for`. [frontend/src/components/auth/SessionExpiredDialog.tsx:47](../frontend/src/components/auth/SessionExpiredDialog.tsx#L47)
- Evidence/reproduction — Source-confirmed; runtime state listed in coverage matrix. Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The current text is technical and the user needs to understand the fate of edits.
- Proposed wording/interaction — You have been signed out. Sign in again to continue. Clearly state whether unsaved changes can be recovered.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/auth/SessionExpiredDialog.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-059 — Not-found page exposes routing terminology

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `description="The requested route does not exist in InvoiceFlow AI. Return to the workspace root to continue."`. [frontend/src/pages/NotFoundPage.tsx:18](../frontend/src/pages/NotFoundPage.tsx#L18)
- Evidence/reproduction — [Screenshot](qa/step10.6a/not-found.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Route and workspace root are implementation terms.
- Proposed wording/interaction — This page is unavailable. Go to invoices or return to the overview.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/NotFoundPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-060 — Custom tabs lack the expected tab keyboard pattern

**Confirmed · P2 · Low · Complexity M**

- Existing source anchor — `role="tablist"`. [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:85](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L85)
- Evidence/reproduction — [Screenshot](qa/step10.6a/review-fields.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Role tab widgets advertise keyboard behavior that these onClick-only buttons do not implement.
- Proposed wording/interaction — Use the existing accessible tab primitive or add arrow-key navigation, active roving focus, associated panels and visible focus.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-061 — Four-decimal display and repeated line totals make review dense

**UX recommendation · P2 · Low · Complexity M**

- Existing source anchor — `Qty × Rate = {formatCurrency(rowMath.expectedLineTotal, currency)}`. [frontend/src/components/review/LineItemsEditor.tsx:177](../frontend/src/components/review/LineItemsEditor.tsx#L177)
- Evidence/reproduction — [Screenshot](qa/step10.6a/mobile-review.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Four places on every whole quantity/rate slow visual scanning; precision must not be changed.
- Proposed wording/interaction — Keep stored precision. Format non-edit quantities/rates compactly; show full precision on focus or where a fractional value needs it.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/LineItemsEditor.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

### UX-062 — Mobile review duplicates navigation and validation summaries

**UX recommendation · P2 · Low · Complexity M**

- Existing source anchor — `{/* Mobile (< 768px) Top Segmented Mode Tabs (Figma R-02: Fields & Math \| Document \| Audit \| JSON) */}`. [frontend/src/pages/InvoiceReviewPage.tsx:450](../frontend/src/pages/InvoiceReviewPage.tsx#L450)
- Evidence/reproduction — [Screenshot](qa/step10.6a/mobile-review.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — The 390px capture shows a section row plus repeated inner section tabs and long alert stacks before fields.
- Proposed wording/interaction — Retain one mobile section switcher and a concise issue count; remove duplicate nested tabs only after testing the existing DOM/focus contracts.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/pages/InvoiceReviewPage.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-063 — Public file dropzone invites an action that never processes that file

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `<AlertTitle>Demo Mode Safeguard</AlertTitle>`. [frontend/src/components/upload/FileDropzoneCard.tsx:263](../frontend/src/components/upload/FileDropzoneCard.tsx#L263)
- Evidence/reproduction — [Screenshot](qa/step10.6a/demo-sample-selection.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Visitors drag in an invoice expecting processing, then must replace it with a sample or sign in.
- Proposed wording/interaction — Make Choose a sample the main demo action. If local file validation stays, label it Check file format only before file selection.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/upload/FileDropzoneCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions.

### UX-064 — Profile field help exposes MVP and audit actor internals

**Confirmed · P2 · Low · Complexity S**

- Existing source anchor — `<Label htmlFor="profile-email">Email Address (Read-only in MVP)</Label>`. [frontend/src/components/settings/ProfileDetailsCard.tsx:205](../frontend/src/components/settings/ProfileDetailsCard.tsx#L205)
- Evidence/reproduction — [Screenshot](qa/step10.6a/profile.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — Implementation scope labels should not appear as form semantics.
- Proposed wording/interaction — Email address. This email cannot be changed here. Name help: This name appears in activity history.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/settings/ProfileDetailsCard.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Retain labels, validation, CSRF, refresh/revocation and safe redirects.

### UX-065 — Provider-score use in sample review implies measured extraction

**Confirmed · P1 · Medium · Complexity M**

- Existing source anchor — `? `AI Confidence: ${confidencePct}``. [frontend/src/components/review/ReviewStepHeader.tsx:105](../frontend/src/components/review/ReviewStepHeader.tsx#L105)
- Evidence/reproduction — [Screenshot](qa/step10.6a/mobile-review.png). Open the route/component's relevant demo, enabled-private or disabled-hosted state as specified in the route coverage matrix.
- Why it matters and customer impact — An unqualified98% next to a deterministic sample can be mistaken for measured model performance.
- Proposed wording/interaction — In demo mode hide the score or label Sample extraction score with an explanation that it is illustrative. Never call it accuracy.
- Implementation boundary and affected components — presentation/state changes in `frontend/src/components/review/ReviewStepHeader.tsx` and its existing callers/tests. Reuse the shared vocabulary, capability and error presenters in the plan; keep identifiers, math, authorization and persisted records intact.
- Required regression checks — Assert business wording and recovery action; preserve error/enum values, ownership and financial-rule regression assertions. Check required/missing/zero/negative/multi-currency cases, duplicate gates and immutable terminal decisions.

## Comprehensive technical-content disposition inventory

The source sweep parsed2070 candidate JSX/text/property nodes across pages, shared components, hooks, contexts and formatting libraries, excluding tests and the dev showcase. It selected **127 technical-content occurrences** for human disposition. These are occurrences, not additional issue counts. Dynamic render sites, raw validation mappings and nontechnical wording are covered in the findings above and error table below. Internal-only keys caught by the extractor are labelled Retain internally and excluded from the61 confirmed issue count. Comments/imports/library use by themselves are not customer-facing defects.

| ID | Exact current text/expression | Source | Disposition | Proposed copy/interaction | Related issue families |
|---|---|---|---|---|---|
| COPY-001 | Synthetic Data | [frontend/src/pages/AuditLogPage.tsx:251](../frontend/src/pages/AuditLogPage.tsx#L251) | 2 — Consolidate | Use one persistent Demo mode indicator and a concise sample-data disclosure; remove repeated badges. | UX-050 |
| COPY-002 | Inspect seeded synthetic invoice compliance events merged live with your browser sandbox mutations. | [frontend/src/pages/AuditLogPage.tsx:256](../frontend/src/pages/AuditLogPage.tsx#L256) | 2 — Rewrite | Explore sample invoices, review issues and inspect invoice activity. | UX-050 |
| COPY-003 | Chronological ledger-level trail of uploads, edits, deterministic validations, duplicate overrides, approvals, rejections, and deletions. | [frontend/src/pages/AuditLogPage.tsx:257](../frontend/src/pages/AuditLogPage.tsx#L257) | 2 — Rewrite | Check amounts and possible duplicates. Highlight any issue needing review. | UX-050 |
| COPY-004 | Synthetic demo events were cleared in this browser session. Reset the demo sandbox or explore invoices to generate new events. | [frontend/src/pages/AuditLogPage.tsx:505](../frontend/src/pages/AuditLogPage.tsx#L505) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | UX-050 |
| COPY-005 | Access your isolated workspace, Gemini extraction queue, and persistent audit ledger. | [frontend/src/pages/auth/LoginPage.tsx:104](../frontend/src/pages/auth/LoginPage.tsx#L104) | 2 — Capability-aware rewrite | Hosted: Live invoice processing is unavailable here. Explore sample invoices in demo mode. Enabled local: Upload an invoice to extract and review its details. | UX-002, UX-008 |
| COPY-006 | Session expires in 15m (auto-refreshes up to 7d via HttpOnly cookie). | [frontend/src/pages/auth/LoginPage.tsx:184](../frontend/src/pages/auth/LoginPage.tsx#L184) | 4 — Technical documentation | Remove the routine timestamp/mechanism from the form; show Sign in again when a session expires. | UX-002, UX-008 |
| COPY-007 | Provision your isolated private workspace with Gemini extraction and persistent audit logs. New accounts start empty â€” synthetic Public Demo invoices stay in the demo sandbox. | [frontend/src/pages/auth/RegisterPage.tsx:126](../frontend/src/pages/auth/RegisterPage.tsx#L126) | 2 — Capability-aware rewrite | Hosted: Live invoice processing is unavailable here. Explore sample invoices in demo mode. Enabled local: Upload an invoice to extract and review its details. | UX-003 |
| COPY-008 | Single-use token required | [frontend/src/pages/auth/ResetPasswordPage.tsx:166](../frontend/src/pages/auth/ResetPasswordPage.tsx#L166) | 2 — Rewrite | Reset link verified / This reset link is invalid or expired, according to state. | UX-010, UX-011 |
| COPY-009 | Single-use reset token ready in memory | [frontend/src/pages/auth/ResetPasswordPage.tsx:199](../frontend/src/pages/auth/ResetPasswordPage.tsx#L199) | 2 — Rewrite | Reset link verified / This reset link is invalid or expired, according to state. | UX-010, UX-011 |
| COPY-010 | Synthetic Data | [frontend/src/pages/DashboardPage.tsx:133](../frontend/src/pages/DashboardPage.tsx#L133) | 2 — Consolidate | Use one persistent Demo mode indicator and a concise sample-data disclosure; remove repeated badges. | UX-020, UX-021 |
| COPY-011 | Synthetic seeded workspace â€” monitor validation exceptions, duplicate risks, and approved spend. | [frontend/src/pages/DashboardPage.tsx:139](../frontend/src/pages/DashboardPage.tsx#L139) | 2 — Rewrite | Explore sample invoices, review issues and inspect invoice activity. | UX-020, UX-021 |
| COPY-012 | Public Demo Sandbox (Session-Only Edits) | [frontend/src/pages/InvoiceReviewPage.tsx:374](../frontend/src/pages/InvoiceReviewPage.tsx#L374) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-062 |
| COPY-013 | raw_json | [frontend/src/pages/InvoiceReviewPage.tsx:462](../frontend/src/pages/InvoiceReviewPage.tsx#L462) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | UX-062 |
| COPY-014 | JSON | [frontend/src/pages/InvoiceReviewPage.tsx:462](../frontend/src/pages/InvoiceReviewPage.tsx#L462) | 4 — Technical documentation or secondary diagnostics | Remove from primary review tabs. Optional support disclosure: Technical extraction details. | UX-062 |
| COPY-015 | Synthetic Data | [frontend/src/pages/InvoicesPage.tsx:181](../frontend/src/pages/InvoicesPage.tsx#L181) | 2 — Consolidate | Use one persistent Demo mode indicator and a concise sample-data disclosure; remove repeated badges. | UX-024, UX-025 |
| COPY-016 | Search, filter, sort, and inspect seeded synthetic invoices in an isolated demo sandbox. | [frontend/src/pages/InvoicesPage.tsx:186](../frontend/src/pages/InvoicesPage.tsx#L186) | 2 — Rewrite | Explore sample invoices, review issues and inspect invoice activity. | UX-024, UX-025 |
| COPY-017 | Password rotated cleanly. Other device sessions and prior refresh tokens have been revoked. | [frontend/src/pages/settings/ProfileSettingsPage.tsx:166](../frontend/src/pages/settings/ProfileSettingsPage.tsx#L166) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-012, UX-017 |
| COPY-018 | All active refresh sessions and access tokens were revoked. | [frontend/src/pages/settings/ProfileSettingsPage.tsx:177](../frontend/src/pages/settings/ProfileSettingsPage.tsx#L177) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-012, UX-017 |
| COPY-019 | Deterministic math or required-field validation failed | [frontend/src/components/dashboard/AttentionQueueCard.tsx:30](../frontend/src/components/dashboard/AttentionQueueCard.tsx#L30) | 2 — Rewrite | Check amounts and possible duplicates. Highlight any issue needing review. | Shared vocabulary / internal exclusion |
| COPY-020 | `Passed deterministic math Â· Ready for human review (${formatIsoDateDisplay(item.invoice_date)})` | [frontend/src/components/dashboard/AttentionQueueCard.tsx:47](../frontend/src/components/dashboard/AttentionQueueCard.tsx#L47) | 2 — Rewrite | Checks passed. Review the invoice before approving. | Shared vocabulary / internal exclusion |
| COPY-021 | The free-tier API or serverless database is resuming after idle sleep. Your dashboard will populate automatically in a few seconds. | [frontend/src/components/dashboard/DashboardStates.tsx:19](../frontend/src/components/dashboard/DashboardStates.tsx#L19) | 2 — Rewrite | Loading your workspace. This demo may take up to a minute to open. | UX-055 |
| COPY-022 | Upload your first PDF or image invoice to run Gemini structured extraction, deterministic Decimal validation, duplicate detection, and audit logging. | [frontend/src/components/dashboard/DashboardStates.tsx:126](../frontend/src/components/dashboard/DashboardStates.tsx#L126) | 2 — Capability-aware rewrite | Enabled: Upload your first invoice. Hosted disabled: Live processing is unavailable. Try sample invoices. | UX-055 |
| COPY-023 | Try a synthetic invoice sample or reset the Public Demo sandbox to explore seeded accounting analytics. | [frontend/src/components/dashboard/DashboardStates.tsx:127](../frontend/src/components/dashboard/DashboardStates.tsx#L127) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | UX-055 |
| COPY-024 | This hides the synthetic invoice from your visitor-scoped browser sandbox. Use Reset Demo at any time to restore it. | [frontend/src/components/invoices/DeleteInvoiceDialog.tsx:61](../frontend/src/components/invoices/DeleteInvoiceDialog.tsx#L61) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | Shared vocabulary / internal exclusion |
| COPY-025 | Demo Sandbox CSV | [frontend/src/components/invoices/ExportCsvDialog.tsx:251](../frontend/src/components/invoices/ExportCsvDialog.tsx#L251) | 2 — Rewrite | Your invoices / Demo invoices | UX-053 |
| COPY-026 | No synthetic demo invoices available | [frontend/src/components/invoices/InvoiceManagementStates.tsx:93](../frontend/src/components/invoices/InvoiceManagementStates.tsx#L93) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-005 |
| COPY-027 | Upload your first PDF or image invoice to populate your private ledger with structured Gemini extraction, validation alerts, and audit history. | [frontend/src/components/invoices/InvoiceManagementStates.tsx:97](../frontend/src/components/invoices/InvoiceManagementStates.tsx#L97) | 2 — Capability-aware rewrite | Enabled: Upload your first invoice. Hosted disabled: Live processing is unavailable. Try sample invoices. | UX-005 |
| COPY-028 | All synthetic sandbox records have been cleared or removed. Reset the Public Demo sandbox to restore the initial dataset. | [frontend/src/components/invoices/InvoiceManagementStates.tsx:98](../frontend/src/components/invoices/InvoiceManagementStates.tsx#L98) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | UX-005 |
| COPY-029 | ` Â· Due ${formatIsoDateDisplay(inv.due_date)}` | [frontend/src/components/invoices/InvoiceTable.tsx:318](../frontend/src/components/invoices/InvoiceTable.tsx#L318) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | Shared vocabulary / internal exclusion |
| COPY-030 | Synthetic Demo | [frontend/src/components/invoices/InvoiceTable.tsx:368](../frontend/src/components/invoices/InvoiceTable.tsx#L368) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | Shared vocabulary / internal exclusion |
| COPY-031 | Private AI invoice triage &amp; deterministic verification. | [frontend/src/components/layout/AuthLayout.tsx:52](../frontend/src/components/layout/AuthLayout.tsx#L52) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-001, UX-007 |
| COPY-032 | Sign in to access your isolated workspace, live Gemini PDF/image extraction, and persistent PostgreSQL ledger. | [frontend/src/components/layout/AuthLayout.tsx:55](../frontend/src/components/layout/AuthLayout.tsx#L55) | 2 — Capability-aware rewrite | Hosted: Live invoice processing is unavailable here. Explore sample invoices in demo mode. Enabled local: Upload an invoice to extract and review its details. | UX-001, UX-007 |
| COPY-033 | OWASP Argon2id password hashing (zero plaintext credentials) | [frontend/src/components/layout/AuthLayout.tsx:64](../frontend/src/components/layout/AuthLayout.tsx#L64) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-001, UX-007 |
| COPY-034 | 15m in-memory PyJWT + rotating HttpOnly refresh cookies | [frontend/src/components/layout/AuthLayout.tsx:68](../frontend/src/components/layout/AuthLayout.tsx#L68) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-001, UX-007 |
| COPY-035 | Strict user_id isolation across invoices, vendors &amp; audit logs | [frontend/src/components/layout/AuthLayout.tsx:72](../frontend/src/components/layout/AuthLayout.tsx#L72) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-001, UX-007 |
| COPY-036 | Public Demo Sandbox isolated synthetic workspace | [frontend/src/components/layout/SidebarNav.tsx:235](../frontend/src/components/layout/SidebarNav.tsx#L235) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-019 |
| COPY-037 | Demo Sandbox (Synthetic Â· v1.0 MVP) | [frontend/src/components/layout/SidebarNav.tsx:254](../frontend/src/components/layout/SidebarNav.tsx#L254) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-019 |
| COPY-038 | Demo Sandbox (Synthetic) | [frontend/src/components/layout/SidebarNav.tsx:275](../frontend/src/components/layout/SidebarNav.tsx#L275) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-019 |
| COPY-039 | Public Demo Sandbox | [frontend/src/components/layout/TopContextBar.tsx:129](../frontend/src/components/layout/TopContextBar.tsx#L129) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-018 |
| COPY-040 | Unauthenticated mode using synthetic invoices only. Edits remain isolated to your browser. | [frontend/src/components/layout/TopContextBar.tsx:136](../frontend/src/components/layout/TopContextBar.tsx#L136) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-018 |
| COPY-041 | Deterministic exact file hash or normalized vendor/invoice-number matching triggered. Review candidate records before overriding or rejecting. | [frontend/src/components/review/DuplicateComparisonPanel.tsx:160](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L160) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-047 |
| COPY-042 | null | [frontend/src/components/review/DuplicateComparisonPanel.tsx:284](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L284) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-047 |
| COPY-043 | null | [frontend/src/components/review/DuplicateComparisonPanel.tsx:287](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L287) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-047 |
| COPY-044 | null | [frontend/src/components/review/DuplicateComparisonPanel.tsx:295](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L295) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-047 |
| COPY-045 | null | [frontend/src/components/review/DuplicateComparisonPanel.tsx:298](../frontend/src/components/review/DuplicateComparisonPanel.tsx#L298) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-047 |
| COPY-046 | Zero values (0.00) are preserved distinctly from omitted fields (null) | [frontend/src/components/review/ExtractedInfoForm.tsx:55](../frontend/src/components/review/ExtractedInfoForm.tsx#L55) | 3 — Contextual help | Use Not provided for missing amounts. Show0.00 only when supplied; explain only when relevant. | UX-040, UX-041, UX-042 |
| COPY-047 | USD / EUR (or null) | [frontend/src/components/review/ExtractedInfoForm.tsx:173](../frontend/src/components/review/ExtractedInfoForm.tsx#L173) | 2 — Rewrite | Select invoice currency | UX-040, UX-041, UX-042 |
| COPY-048 | Not detected (null) | [frontend/src/components/review/ExtractedInfoForm.tsx:299](../frontend/src/components/review/ExtractedInfoForm.tsx#L299) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-040, UX-041, UX-042 |
| COPY-049 | Raw AI JSON | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:134](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L134) | 4 — Technical documentation or secondary diagnostics | Remove from primary review tabs. Optional support disclosure: Technical extraction details. | UX-045, UX-060 |
| COPY-050 | raw_json | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:183](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L183) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | UX-045, UX-060 |
| COPY-051 | Raw Extraction JSON | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:186](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L186) | 4 — Technical documentation or secondary diagnostics | Remove from primary review tabs. Optional support disclosure: Technical extraction details. | UX-045, UX-060 |
| COPY-052 | invoice-raw-json | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:188](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L188) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | UX-045, UX-060 |
| COPY-053 | Copy JSON | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:212](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L212) | 4 — Technical documentation or secondary diagnostics | Remove from primary review tabs. Optional support disclosure: Technical extraction details. | UX-045, UX-060 |
| COPY-054 | No raw extraction JSON recorded for this invoice. | [frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx:225](../frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx#L225) | 4 — Technical documentation or secondary diagnostics | Remove from primary review tabs. Optional support disclosure: Technical extraction details. | UX-045, UX-060 |
| COPY-055 | `Synthetic Facsimile â€¢ ${effectiveFilename}` | [frontend/src/components/review/InvoiceDocumentViewer.tsx:89](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L89) | 2 — Rewrite | Sample document | UX-043, UX-044 |
| COPY-056 | To satisfy zero-storage privacy and free-tier memory constraints, raw uploaded bytes were discarded after AI extraction. Document integrity is verified by its SHA-256 fingerprint: | [frontend/src/components/review/InvoiceDocumentViewer.tsx:255](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L255) | 2 — Rewrite | Original file unavailable. Attach a copy for comparison; it stays in this browser and is not uploaded. | UX-043, UX-044 |
| COPY-057 | document-sha256 | [frontend/src/components/review/InvoiceDocumentViewer.tsx:271](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L271) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | UX-043, UX-044 |
| COPY-058 | SHA-256: | [frontend/src/components/review/InvoiceDocumentViewer.tsx:273](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L273) | 3 — Contextual help / documentation | Show file type, size and five-page limit. Move fingerprint and parser details into optional document details/documentation. | UX-043, UX-044 |
| COPY-059 | Synthetic Facsimile | [frontend/src/components/review/InvoiceDocumentViewer.tsx:327](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L327) | 2 — Rewrite | Sample document | UX-043, UX-044 |
| COPY-060 | SHA-256 Digest: | [frontend/src/components/review/InvoiceDocumentViewer.tsx:450](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L450) | 3 — Contextual help / documentation | Show file type, size and five-page limit. Move fingerprint and parser details into optional document details/documentation. | UX-043, UX-044 |
| COPY-061 | Public Demo synthetic fixture | [frontend/src/components/review/InvoiceDocumentViewer.tsx:458](../frontend/src/components/review/InvoiceDocumentViewer.tsx#L458) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | UX-043, UX-044 |
| COPY-062 | null | [frontend/src/components/review/LedgerInputField.tsx:78](../frontend/src/components/review/LedgerInputField.tsx#L78) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-038, UX-039 |
| COPY-063 | Total Missing (null) | [frontend/src/components/review/LineItemsEditor.tsx:162](../frontend/src/components/review/LineItemsEditor.tsx#L162) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-061 |
| COPY-064 | null | [frontend/src/components/review/LineItemsEditor.tsx:241](../frontend/src/components/review/LineItemsEditor.tsx#L241) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-061 |
| COPY-065 | null | [frontend/src/components/review/LineItemsEditor.tsx:275](../frontend/src/components/review/LineItemsEditor.tsx#L275) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-061 |
| COPY-066 | null | [frontend/src/components/review/LineItemsEditor.tsx:309](../frontend/src/components/review/LineItemsEditor.tsx#L309) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-061 |
| COPY-067 | null | [frontend/src/components/review/LineItemsEditor.tsx:343](../frontend/src/components/review/LineItemsEditor.tsx#L343) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-061 |
| COPY-068 | Edits (PATCH), re-validation, rejection, and deletions are blocked (409 CONFLICT) to preserve immutable accounting audit records. | [frontend/src/components/review/ValidationIssuesPanel.tsx:151](../frontend/src/components/review/ValidationIssuesPanel.tsx#L151) | 2 — Rewrite | This invoice is locked after approval or rejection. Its details and activity remain available. | UX-037 |
| COPY-069 | This invoice is locked and read-only (409 CONFLICT). Extracted metadata, line items, and audit history remain preserved. | [frontend/src/components/review/ValidationIssuesPanel.tsx:174](../frontend/src/components/review/ValidationIssuesPanel.tsx#L174) | 2 — Rewrite | This invoice is locked after approval or rejection. Its details and activity remain available. | UX-037 |
| COPY-070 | All deterministic accounting checks passed | [frontend/src/components/review/ValidationIssuesPanel.tsx:274](../frontend/src/components/review/ValidationIssuesPanel.tsx#L274) | 2 — Rewrite | Checks passed. Review the invoice before approving. | UX-037 |
| COPY-071 | Simulating approval in Public Demo Sandbox (sessionStorage only â€” zero backend database writes). | [frontend/src/components/review/WorkflowDecisionModals.tsx:71](../frontend/src/components/review/WorkflowDecisionModals.tsx#L71) | 2 — Rewrite | Demo invoice approved / Demo invoice rejected. Changes are temporary in this tab. | UX-046, UX-048 |
| COPY-072 | Approval marks this invoice verified for accounting records and permanently locks edits (409 Conflict). It does not execute any payment, transfer, or settlement. | [frontend/src/components/review/WorkflowDecisionModals.tsx:108](../frontend/src/components/review/WorkflowDecisionModals.tsx#L108) | 2 — Rewrite | This invoice is locked after approval or rejection. Its details and activity remain available. | UX-046, UX-048 |
| COPY-073 | Simulating duplicate override approval in Public Demo Sandbox (session-only). | [frontend/src/components/review/WorkflowDecisionModals.tsx:223](../frontend/src/components/review/WorkflowDecisionModals.tsx#L223) | 2 — Rewrite | Demo invoice approved / Demo invoice rejected. Changes are temporary in this tab. | UX-046, UX-048 |
| COPY-074 | Simulating permanent rejection in Public Demo Sandbox (session-only; zero backend writes). | [frontend/src/components/review/WorkflowDecisionModals.tsx:401](../frontend/src/components/review/WorkflowDecisionModals.tsx#L401) | 2 — Rewrite | Demo invoice approved / Demo invoice rejected. Changes are temporary in this tab. | UX-046, UX-048 |
| COPY-075 | Once rejected, edits, re-validation, and approvals are permanently blocked (409 Conflict) while audit logs and extracted records stay preserved. | [frontend/src/components/review/WorkflowDecisionModals.tsx:402](../frontend/src/components/review/WorkflowDecisionModals.tsx#L402) | 2 — Rewrite | This invoice is locked after approval or rejection. Its details and activity remain available. | UX-046, UX-048 |
| COPY-076 | Rotate your Argon2id password and revoke previously issued refresh sessions. | [frontend/src/components/settings/ChangePasswordCard.tsx:156](../frontend/src/components/settings/ChangePasswordCard.tsx#L156) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-013, UX-014, UX-015 |
| COPY-077 | Password &amp; tokens rotated | [frontend/src/components/settings/ChangePasswordCard.tsx:171](../frontend/src/components/settings/ChangePasswordCard.tsx#L171) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-013, UX-014, UX-015 |
| COPY-078 | token_version | [frontend/src/components/settings/ChangePasswordCard.tsx:305](../frontend/src/components/settings/ChangePasswordCard.tsx#L305) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-013, UX-014, UX-015 |
| COPY-079 | , revokes all prior refresh tokens across other browsers and devices, and issues fresh tokens for this active session. Every older access token fails with HTTP 401 on its next request. Use | [frontend/src/components/settings/ChangePasswordCard.tsx:305](../frontend/src/components/settings/ChangePasswordCard.tsx#L305) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-013, UX-014, UX-015 |
| COPY-080 | Update Password &amp; Rotate Tokens | [frontend/src/components/settings/ChangePasswordCard.tsx:348](../frontend/src/components/settings/ChangePasswordCard.tsx#L348) | 4 — Technical documentation | Change password. Other signed-in devices will be signed out. You stay signed in here unless you choose Sign out everywhere. | UX-013, UX-014, UX-015 |
| COPY-081 | Access Token Expires: | [frontend/src/components/settings/ProfileDetailsCard.tsx:242](../frontend/src/components/settings/ProfileDetailsCard.tsx#L242) | 4 — Technical documentation | Remove the routine timestamp/mechanism from the form; show Sign in again when a session expires. | UX-016, UX-064 |
| COPY-082 | Multi-currency EUR â€¢ due_date=null | [frontend/src/components/upload/DemoSampleFixtureList.tsx:22](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L22) | 2 — Rewrite | EUR invoice • Payment due date missing | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-083 | Blocking TOTAL_MISMATCH (+$90.00) | [frontend/src/components/upload/DemoSampleFixtureList.tsx:32](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L32) | 2 — Rewrite | Invoice total does not match. Show the actual currency-aware difference and Review amounts. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-084 | user_id | [frontend/src/components/upload/DemoSampleFixtureList.tsx:68](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L68) | 4 — Technical documentation | Your invoices are private to your account. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-085 | 1. Magic-Byte &amp; 5-Page Container Gate | [frontend/src/components/upload/DemoSampleFixtureList.tsx:81](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L81) | 3 — Contextual help / documentation | Show file type, size and five-page limit. Move fingerprint and parser details into optional document details/documentation. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-086 | Verifies PDF/PNG/JPEG structure, SHA-256 fingerprint, unencrypted container, and at most 5 PDF pages before extraction. | [frontend/src/components/upload/DemoSampleFixtureList.tsx:84](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L84) | 3 — Contextual help / documentation | Show file type, size and five-page limit. Move fingerprint and parser details into optional document details/documentation. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-087 | 2. Gemini Strict JSON Schema | [frontend/src/components/upload/DemoSampleFixtureList.tsx:96](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L96) | 2 — Task-level rewrite | Reading invoice details… / Invoice details ready for review. Use a clearly labelled Sample result for demo output. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-088 | null | [frontend/src/components/upload/DemoSampleFixtureList.tsx:100](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L100) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-089 | 3. Deterministic Decimal &amp; Duplicate Audit | [frontend/src/components/upload/DemoSampleFixtureList.tsx:114](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L114) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-090 | Or Try Public Demo Synthetic Fixtures (No Auth Needed) | [frontend/src/components/upload/DemoSampleFixtureList.tsx:133](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L133) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-091 | Instant deterministic replay stored only in your browser sessionâ€”zero Gemini API cost and zero database mutation. | [frontend/src/components/upload/DemoSampleFixtureList.tsx:136](../frontend/src/components/upload/DemoSampleFixtureList.tsx#L136) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | UX-026, UX-027, UX-028, UX-029, UX-031 |
| COPY-092 | Drop PDF, PNG, or JPEG invoice here (max 5 MB, max 5 PDF pages). Validated via magic bytes &amp; | [frontend/src/components/upload/FileDropzoneCard.tsx:141](../frontend/src/components/upload/FileDropzoneCard.tsx#L141) | 3 — Contextual help / documentation | Show file type, size and five-page limit. Move fingerprint and parser details into optional document details/documentation. | UX-004, UX-030, UX-063 |
| COPY-093 | pypdf | [frontend/src/components/upload/FileDropzoneCard.tsx:142](../frontend/src/components/upload/FileDropzoneCard.tsx#L142) | 3 — Contextual help / documentation | Show file type, size and five-page limit. Move fingerprint and parser details into optional document details/documentation. | UX-004, UX-030, UX-063 |
| COPY-094 | Use synthetic or non-confidential documents only. Files are sent to Google Gemini's free tier, which may use inputs and outputs to improve its products. Original files are not stored by InvoiceFlow; extracted fields remain in your workspace. | [frontend/src/components/upload/FileDropzoneCard.tsx:256](../frontend/src/components/upload/FileDropzoneCard.tsx#L256) | 2 — Rewrite, retain disclosure | Use sample or non-confidential invoices only. When live processing is available, files are sent to Google Gemini and may be used to improve its products. InvoiceFlow does not keep the original file. | UX-004, UX-030, UX-063 |
| COPY-095 | Public Demo uses synthetic documents. Local files are never sent to Google Gemini in Demo mode. | [frontend/src/components/upload/FileDropzoneCard.tsx:257](../frontend/src/components/upload/FileDropzoneCard.tsx#L257) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-004, UX-030, UX-063 |
| COPY-096 | Local files are validated only inside your browser and are never uploaded or sent to Gemini from Public Demo mode. Sign in to run live AI extraction, or choose a synthetic fixture on the right. | [frontend/src/components/upload/FileDropzoneCard.tsx:265](../frontend/src/components/upload/FileDropzoneCard.tsx#L265) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | UX-004, UX-030, UX-063 |
| COPY-097 | Upload a single PDF, PNG, or JPEG invoice (max 5 MB, max 5 pages) for schema-locked Gemini extraction and deterministic accounting validation. | [frontend/src/components/upload/UploadSampleModal.tsx:111](../frontend/src/components/upload/UploadSampleModal.tsx#L111) | 2 — Rewrite | Check amounts and possible duplicates. Highlight any issue needing review. | UX-032, UX-033 |
| COPY-098 | Inspect local file format validation or replay a synthetic demo invoice into your browser session without calling Google Gemini. | [frontend/src/components/upload/UploadSampleModal.tsx:112](../frontend/src/components/upload/UploadSampleModal.tsx#L112) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | UX-032, UX-033 |
| COPY-099 | Live AI extraction is intentionally disabled in this hosted portfolio. Choose a synthetic sample to explore extraction and review without Gemini processing. | [frontend/src/components/upload/UploadSampleModal.tsx:135](../frontend/src/components/upload/UploadSampleModal.tsx#L135) | 2 — Simplify, retain honesty | Live invoice processing is unavailable in this hosted demo. Try a sample invoice. | UX-032, UX-033 |
| COPY-100 | Live extraction availability could not be confirmed. Synthetic samples remain available without Gemini processing. Close and reopen to check again. | [frontend/src/components/upload/UploadSampleModal.tsx:136](../frontend/src/components/upload/UploadSampleModal.tsx#L136) | 2 — Split states | Pending: Checking availability… Failed: Unable to check invoice processing. Disabled: Live processing is unavailable on this hosted demo. | UX-032, UX-033 |
| COPY-101 | Sign out and try synthetic samples | [frontend/src/components/upload/UploadSampleModal.tsx:138](../frontend/src/components/upload/UploadSampleModal.tsx#L138) | 2 — Rewrite with consequence | Open demo mode. Explain sign-out and handle unsaved changes before switching. | UX-032, UX-033 |
| COPY-102 | Synthetic samples replay documented invoice fixtures in the public demo. Changes stay in your browser session and do not create private invoices. | [frontend/src/components/upload/UploadSampleModal.tsx:157](../frontend/src/components/upload/UploadSampleModal.tsx#L157) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | UX-032, UX-033 |
| COPY-103 | `${scopePrefix}:sandbox-base` | [frontend/src/hooks/useAuditLog.ts:72](../frontend/src/hooks/useAuditLog.ts#L72) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | Shared vocabulary / internal exclusion |
| COPY-104 | `${scopePrefix}:${JSON.stringify({ q: query.q ?? "", event_type: query.event_type ?? "", actor_type: query.actor_type ?? "", invoice_id: query.invoice_id ?? "", date_from: query.date_from ?? "", date_to: query.date_to ?? "", page: query.page ?? 1, page_size: query.page_size ?? DEFAULT_AUDIT_PAGE_SIZE, })}` | [frontend/src/hooks/useAuditLog.ts:75](../frontend/src/hooks/useAuditLog.ts#L75) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | Shared vocabulary / internal exclusion |
| COPY-105 | Live AI extraction is intentionally disabled in this hosted portfolio. Choose a synthetic sample without Gemini processing. | [frontend/src/hooks/useInvoiceExtraction.ts:97](../frontend/src/hooks/useInvoiceExtraction.ts#L97) | 2 — Simplify, retain honesty | Live invoice processing is unavailable in this hosted demo. Try a sample invoice. | UX-036 |
| COPY-106 | Google Gemini extraction service is unavailable or not configured on the server right now. | [frontend/src/hooks/useInvoiceExtraction.ts:214](../frontend/src/hooks/useInvoiceExtraction.ts#L214) | 2 — Rewrite | Invoice processing is temporarily unavailable. Try again later. | UX-036 |
| COPY-107 | Demo sandbox corrections saved | [frontend/src/hooks/useInvoiceReview.ts:503](../frontend/src/hooks/useInvoiceReview.ts#L503) | 2 — Rewrite | Changes saved in demo mode. | UX-049 |
| COPY-108 | Sandbox validation complete | [frontend/src/hooks/useInvoiceReview.ts:596](../frontend/src/hooks/useInvoiceReview.ts#L596) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-049 |
| COPY-109 | `Deterministic status: ${updated.validation_status}.` | [frontend/src/hooks/useInvoiceReview.ts:617](../frontend/src/hooks/useInvoiceReview.ts#L617) | 2 — Map display values | Checks complete. No issues found. / Checks complete. Review the highlighted issues. | UX-049 |
| COPY-110 | Save Changes first so deterministic validation verifies your edits before approval. | [frontend/src/hooks/useInvoiceReview.ts:700](../frontend/src/hooks/useInvoiceReview.ts#L700) | 2 — Rewrite | Check amounts and possible duplicates. Highlight any issue needing review. | UX-049 |
| COPY-111 | `${updatedDemo.invoice_number ?? updatedDemo.original_filename} marked Approved in browser Demo Sandbox (no database write).` | [frontend/src/hooks/useInvoiceReview.ts:723](../frontend/src/hooks/useInvoiceReview.ts#L723) | 2 — Rewrite | Demo invoice approved / Demo invoice rejected. Changes are temporary in this tab. | UX-049 |
| COPY-112 | `${updatedDemo.invoice_number ?? updatedDemo.original_filename} locked as Rejected in browser Demo Sandbox.` | [frontend/src/hooks/useInvoiceReview.ts:841](../frontend/src/hooks/useInvoiceReview.ts#L841) | 2 — Rewrite | Demo invoice approved / Demo invoice rejected. Changes are temporary in this tab. | UX-049 |
| COPY-113 | `${scopePrefix}:sandbox-base` | [frontend/src/hooks/useInvoicesList.ts:73](../frontend/src/hooks/useInvoicesList.ts#L73) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | Shared vocabulary / internal exclusion |
| COPY-114 | `${scopePrefix}:${JSON.stringify({ q: query.q ?? "", status: query.status ?? "", validation_status: query.validation_status ?? "", duplicate_status: query.duplicate_status ?? "", currency: query.currency ?? "", date_from: query.date_from ?? "", date_to: query.date_to ?? "", min_amount: query.min_amount ?? "", max_amount: query.max_amount ?? "", sort_by: query.sort_by ?? "created_at", sort_dir: query.sort_dir ?? "desc", page: query.page ?? 1, page_size: query.page_size ?? 20, })}` | [frontend/src/hooks/useInvoicesList.ts:76](../frontend/src/hooks/useInvoicesList.ts#L76) | 5 — Retain internally | No UI replacement. This is a tab key, test hook or cache key; do not rename internal contracts for a copy change. | Shared vocabulary / internal exclusion |
| COPY-115 | Sandbox Visitor | [frontend/src/lib/auditLog.ts:140](../frontend/src/lib/auditLog.ts#L140) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-051 |
| COPY-116 | null | [frontend/src/lib/auditLog.ts:175](../frontend/src/lib/auditLog.ts#L175) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | UX-051 |
| COPY-117 | Not detected (null) | [frontend/src/lib/decimal.ts:195](../frontend/src/lib/decimal.ts#L195) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | Shared vocabulary / internal exclusion |
| COPY-118 | Not detected (null) | [frontend/src/lib/decimal.ts:218](../frontend/src/lib/decimal.ts#L218) | 2 — Rewrite | Not provided / Total missing, depending on the field. Keep an entered zero as0.00. | Shared vocabulary / internal exclusion |
| COPY-119 | `Replayed synthetic fixture (${extraction.metadata.original_filename}) into Demo Sandbox.` | [frontend/src/lib/demoSandboxInvoices.ts:485](../frontend/src/lib/demoSandboxInvoices.ts#L485) | 2 — Rewrite | Try a sample invoice. It uses example data and does not process your file with AI. | Shared vocabulary / internal exclusion |
| COPY-120 | `Simulated update of ${Object.keys(changedFields).length} field(s) in session sandbox.` | [frontend/src/lib/demoSandboxInvoices.ts:639](../frontend/src/lib/demoSandboxInvoices.ts#L639) | 2 — Rewrite | Changes saved in demo mode. | Shared vocabulary / internal exclusion |
| COPY-121 | Demo sandbox reset | [frontend/src/contexts/DemoSandboxContext.tsx:67](../frontend/src/contexts/DemoSandboxContext.tsx#L67) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | UX-054 |
| COPY-122 | Synthetic demo workspace restored to initial state. | [frontend/src/contexts/DemoSandboxContext.tsx:68](../frontend/src/contexts/DemoSandboxContext.tsx#L68) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-054 |
| COPY-123 | Reset Demo Sandbox? | [frontend/src/contexts/DemoSandboxContext.tsx:106](../frontend/src/contexts/DemoSandboxContext.tsx#L106) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | UX-054 |
| COPY-124 | This will clear your temporary browser sandbox changes and restore the synthetic demo dataset to its clean baseline. | [frontend/src/contexts/DemoSandboxContext.tsx:109](../frontend/src/contexts/DemoSandboxContext.tsx#L109) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-054 |
| COPY-125 | Unsaved browser sandbox changes to discard: | [frontend/src/contexts/DemoSandboxContext.tsx:116](../frontend/src/contexts/DemoSandboxContext.tsx#L116) | 2 — Rewrite/consolidate | Demo mode. Sample invoices; your changes stay in this tab. Keep this explanation at meaningful entry/reset points. | UX-054 |
| COPY-126 | sessionStorage | [frontend/src/contexts/DemoSandboxContext.tsx:126](../frontend/src/contexts/DemoSandboxContext.tsx#L126) | 3 — Contextual help | Use task-level language; keep exact technical detail only in optional support help. Apply the linked issue-family recommendation. | UX-054 |
| COPY-127 | sandbox state in this browser tab is cleared. Shared synthetic seed data and registered private accounts are untouched. | [frontend/src/contexts/DemoSandboxContext.tsx:126](../frontend/src/contexts/DemoSandboxContext.tsx#L126) | 2 — Rewrite | Reset demo? Remove your changes in this tab and restore the sample invoices. Account data is unchanged. | UX-054 |

## Error propagation and display contract

Backend AppError/validation envelopes carry code/message/details. lib/api.ts turns them into ApiClientError. Hooks and authValidation.ts sometimes supply a safe mapped message but otherwise pass error.message through. ErrorState, progress and validation components then display codes alongside messages; ledger inputs and line rows repeat issue.code. AuditEventCard renders persisted event.summary. Presentation therefore needs both human message mapping and suppression of visible diagnostic codes; removing one badge alone does not fix the full path. Unknown messages must get a safe task-level fallback without raw exception text. No actual secret or stack trace was observed in this audit.

| Internal condition, retained internally | Proposed business message | Recovery and regression requirement |
|---|---|---|
| AUTH_REQUIRED / AUTH_TOKEN_EXPIRED / AUTH_TOKEN_INVALID | Sign in again to continue. | Safe return route, handle unsaved edits honestly; keep401 internally. |
| INVALID_CREDENTIALS | Email or password is incorrect. | Allow correction without exposing account existence. |
| INVALID_OR_EXPIRED_RESET_TOKEN | This reset link is invalid or has expired. | Request another link only where delivery exists; otherwise explain demo limitation. |
| CSRF_VALIDATION_FAILED | We could not verify this request. Reload the page and try again. | Keep security enforcement; never suggest disabling protection. |
| PASSWORD_RECOVERY_UNAVAILABLE | Password recovery is unavailable on this demo. | Back to sign in / Try demo; no successful-email claim. |
| LIVE_EXTRACTION_DISABLED | Live invoice processing is unavailable in this hosted demo. | Choose a sample; no actionable live upload. |
| AI_NOT_CONFIGURED / AI_CONFIGURATION_ERROR / provider503 | Invoice processing is temporarily unavailable. | Distinguish policy disabled from outage and avoid asserting that a file was processed. |
| RATE_LIMITED / EXTRACTION_BUSY / EXTRACTION_BUDGET_EXHAUSTED | Too many requests right now. Wait before trying again, or explore a sample. | Respect server retry policy; no uncontrolled loops. |
| REQUEST_TIMEOUT / NETWORK_ERROR | This is taking longer than expected. | Reads may retry; writes must reconcile whether the invoice was saved before retrying. |
| DATABASE_UNAVAILABLE / BACKEND_UNAVAILABLE | Your invoices could not be loaded. Try again shortly. | Keep existing data visible where safe and show bounded recovery; omit hosting topology. |
| PROXY_MISCONFIGURED / PROXY_AUTH_REQUIRED | This service is currently unavailable. | Customer cannot fix deployment secrets; diagnostic code belongs in support logs. |
| PAYLOAD_TOO_LARGE | Choose a file up to5 MB. | Keep selected filename or explain removal. |
| UNSUPPORTED_MEDIA_TYPE | Choose a PDF, JPG or PNG invoice. | Preserve MIME/magic checks and accessible field error. |
| PDF_PAGE_LIMIT_EXCEEDED / PDF_ENCRYPTED | Choose an unencrypted PDF with up to5 pages. | Offer another file; no parser/library name. |
| DOCUMENT_PERSISTENCE_DISABLED | Original file unavailable. Attach a copy for comparison. | Clearly say it stays locally and is not uploaded; no promise of durable retrieval. |
| MISSING_REQUIRED_FIELD | Add the missing invoice number/supplier/date/currency/total before approving. | Use mapped field name and Go to field focus. |
| MISSING_LINE_TOTAL / NO_LINE_ITEMS | Add the amount for line{n}. / Check the item details against the invoice. | Map nested field paths to row/field labels and preserve blocking versus warning severity. |
| LINE_TOTAL_MISMATCH / SUBTOTAL_MISMATCH / TOTAL_MISMATCH | Line{n}/Subtotal/Invoice total does not match. Calculated{amount}; entered{amount}; difference{amount}. | Keep Decimal/tolerance logic, currency and actual authoritative values. |
| NEGATIVE_AMOUNT | This field cannot be negative for the supported invoice workflow. | Map field label; do not imply credit-note support or clamp numbers. |
| DUE_BEFORE_INVOICE_DATE / INVALID_DATE_RANGE | Due date is before the invoice date. / Enter a supported invoice date. | Retain date boundaries and distinguish warning from blocker. |
| DUPLICATE_OVERRIDE_REQUIRED | This may be a duplicate. Compare the invoices and record why you want to approve it. | Keep explicit confirmation/reason; no single-click bypass. |
| Stale update conflict | This invoice changed while you were reviewing it. Review the latest version before saving again. | Preserve draft/reconciliation behavior; do not silently overwrite. |
| Approved/rejected mutation conflict | This invoice is already approved/rejected and cannot be edited. | Keep terminal lock and visible activity history. |
| Unknown status/code or raw exception | We could not complete this action. Check the invoice before trying again. | Use operation-specific safe fallback and optional support reference; retain internal code and sanitized logs. |

Do not change backend codes or historical audit rows to improve wording. A shared formatter should handle known codes and event types while retaining dynamic financial details. Existing supported user messages, file limits, currency codes, invoice identifiers, timestamps, privacy effects, changed-field before/after values and clear approval consequences should remain.


## Search-term coverage and exclusions

| Search family | Verified customer exposure | Disposition |
|---|---|---|
| Argon2id, PyJWT, HttpOnly, token rotation | Shared auth layout and profile/password/session copy | Explain account consequences, move mechanics to technical docs. |
| CSRF | Structured failure code and auth error path | Retain enforcement/code internally, show a request-verification recovery message. |
| PostgreSQL | Shared authentication value proposition | Remove provider/database claim from the form. |
| SQLAlchemy, FastAPI | No customer-facing occurrence verified in the audited render paths | Keep internal imports/docs; no rename/refactor. |
| Pydantic, Gemini model/prompt names | Enabled extraction/progress/result labels | Task-level progress, optional diagnostics; provider privacy disclosure retained where material. |
| API, HTTP codes, database mutation, sessionStorage | Loading/error, demo/confirmation and security messages | Rewrite user consequence, retain internal codes and diagnostics. |
| Fixtures, seeded data, deterministic replay | Sample entry/result, dashboard/list/activity descriptions | Sample invoice, Demo mode, Invoice details ready. |
| Magic bytes, pypdf, SHA-256 | Upload/file help and viewer footer | Keep types/page/size limits, move implementation detail to help/docs. |
| user_id | Shared auth layout and enabled upload pipeline | Your invoices are private to your account. |
| workspace_id | No verified displayed literal | Keep any internal identifiers; no customer-copy change assumed. |
| Raw enums and field names | Validation badges/messages, activity fallbacks, missing fields and raw-JSON tab | Presentation-only maps with safe unknown values. |
| Stack traces and exception class names | No actual stack trace or credential observed; generic error.message fallbacks remain an exposure path for unsuitable provider text | Harden customer mapping in the plan, do not claim a demonstrated secret leak. |
| Hosting/free-tier topology | Wake notice and privacy explanation | Explain expected delay and original-file availability. |

## Additional ordinary-language controls

These replacements supplement the technical-occurrence inventory. They are copy decisions within existing issue families, not extra issue counts. Review in context before implementation.

| Actual control/heading | Preferred display | Notes |
|---|---|---|
| Process Invoice ? AI Structured Extraction | Process invoice / Try a sample invoice | Mode-appropriate title, no claim of live AI for samples. |
| Live AI Upload (Authenticated User Workspace) | Upload invoice | Only when enabled; private-context badge does not need repeating. |
| Extracted Fields & Math | Invoice details | Keep checks visible with descriptive labels. |
| Audit Trail | Activity | Consistent with navigation/history; internal audit identifiers remain. |
| Raw AI JSON | Technical extraction details | Secondary support-only disclosure, not a main tab. |
| Re-validate | Check amounts | Keep exact existing validation action. |
| Auto-Sum Lines | Use line-item subtotal | Only if it still applies the line sum to subtotal; preserve explicit user action. |
| Add Row | Add line item | Preserve keyboard focus and announced row count. |
| Grand Total | Invoice total | Do not rename API fields or change amounts. |
| Currency (ISO 4217) | Currency | Keep USD/EUR values and accessible selection help. |
| Total Missing (null) | Total missing | Do not imply absent values are zero. |
| Blocking Error | Needs correction | Must still block approval when required. |
| Math Passed | Checks passed | Passing checks is not approval. |
| Approve Invoice | Approve invoice | Keep explicit confirmation and no-payment consequence. |
| Reject... | Reject invoice | A labelled confirmation explains the reason and lock. |
| Save Changes | Save changes | Preserve unsaved-state handling; case consistency only. |
| Profile Details | Profile | Remove canonical/account-record explanation; keep editable/read-only meanings. |
| Update Password & Rotate Tokens | Change password | Accurate effect in adjacent concise help. |
| Sign Out All Devices | Sign out everywhere | Clearly includes the current device. |
| Retry Render | Try again | Use Reload page if reload is the actual effect. |
| Page not found (404) | Page unavailable | User recovery first, code optional diagnostics. |
| Export Filtered Ledger to CSV | Export invoices | Keep active filters and layout in the dialog. |
| Private Workspace Stream | Your invoices | Describes exported content. |
| Reset Demo Sandbox? | Reset demo? | Scope and account-data safety remain explicit. |
| Copy JSON | Copy technical details | Only in optional support context, with a safe success announcement. |
