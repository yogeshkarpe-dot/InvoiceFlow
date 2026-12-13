# Step 10.6C changed-file inventory

This is the C-specific inventory, not the entire pre-existing uncommitted working tree. Existing B/owner changes are preserved. No backend source, migration, package manifest, lockfile or hosting configuration changed in C. Ignored local QA scripts/logs and build/dependency output are excluded. The baseline was recorded after the first primitive/guard edits, so those paths are explicitly included. Inventory files themselves are new evidence.

| File | Scope |
|---|---|
| `frontend/src/components/dashboard/AttentionQueueCard.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/dashboard/KpiCard.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/layout/AuthLayout.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/layout/SidebarNav.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/layout/WorkspaceShellLayout.test.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/review/ExtractedInfoForm.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/review/LineItemsEditor.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/ui/segmented-tabs.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/upload/UploadSampleModal.test.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/components/upload/UploadSampleModal.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/hooks/useMediaQuery.ts` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/hooks/useUnsavedNavigationGuard.ts` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/lib/decimal.ts` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/lib/productUx.test.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/pages/AuditLogPage.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/pages/DashboardPage.test.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/pages/DashboardPage.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/pages/InvoiceReviewPage.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `frontend/src/pages/InvoicesPage.tsx` | Step 10.6C frontend change; earlier B modifications retained where present |
| `docs/PRODUCT-UX-REMEDIATION-REPORT.md` | Step 10.6C documentation/status update; history retained |
| `docs/PRODUCT-MATURITY-AUDIT.md` | Step 10.6C documentation/status update; history retained |
| `docs/PRODUCT-REMEDIATION-PLAN.md` | Step 10.6C documentation/status update; history retained |
| `docs/PRODUCT-UX-STANDARDS.md` | Step 10.6C documentation/status update; history retained |
| `docs/PROJECT-HANDOVER.md` | Step 10.6C documentation/status update; history retained |
| `docs/TASKS.md` | Step 10.6C documentation/status update; history retained |
| `docs/DEPLOYMENT-CHECKLIST.md` | Step 10.6C documentation/status update; history retained |
| `docs/qa/step10.6c/activity.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/approval.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/attention-destination.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/baseline.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/capability-failed.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/capability-invalid.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/cold-start-43s-loading.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/cold-start-43s-recovered.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/controlled-error.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/controlled-loading.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/coverage-extra.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/coverage.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/csv.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/dashboard.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/demo-sample-selection.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/disabled-forgot-password.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/disabled-login.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/disabled-register.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/duplicate-review.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/empty-search.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/enabled-upload.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/extraction-progress.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/filters.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/financial-discrepancy.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/finding-status.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/finding-status.md` | Sanitized local C evidence |
| `docs/qa/step10.6c/interactions.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/invoices.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/keyboard-review-tabs.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/kpi-360-after.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/kpi-360-before.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/kpi-after.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/kpi-before.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/local-session-cleanup.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/login-validation.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/login.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/matrix.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/mobile-dashboard.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/mobile-invoices.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/mobile-navigation.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/mobile-review.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/not-found.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/private-disabled-add.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/private-disabled-empty.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/private-empty.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/private-extraction-result.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/private-mismatch-review.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/private-privacy-reference.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/profile.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/recovery.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/registration.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/rejection-confirmation.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/rejection.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/reset-demo.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/reset-invalid.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/reset-ready.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/review-fields.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/review-history.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/review-json.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/sample-result.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/secret-scan.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/verification-summary.json` | Sanitized local C evidence |
| `docs/qa/step10.6c/workspace-switch-cancel.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/workspace-switch-confirm.png` | Sanitized local C evidence |
| `docs/qa/step10.6c/workspace-unsaved-confirmation.png` | Sanitized local C evidence |
