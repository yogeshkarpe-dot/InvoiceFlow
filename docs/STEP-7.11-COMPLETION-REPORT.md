# Step 7.11 recovery and completion report

Date: 2026-12-07. Scope: UI polish, responsive design, accessibility, and performance verification. No deployment or Step 8 work.

## Recovered state

HEAD was `293afc2` (`feat: add demo mode api routes, frontend sandbox components, and documentation`). The takeover began with 34 tracked working-tree changes and two untracked files. All were preserved, including the pre-existing deletion of the unused `RoutePlaceholderPage.tsx`. No commits or pushes were made.

The previous agent had already implemented route-level lazy loading, a bounded import retry, scoped error boundaries, lazy upload/chart/PDF dependencies, chart/table/PDF memoization, a 60-entry cache bound, Latin font subsets, reduced-motion CSS, heading/ARIA repairs, and minor layout polish. Its six new optimization tests were recovered. The tracker still described Step 7.9 at the top despite Step 7.10 evidence further down.

Read the repository contracts, PRD, architecture/schema/security docs, design handoff/tokens/brand, screen inventory, and frontend implementation/API/component mappings. Approved exported Figma references were available in the previous agent's scratch folder, including tablet review `8:108`; the design system was retained.

Recovered services: preview port 4173, Uvicorn port 8000 (`--workers 1`), PostgreSQL 18 test cluster port 55432. Health returned `database=ok`, `demo_seeded=true`, `gemini_configured=false`. No server was stopped or restarted. Process inspection used `netstat` plus scoped elevated process inspection after Windows denied CIM access in the sandbox.

## New fixes

- Restored document switching at 768–1023px: the former `md:hidden` tab control and `lg:block` document pane left no way to inspect the source at tablet widths.
- Restored focus to the opening control after imperative dialogs and the mobile navigation drawer close. Preserved caller-provided autofocus handlers.
- Bounded dialogs to the viewport with internal vertical scrolling, keeping long decision dialogs usable on short displays.
- Removed opacity reductions that made sample Run labels and success-toast descriptions fail contrast checks.
- Matched visible logo/avatar text and accessible names, retaining the artwork and spacing system.
- Added visible upload-chunk loading feedback and an explicit page-reload recovery option for exhausted lazy-import failures (React caches rejected lazy imports; render retry alone cannot recover them).
- Corrected the cache description: it evicts by insertion/update order, not read-based LRU. It remains bounded and workspace partitioned.
- Added two replayable production-preview audit scripts and this handover/evidence package. No application dependencies, API contracts, database schemas, auth rules, or business services changed.

## Bundle and performance

Measurements distinguish generated assets from route requests. Final chunk inventory is [bundle-summary.json](qa/step711/bundle-summary.json). Node `gzipSync` totals differ slightly from Vite's compression estimates.

| Asset | Minified bytes (approx.) | Vite gzip estimate |
|---|---:|---:|
| App entry | 160,339 | 48.70 kB |
| React/router shared vendor | 272,056 | 86.94 kB |
| Dashboard charts | 443,225 | 125.17 kB |
| Review route | 113,382 | 27.69 kB |
| PDF.js | 444,226 | 133.59 kB |
| PDF worker (separate resource) | 1,271,915 | ~380 kB using Node gzip |

All generated JS including the PDF worker totals approximately 2.99 MB minified / 0.89 MB gzip. This is **not** the initial login payload. Cold-cache login requests 165,111 bytes using individual-file Node gzip, with 169,042 bytes of observed browser transfer including request overhead, across shared and auth chunks; the charts, review, upload, PDF.js and worker are absent. Dashboard loads the chart chunk; a rendered PDF loads PDF.js and its worker. The build emits no bundle-size warning; its warning threshold was not raised.

Recovered historical Lighthouse evidence is summarized in [historical-lighthouse-summary.json](qa/step711/historical-lighthouse-summary.json), with timestamps, environment, and settings. It measured the old login monolith at 1,251,021 decoded bytes / 355,353 transferred bytes, and the recovered split login at 515,005 decoded bytes / 169,665 transferred bytes including request overhead. This is more precise than the approximate 1 MB / 303 kB handover warning. Historical artifacts were parsed, not rerun or represented as newly collected results.

| Lighthouse run | Performance / Accessibility | FCP | TBT | CLS |
|---|---|---:|---:|---:|
| Historical baseline mobile dashboard | 82 / 95 | 1,058 ms | 488 ms | 0.1431 |
| Historical optimized mobile dashboard | 96 / 100 | 759 ms | 217.5 ms | 0.0025 |
| Fresh desktop login | 100 / 100 | 209 ms | 0 ms | 0.0128 |
| Fresh mobile dashboard | 92 / 100 | 776 ms | 338.5 ms | 0.0025 |

