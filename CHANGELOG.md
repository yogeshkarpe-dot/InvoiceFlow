# Changelog

## v1.0.0 — prepared, unpublished

Application approved and deployed at `ae46dd0cae9e90020e840f5922b3636f01933bfd`. No v1.0.0 tag or GitHub Release has been created as part of this preparation. Package metadata remains unchanged; the planned release version does not imply a package registry publication.

### Product

- AI-assisted invoice information extraction when locally configured; fictional sample processing with no live AI request in the hosted demo.
- Invoice/document review, header and line-item corrections, financial validation and possible duplicate detection.
- Explicit approval/rejection, immutable terminal decisions and transactional activity history.
- Currency-aware dashboard, attention-to-invoice navigation, search/filter/sort/pagination and summary/line-item CSV export.
- Authentication, private workspaces, profile/password settings, in-memory access tokens and rotating refresh sessions.

### Product maturity and accessibility

- Business-oriented content and authoritative capability-aware processing/recovery messages.
- Attention counts and destinations include financial problems and possible duplicates without double-counting invoices.
- Sample/private context switching, unsaved-change protection and more focused financial hierarchy.
- Keyboard-operated linked tabs, visible selected/focus states, dialog behavior and improved mobile financial readability.
- All 61 audited findings reconciled; all 127 technical-content occurrences have dispositions. These results are scoped verification, not comprehensive accessibility certification.

### Engineering and verification

- React/TypeScript SPA, same-origin Cloudflare Functions, FastAPI backend and PostgreSQL on Neon; backend-only schema-constrained `google-genai` adapter.
- Decimal financial controls, workspace ownership constraints, append-only activity, CSRF/origin/proxy checks and CSV formula protection.
- Three Alembic revisions through `0003_user_auth_workspaces`; bounded runtime pool of two connections plus one overflow.
- Free-tier manual deployments with preserved rollback branches and cold-start recovery controls.
- Recorded local results: 158 backend passed/1 intentional skip, 153 frontend passed, 8 browser groups passed; all three required exact-head GitHub CI jobs passed.
- Production acceptance: 14 public and 16 authenticated groups passed; eight financial fingerprints unchanged and verification sessions/reset tokens cleaned up.

### Known limitations

Hosted live extraction disabled; fictional/non-confidential data only; no durable original-document retention or default recovery email; limited free-tier capacity and cold starts. Process-local quotas, unverified backup restoration, unavailable direct Figma comparison and incomplete comprehensive WCAG coverage remain accepted limits. The pytest advisory remains mitigated, not resolved. No enterprise readiness or certification is claimed.

See [release notes](docs/RELEASE-NOTES-v1.0.0.md), [production acceptance](docs/PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) and [closure preparation](docs/FINAL-RELEASE-CLOSURE-REPORT.md). Earlier implementation/deployment reports retain their original dated evidence and revisions.
