# Proposed final documentation staging inventory

Status: reviewed proposal only; nothing staged or committed. Proposed commit: `docs: finalize InvoiceFlow v1.0.0 release and project handover`.

Exactly **45 files**. Application files/tests/configuration/dependencies: **0**. Six existing tracked verification-report updates plus the new production acceptance report are included explicitly; 23 existing production evidence files are preserved, including historical compatibility evidence. Existing tracked QA history is retained unchanged.

## Final documentation and current technical references

| Exact path | Working-tree bytes |
|---|---|
| `CHANGELOG.md` | 3248 |
| `README.md` | 14896 |
| `docs/ARCHITECTURE.md` | 17607 |
| `docs/DEPLOYMENT-CHECKLIST.md` | 47985 |
| `docs/DEPLOYMENT.md` | 27101 |
| `docs/FINAL-RELEASE-CLOSURE-REPORT.md` | 14146 |
| `docs/FINAL-RELEASE-REPORT.md` | 11611 |
| `docs/OPERATIONS-RUNBOOK.md` | 9737 |
| `docs/PERFORMANCE-REPORT.md` | 6469 |
| `docs/PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md` | 47797 |
| `docs/PRODUCT-RELEASE-CANDIDATE-REPORT.md` | 55954 |
| `docs/PRODUCTION-INTEGRATION-REPORT.md` | 42503 |
| `docs/PROJECT-HANDOVER.md` | 62123 |
| `docs/README.md` | 5047 |
| `docs/RELEASE-NOTES-v1.0.0.md` | 2440 |
| `docs/RENDER-DEPLOYMENT-REPORT.md` | 57071 |
| `docs/SECURITY-REVIEW.md` | 7563 |
| `docs/TASKS.md` | 55980 |

## Preserved production acceptance evidence

| Exact path | Working-tree bytes |
|---|---|
| `docs/qa/step10.6d-production/auth-account-maintenance.json` | 1489 |
| `docs/qa/step10.6d-production/authenticated-closeout-health.json` | 777 |
| `docs/qa/step10.6d-production/authenticated-disabled-extraction.png` | 157475 |
| `docs/qa/step10.6d-production/authenticated-private-invoice.png` | 173417 |
| `docs/qa/step10.6d-production/authenticated-production-uat.json` | 3422 |
| `docs/qa/step10.6d-production/backend-smoke.json` | 2318 |
| `docs/qa/step10.6d-production/console-sweep.json` | 991 |
| `docs/qa/step10.6d-production/deployed-secret-scan.json` | 4246 |
| `docs/qa/step10.6d-production/final-acceptance-summary.json` | 1953 |
| `docs/qa/step10.6d-production/final-backend-smoke.json` | 2318 |
| `docs/qa/step10.6d-production/final-production-integrity.json` | 1375 |
| `docs/qa/step10.6d-production/old-frontend-compatibility.json` | 855 |
| `docs/qa/step10.6d-production/old-frontend-new-backend.png` | 267118 |
| `docs/qa/step10.6d-production/pdf-financial-evidence.json` | 268 |
| `docs/qa/step10.6d-production/post-render-baseline.json` | 5518 |
| `docs/qa/step10.6d-production/post-render-integrity.json` | 1352 |
| `docs/qa/step10.6d-production/pre-deployment-baseline.json` | 5402 |
| `docs/qa/step10.6d-production/production-asset-identity.json` | 4104 |
| `docs/qa/step10.6d-production/production-dashboard.png` | 136114 |
| `docs/qa/step10.6d-production/production-financial-validation.png` | 151386 |
| `docs/qa/step10.6d-production/production-flagged-invoices.png` | 138086 |
| `docs/qa/step10.6d-production/production-mobile-review.png` | 48673 |
| `docs/qa/step10.6d-production/public-production-uat.json` | 3750 |

## Step 10.7A review evidence and exact inventory

| Exact path | Working-tree bytes |
|---|---|
| `docs/qa/step10.7a/documentation-verification.json` | 6574 |
| `docs/qa/step10.7a/main-to-application-diff.json` | 12267 |
| `docs/qa/step10.7a/proposed-documentation-inventory.md` | 5976 |
| `docs/qa/step10.7a/repository-and-health.json` | 11143 |

## Excluded and preserved

- `docs/qa/step10.6c/baseline.json`: intermediate, untracked prior QA artifact; preserved on disk.
- Actual environment files, credentials, browser state/traces, database files, logs, .integration/, node_modules/, .venv/ and dist/: ignored local/generated artifacts; never stage.
- No LICENSE change is proposed; licensing awaits owner decision.

Owner status-only paths below are excluded. Their normalized content equals HEAD; preserve the working tree rather than cleaning/stashing them.

- `frontend/src/App.tsx`
- `frontend/src/components/auth/PasswordRequirements.tsx`
- `frontend/src/components/brand/BrandLogo.tsx`
- `frontend/src/components/dashboard/DashboardDateFilterBar.tsx`
- `frontend/src/components/dashboard/RecentInvoicesCard.tsx`
- `frontend/src/components/invoices/InvoiceRowActions.tsx`
- `frontend/src/components/layout/WorkspaceShellLayout.tsx`
- `frontend/src/components/review/PdfCanvasRenderer.tsx`
- `frontend/src/components/routing/RouteGuards.tsx`
- `frontend/src/components/ui/alert.tsx`
- `frontend/src/components/ui/badge.tsx`
- `frontend/src/components/ui/button.tsx`
- `frontend/src/components/ui/card.tsx`
- `frontend/src/components/ui/checkbox.tsx`
- `frontend/src/components/ui/dialog.tsx`
- `frontend/src/components/ui/dropdown-menu.tsx`
- `frontend/src/components/ui/input.tsx`
- `frontend/src/components/ui/label.tsx`
- `frontend/src/components/ui/pagination.tsx`
- `frontend/src/components/ui/password-input.tsx`
- `frontend/src/components/ui/select.tsx`
- `frontend/src/components/ui/skeleton.tsx`
- `frontend/src/components/ui/spinner.tsx`
- `frontend/src/components/ui/table.tsx`
- `frontend/src/components/ui/textarea.tsx`
- `frontend/src/components/ui/toast.tsx`
- `frontend/src/components/ui/tooltip.tsx`
- `frontend/src/contexts/AuthContext.tsx`
- `frontend/src/lib/api.test.ts`
- `frontend/src/lib/invoiceWorkflow.test.ts`
- `frontend/src/lib/pagesProxy.test.ts`
- `frontend/src/main.tsx`
- `frontend/src/pages/dev/ComponentShowcasePage.tsx`

## Staging guardrails

Use only these explicit paths after authorization. Do not use git add . or git add -A. Inspect staged blobs, whitespace and known-secret results; verify that no excluded path is staged and all non-documentation trees remain equal to ae46dd0. The inventory and verification JSON are self-descriptive; their own byte counts are finalized by the last verification run.