Fresh reports: [desktop login](qa/step711/lighthouse-login-desktop.json), [mobile dashboard](qa/step711/lighthouse-dashboard-mobile.json). Lighthouse 13.7, Chrome 158 on Windows, local preview and warm backend, fresh browser storage, simulated desktop (1350×940, 40 ms RTT, 10,240 Kbps, CPU ×1) and default mobile (412×823, 150 ms RTT, 1,638.4 Kbps, CPU ×4). These are single lab runs and vary with host activity; they are not production SLAs. The initial sandboxed Lighthouse connection failed; an approved elevated local rerun succeeded. The mobile result leaves CPU headroom for later QA; no score was fabricated or warning suppressed.

## Browser, responsive, and accessibility verification

Evidence: [browser-results.json](qa/step711/browser-results.json), [flow-results.json](qa/step711/flow-results.json). The former includes resource requests, headings, overflow, axe findings, and keyboard/recovery assertions. The latter uses real APIs for synthetic demo and account flows, with explicit interception only for delayed requests and session-expiry simulation.

Seven required viewports: 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 390×844, 360×800. Login, registration, dashboard, invoice list, review, audit, and upload dialog produce 49 combinations; authenticated settings add seven. No unintended horizontal page overflow. Verified mobile cards/navigation, filter controls, charts, dialog scrolling, review fields/document tabs, and account forms. Representative screenshots use `*-1440.png`, `*-390.png`, `*-360.png`, plus `review-tablet-document.png`, `sample-approved.png`, `upload-recovery.png`, and `session-expired.png` in [qa/step711](qa/step711).

Interactive browser checks passed: synthetic extraction/progress; PDF canvas/worker; approval and locked fields; duplicate acknowledgement/reason gates and override; failed validation, correction and deterministic revalidation; rejection and locked fields; audit; downloaded CSV; second-visitor demo isolation; confirmed reset; registration into an empty private ledger; profile editing; logout/login; invalid file rejection and unconfigured-Gemini recovery; induced expired-session dialog with sign-in recovery.

Accessibility combines axe-core with real keyboard operations: skip link, visible focus, dialog trap/Escape/restoration, drawer trap/dismissal, tab access, labels and headings, contrast, and reduced-motion behavior. The first audit found real contrast/focus defects, preserved in [recovered-browser-findings.json](qa/step711/recovered-browser-findings.json). Later contrast readings taken mid-dialog entrance animation were transient; the audit now waits for entrance opacity to settle. Full compliance and assistive-technology coverage are not claimed. Small desktop controls use the existing compact sizing; 44px touch targets everywhere have not been certified.

The `failure-*.png` files are intermediate audit-script failures retained for transparency; the final JSON results and the named route/workflow screenshots are the completion evidence. The final screen matrix was reused when rerunning the seven workflow assertions (`QA_SKIP_MATRIX=1`), with its original timestamp preserved, to avoid repeating an unchanged 49-screen audit.

Performance checks also cover delayed backend wake messaging (>2.5 seconds), lazy upload feedback, failed route-chunk isolation/reload, PDF resource cleanup, object URL revocation, workspace cache eviction, and no background request growth during an idle observation. Extraction is synchronous; there is no recurring invoice status polling to optimize. Existing abort/timer cleanup and single-flight auth refresh remain intact.

## Automated checks and failed attempts

| Command / condition | Observed outcome |
|---|---|
| `npm.cmd run typecheck` | Passed (application project) |
| `npm.cmd run lint` | Passed |
| `npm.cmd test` | 20 files, 131 tests passed |
| `npm.cmd test -- src/pages/InvoiceReviewPage.test.tsx` | Passed during tablet fix |
| `npm.cmd run build` | Passed, including `tsc -b`; no chunk-size warning |
| `.venv/Scripts/ruff.exe check .` | Passed |
| `pytest -x -q -p no:cacheprovider`, existing PG18 `invoiceflow_e2e` | 87 passed in 13.28 seconds; no skipped tests |
| `node scripts/verify-step711-flows.mjs` | Nine grouped browser workflows passed; seven settings layouts/axe checks passed |
| `node scripts/verify-step711.mjs` | 49 screen checks and seven keyboard/loading/recovery checks passed; no axe violations or page errors |
| `node --check scripts/verify-step711.mjs` and `node --check scripts/verify-step711-flows.mjs` | Passed |
| `git diff --check` | Passed |

Backend pytest was invoked through `.venv/Scripts/python.exe` with `pytest.main(['-x','-q','-p','no:cacheprovider'])`, setting `DATABASE_URL` in that process using the existing local cluster credentials (never printed). No `.env` changes. The initial default-env test run targeted Neon and was interrupted after slow progress. A first local attempt selected the wrong `invoiceflow` database: 22 failed, 50 passed, 15 setup errors due to schema mismatch. It was not repaired/reset; selecting the already migrated `invoiceflow_e2e` database resolved those environment failures. Earlier browser script failures were incorrect accessible-name/fixture selectors; these were corrected to match the actual UI and fixture metadata, without weakening application assertions.

