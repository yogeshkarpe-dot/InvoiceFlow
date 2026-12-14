# Explicit proposed release inventory

Publication metadata review: owner-confirmed Render branch `release/portfolio-v1-verified` / auto-deploy Off; Pages production branch `release/portfolio-v1-verified` / previews Disabled. Not independently dashboard-inspected. The same 347 paths and 34 exclusions remain. Only the four named checkpoint document hashes were refreshed; application/tests/evidence are unchanged. Original manifest preserved privately. No production action authorized.

Proposal only: no staging or Git publication. Base `c188705fbfe641f01b1b455d24589c25a5609409`. Every changed/untracked proposed path is classified below; status-only paths and the intermediate hash snapshot are excluded without removing them. The JSON contains SHA-256 for included file contents. Inventory files are self-describing and do not hash themselves. Ignored local artifacts are excluded by policy, not enumerated with potentially sensitive names. No substantive unrelated owner content change was identified; historical A/B/C audit work is intentionally included for traceability.

| Include? | Category | Path |
|---|---|---|
| Yes | Application code | `backend/app/api/routes/demo.py` |
| Yes | Application code | `backend/app/api/routes/health.py` |
| Yes | Application code | `backend/app/api/routes/invoices.py` |
| Yes | Application code | `backend/app/schemas/health.py` |
| Yes | Application code | `backend/app/services/invoice_workflow.py` |
| Yes | Automated tests | `backend/tests/test_product_content_pg.py` |
| Yes | Developer documentation | `docs/API_CONTRACT.md` |
| Yes | Release documentation | `docs/DEPLOYMENT-CHECKLIST.md` |
| Yes | Release documentation | `docs/PRODUCT-CONTENT-REMEDIATION-REPORT.md` |
| Yes | Release documentation | `docs/PRODUCT-MATURITY-AUDIT.md` |
| Yes | Release documentation | `docs/PRODUCT-RELEASE-CANDIDATE-REPORT.md` |
| Yes | Release documentation | `docs/PRODUCT-REMEDIATION-PLAN.md` |
| Yes | Release documentation | `docs/PRODUCT-UX-REMEDIATION-REPORT.md` |
| Yes | Developer documentation | `docs/PRODUCT-UX-STANDARDS.md` |
| Yes | Release documentation | `docs/PRODUCTION-UAT-REPORT.md` |
| Yes | Release documentation | `docs/PROJECT-HANDOVER.md` |
| Yes | Release documentation | `docs/TASKS.md` |
| Yes | Release documentation | `docs/UX-CONTENT-AUDIT.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/activity.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/approval.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/audit-validation.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/content-inventory.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/controlled-error.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/controlled-loading.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/coverage-extra.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/coverage.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/csv.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/demo-sample-selection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/duplicate-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/empty-search.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/enabled-upload.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/extraction-progress.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/filters.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/financial-discrepancy.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/issues.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/login-validation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/mobile-dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/mobile-invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/mobile-navigation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/mobile-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/not-found.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/private-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/private-extraction-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/private-mismatch-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/production-login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/production-sample-selection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/profile.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/recovery.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/registration.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/rejection-confirmation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/reset-demo.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/reset-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/reset-ready.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/review-fields.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/review-history.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/review-json.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/sample-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/source-evidence.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6a/tab-keyboard.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/activity.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/approval.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/attention-destination.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/capability-failed.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/capability-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/changed-files.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/changed-files.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/content-dispositions.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/content-dispositions.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/controlled-error.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/controlled-loading.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/coverage-extra.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/coverage.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/csv.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/demo-sample-selection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/disabled-forgot-password.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/disabled-login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/disabled-register.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/documentation-links.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/duplicate-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/empty-search.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/enabled-upload.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/extraction-progress.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/filters.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/financial-discrepancy.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/finding-status.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/finding-status.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/local-session-cleanup.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/login-validation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/matrix-private-rerun.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/matrix.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/mobile-activity.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/mobile-dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/mobile-invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/mobile-navigation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/mobile-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/not-found.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/private-disabled-add.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/private-disabled-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/private-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/private-extraction-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/private-mismatch-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/private-privacy-reference.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/profile.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/recovery.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/registration.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/rejection-confirmation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/rejection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/rendered-activity.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/reset-demo.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/reset-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/reset-ready.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/review-fields.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/review-history.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/review-json.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/sample-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/secret-scan.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/source-sweep.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6b/verification.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/activity.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/approval.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/attention-destination.png` |
| No | Excluded local or generated artifact | `docs/qa/step10.6c/baseline.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/capability-failed.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/capability-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/changed-files.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/changed-files.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/cold-start-43s-loading.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/cold-start-43s-recovered.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/controlled-error.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/controlled-loading.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/coverage-extra.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/coverage.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/csv.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/demo-sample-selection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/disabled-forgot-password.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/disabled-login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/disabled-register.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/duplicate-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/empty-search.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/enabled-upload.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/extraction-progress.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/filters.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/financial-discrepancy.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/finding-status.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/finding-status.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/interactions.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/keyboard-review-tabs.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/kpi-360-after.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/kpi-360-before.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/kpi-after.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/kpi-before.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/local-session-cleanup.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/login-validation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/matrix.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/mobile-dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/mobile-invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/mobile-navigation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/mobile-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/not-found.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/private-disabled-add.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/private-disabled-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/private-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/private-extraction-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/private-mismatch-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/private-privacy-reference.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/profile.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/recovery.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/registration.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/rejection-confirmation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/rejection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/reset-demo.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/reset-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/reset-ready.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/review-fields.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/review-history.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/review-json.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/sample-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/secret-scan.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/verification-summary.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/workspace-switch-cancel.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/workspace-switch-confirm.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6c/workspace-unsaved-confirmation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/activity.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/approval.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/attention-destination.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/capability-failed.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/capability-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/cold-start-43s-loading.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/cold-start-43s-recovered.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/conflict-recovery.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/conflict-recovery.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/controlled-error.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/controlled-loading.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/coverage-extra.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/coverage.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/csv.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/demo-sample-selection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/dependency-audit.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/disabled-forgot-password.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/disabled-login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/disabled-register.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/duplicate-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/empty-search.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/enabled-upload.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/evidence-links.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/extraction-progress.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/filters.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/financial-discrepancy.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/finding-status.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/finding-status.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/interactions.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/keyboard-review-tabs.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/local-schema.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/local-session-cleanup.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/login-validation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/login.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/matrix.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/mobile-dashboard.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/mobile-invoices.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/mobile-navigation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/mobile-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/not-found.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/private-disabled-add.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/private-disabled-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/private-empty.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/private-extraction-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/private-mismatch-review.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/private-privacy-reference.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/production-readonly.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/profile.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/recovery.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/registration.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/rejection-confirmation.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/rejection.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/release-inventory.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/release-inventory.md` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/reset-demo.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/reset-invalid.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/reset-ready.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/review-fields.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/review-history.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/review-json.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/sample-result.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/secret-history-scan.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/secret-scan.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/verification-summary.json` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/workspace-switch-cancel.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/workspace-switch-confirm.png` |
| Yes | Sanitized QA evidence | `docs/qa/step10.6d/workspace-unsaved-confirmation.png` |
| Yes | Automated tests | `frontend/e2e/integration.spec.cjs` |
| Yes | Automated tests | `frontend/e2e/release-security.spec.cjs` |
| Yes | Automated tests | `frontend/src/App.test.tsx` |
| Yes | Application code | `frontend/src/components/audit/AuditEventCard.tsx` |
| Yes | Application code | `frontend/src/components/auth/AccountUserMenu.tsx` |
| Yes | Application code | `frontend/src/components/auth/SessionExpiredDialog.tsx` |
| Yes | Application code | `frontend/src/components/dashboard/AttentionQueueCard.tsx` |
| Yes | Application code | `frontend/src/components/dashboard/DashboardStates.tsx` |
| Yes | Application code | `frontend/src/components/dashboard/KpiCard.tsx` |
| Yes | Application code | `frontend/src/components/dashboard/SpendCharts.tsx` |
| Yes | Application code | `frontend/src/components/feedback/ErrorBoundary.tsx` |
| Yes | Application code | `frontend/src/components/invoices/DeleteInvoiceDialog.tsx` |
| Yes | Application code | `frontend/src/components/invoices/ExportCsvDialog.tsx` |
| Yes | Application code | `frontend/src/components/invoices/InvoiceFiltersBar.tsx` |
| Yes | Application code | `frontend/src/components/invoices/InvoiceManagementStates.tsx` |
| Yes | Application code | `frontend/src/components/invoices/InvoiceTable.tsx` |
| Yes | Application code | `frontend/src/components/layout/AuthLayout.tsx` |
| Yes | Application code | `frontend/src/components/layout/MobileBottomNav.tsx` |
| Yes | Application code | `frontend/src/components/layout/MobileNavDrawer.tsx` |
| Yes | Application code | `frontend/src/components/layout/SidebarNav.tsx` |
| Yes | Application code | `frontend/src/components/layout/TopContextBar.tsx` |
| Yes | Automated tests | `frontend/src/components/layout/WorkspaceShellLayout.test.tsx` |
| Yes | Application code | `frontend/src/components/layout/navigation-config.ts` |
| Yes | Application code | `frontend/src/components/review/DuplicateComparisonPanel.tsx` |
| Yes | Application code | `frontend/src/components/review/ExtractedInfoForm.tsx` |
| Yes | Application code | `frontend/src/components/review/InvoiceAuditAndJsonTabs.tsx` |
| Yes | Application code | `frontend/src/components/review/InvoiceDocumentViewer.tsx` |
| Yes | Application code | `frontend/src/components/review/LedgerInputField.tsx` |
| Yes | Application code | `frontend/src/components/review/LineItemsEditor.tsx` |
| Yes | Application code | `frontend/src/components/review/ReviewStepHeader.tsx` |
| Yes | Application code | `frontend/src/components/review/ValidationIssuesPanel.tsx` |
| Yes | Application code | `frontend/src/components/review/WorkflowDecisionModals.tsx` |
| Yes | Application code | `frontend/src/components/settings/ChangePasswordCard.tsx` |
| Yes | Application code | `frontend/src/components/settings/ProfileDetailsCard.tsx` |
| Yes | Automated tests | `frontend/src/components/ui/components.test.tsx` |
| Yes | Application code | `frontend/src/components/ui/empty-state.tsx` |
| Yes | Application code | `frontend/src/components/ui/error-state.tsx` |
| Yes | Application code | `frontend/src/components/ui/segmented-tabs.tsx` |
| Yes | Application code | `frontend/src/components/ui/status-badge.tsx` |
| Yes | Application code | `frontend/src/components/upload/DemoSampleFixtureList.tsx` |
| Yes | Application code | `frontend/src/components/upload/ExtractionProgressPanel.tsx` |
| Yes | Application code | `frontend/src/components/upload/FileDropzoneCard.tsx` |
| Yes | Application code | `frontend/src/components/upload/ProcessingAvailability.tsx` |
| Yes | Automated tests | `frontend/src/components/upload/UploadSampleModal.test.tsx` |
| Yes | Application code | `frontend/src/components/upload/UploadSampleModal.tsx` |
| Yes | Automated tests | `frontend/src/contexts/AuthContext.test.tsx` |
| Yes | Application code | `frontend/src/contexts/DemoSandboxContext.tsx` |
| Yes | Application code | `frontend/src/hooks/useCapabilities.ts` |
| Yes | Application code | `frontend/src/hooks/useInvoiceDocument.ts` |
| Yes | Application code | `frontend/src/hooks/useInvoiceExtraction.ts` |
| Yes | Application code | `frontend/src/hooks/useInvoiceReview.ts` |
| Yes | Application code | `frontend/src/hooks/useInvoicesList.ts` |
| Yes | Application code | `frontend/src/hooks/useMediaQuery.ts` |
| Yes | Application code | `frontend/src/hooks/useUnsavedNavigationGuard.ts` |
| Yes | Application code | `frontend/src/lib/api.ts` |
| Yes | Application code | `frontend/src/lib/auditLog.ts` |
| Yes | Application code | `frontend/src/lib/authValidation.ts` |
| Yes | Automated tests | `frontend/src/lib/decimal.test.ts` |
| Yes | Application code | `frontend/src/lib/decimal.ts` |
| Yes | Automated tests | `frontend/src/lib/demoCsvExport.test.tsx` |
| Yes | Automated tests | `frontend/src/lib/demoSandboxHardening.test.tsx` |
| Yes | Application code | `frontend/src/lib/demoSandboxInvoices.ts` |
| Yes | Application code | `frontend/src/lib/invoiceListParams.ts` |
| Yes | Automated tests | `frontend/src/lib/invoiceReviewForm.test.ts` |
| Yes | Application code | `frontend/src/lib/invoiceWorkflow.ts` |
| Yes | Automated tests | `frontend/src/lib/productMessages.test.tsx` |
| Yes | Application code | `frontend/src/lib/productMessages.ts` |
| Yes | Automated tests | `frontend/src/lib/productUx.test.tsx` |
| Yes | Automated tests | `frontend/src/lib/step711Optimizations.test.tsx` |
| Yes | Automated tests | `frontend/src/lib/uploadValidation.test.ts` |
| Yes | Automated tests | `frontend/src/pages/AuditLogPage.test.tsx` |
| Yes | Application code | `frontend/src/pages/AuditLogPage.tsx` |
| Yes | Automated tests | `frontend/src/pages/DashboardPage.test.tsx` |
| Yes | Application code | `frontend/src/pages/DashboardPage.tsx` |
| Yes | Automated tests | `frontend/src/pages/InvoiceReviewPage.test.tsx` |
| Yes | Application code | `frontend/src/pages/InvoiceReviewPage.tsx` |
| Yes | Automated tests | `frontend/src/pages/InvoiceWorkflows.test.tsx` |
| Yes | Automated tests | `frontend/src/pages/InvoicesPage.test.tsx` |
| Yes | Application code | `frontend/src/pages/InvoicesPage.tsx` |
| Yes | Application code | `frontend/src/pages/NotFoundPage.tsx` |
| Yes | Automated tests | `frontend/src/pages/auth/AuthPages.test.tsx` |
| Yes | Application code | `frontend/src/pages/auth/ForgotPasswordPage.tsx` |
| Yes | Application code | `frontend/src/pages/auth/LoginPage.tsx` |
| Yes | Application code | `frontend/src/pages/auth/RegisterPage.tsx` |
| Yes | Application code | `frontend/src/pages/auth/ResetPasswordPage.tsx` |
| Yes | Automated tests | `frontend/src/pages/settings/ProfileSettingsPage.test.tsx` |
| Yes | Application code | `frontend/src/pages/settings/ProfileSettingsPage.tsx` |
| Yes | Application code | `frontend/src/types/api.ts` |
| No | Unrelated owner change | `frontend/src/App.tsx` |
| No | Unrelated owner change | `frontend/src/components/auth/PasswordRequirements.tsx` |
| No | Unrelated owner change | `frontend/src/components/brand/BrandLogo.tsx` |
| No | Unrelated owner change | `frontend/src/components/dashboard/DashboardDateFilterBar.tsx` |
| No | Unrelated owner change | `frontend/src/components/dashboard/RecentInvoicesCard.tsx` |
| No | Unrelated owner change | `frontend/src/components/invoices/InvoiceRowActions.tsx` |
| No | Unrelated owner change | `frontend/src/components/layout/WorkspaceShellLayout.tsx` |
| No | Unrelated owner change | `frontend/src/components/review/PdfCanvasRenderer.tsx` |
| No | Unrelated owner change | `frontend/src/components/routing/RouteGuards.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/alert.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/badge.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/button.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/card.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/checkbox.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/dialog.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/dropdown-menu.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/input.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/label.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/pagination.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/password-input.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/select.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/skeleton.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/spinner.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/table.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/textarea.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/toast.tsx` |
| No | Unrelated owner change | `frontend/src/components/ui/tooltip.tsx` |
| No | Unrelated owner change | `frontend/src/contexts/AuthContext.tsx` |
| No | Unrelated owner change | `frontend/src/lib/api.test.ts` |
| No | Unrelated owner change | `frontend/src/lib/invoiceWorkflow.test.ts` |
| No | Unrelated owner change | `frontend/src/lib/pagesProxy.test.ts` |
| No | Unrelated owner change | `frontend/src/main.tsx` |
| No | Unrelated owner change | `frontend/src/pages/dev/ComponentShowcasePage.tsx` |

Included category totals: {"Application code": 71, "Automated tests": 23, "Developer documentation": 2, "Release documentation": 10, "Sanitized QA evidence": 241}.

Excluded listed paths: 34. Staged paths: 0.