Backend warnings: upstream OpenTelemetry `_logs` deprecation and Starlette `httpx` TestClient deprecation. Frontend Vitest prints an optional jsdom worker performance suggestion. Neither is a failed check. Scripts use existing host Playwright/axe installations via `PLAYWRIGHT_MODULE` / `AXE_CORE_PATH`, and installed Chrome; no dependency installation was necessary. The default Playwright browser revision was missing, so the installed Chrome channel was selected.

## Security regression and remaining limitations

All existing PG18 regressions pass, including auth/CSRF/token rotation, workspace isolation, private document authorization, server-side approval gates and immutability, atomic audit, extraction validation, and CSV formula neutralization. Browser checks inspect refresh-cookie flags, ensure token-like values are absent from storage, verify a new private ledger contains no demo rows, and ensure public-demo mutations use only demo endpoints. No Gemini key enters the frontend.

Live Gemini extraction success is unverified in this environment (`gemini_configured=false`); browser checks cover the real safe error path and controlled extraction providers cover authenticated backend workflows. Session expiry was induced, not a timed natural-expiry test. Safari/Firefox, screen readers, deployed proxy behavior, real touch keyboards and cloud sleep/wake remain later QA. The original private file is intentionally unavailable after in-memory state is lost. Dedicated synthetic browser QA accounts remain in the local verification database; their generated passwords/tokens are not recorded. No known blocking Step 7.11 application defect remains in the verified paths.

## Changed files

Recovered working changes retained:

```text
frontend/src/App.tsx
frontend/src/App.test.tsx
frontend/src/components/audit/AuditEventCard.tsx
frontend/src/components/brand/BrandLogo.tsx
frontend/src/components/dashboard/AttentionQueueCard.tsx
frontend/src/components/dashboard/DashboardDateFilterBar.tsx
frontend/src/components/dashboard/DashboardStates.tsx
frontend/src/components/dashboard/RecentInvoicesCard.tsx
frontend/src/components/dashboard/SpendCharts.tsx
frontend/src/components/feedback/ErrorBoundary.tsx
frontend/src/components/invoices/InvoiceTable.tsx
frontend/src/components/layout/AuthLayout.tsx
frontend/src/components/layout/SidebarNav.tsx
frontend/src/components/layout/TopContextBar.tsx
frontend/src/components/layout/WorkspaceShellLayout.tsx
frontend/src/components/layout/WorkspaceShellLayout.test.tsx
frontend/src/components/review/InvoiceDocumentViewer.tsx
frontend/src/components/review/PdfCanvasRenderer.tsx
frontend/src/components/settings/ChangePasswordCard.tsx
frontend/src/components/settings/ProfileDetailsCard.tsx
frontend/src/components/ui/alert.tsx
frontend/src/components/ui/card.tsx
frontend/src/components/ui/components.test.tsx
frontend/src/components/ui/toast.tsx
frontend/src/index.css
frontend/src/lib/workspaceCache.ts
frontend/src/lib/lazyImport.ts
frontend/src/lib/step711Optimizations.test.tsx
frontend/src/pages/DashboardPage.tsx
frontend/src/pages/DashboardPage.test.tsx
frontend/src/pages/InvoiceReviewPage.tsx
frontend/src/pages/InvoicesPage.test.tsx
frontend/src/pages/RoutePlaceholderPage.tsx (previously deleted)
frontend/src/pages/auth/AuthPages.test.tsx
frontend/src/pages/settings/ProfileSettingsPage.tsx
frontend/vite.config.ts
```

Takeover edits among those: `BrandLogo.tsx`, `ErrorBoundary.tsx`, `WorkspaceShellLayout.tsx`, its test, `toast.tsx`, `workspaceCache.ts`, `step711Optimizations.test.tsx`, and `InvoiceReviewPage.tsx`.

Additional modified/created files:

```text
frontend/src/components/auth/AccountUserMenu.tsx
frontend/src/components/layout/MobileNavDrawer.tsx
frontend/src/components/ui/dialog.tsx
frontend/src/components/upload/DemoSampleFixtureList.tsx
frontend/scripts/verify-step711.mjs
frontend/scripts/verify-step711-flows.mjs
docs/PROJECT-HANDOVER.md
docs/STEP-7.11-COMPLETION-REPORT.md
docs/FRONTEND-IMPLEMENTATION-PLAN.md
README.md
docs/qa/step711/*.json and *.png (verification evidence)
```
