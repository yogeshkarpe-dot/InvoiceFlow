# Changelog

## 1.0.0 ? prepared for release approval

The initial synthetic portfolio release brings invoice intake, structured field extraction, financial validation, duplicate review, decisions and audit into a React/FastAPI modular monolith.

- Dashboard charts and statistics, searchable/filterable/paginated history, responsive review and local document references.
- Schema-constrained Google Gemini integration with separately recorded local live verification. Hosted extraction is disabled and synthetic samples consume no Gemini requests.
- Python Decimal validation of line items and totals, required-field warnings and multi-signal duplicate checks.
- Editable private review workflows, immutable terminal approvals/rejections, explicit duplicate overrides and append-only transactional audit events.
- Summary and line-item CSV exports with formula-injection neutralization.
- Argon2id passwords, in-memory JWT access, rotating HttpOnly refresh sessions, CSRF/origin checks, proxy authentication and workspace ownership enforcement.
- Three Alembic migrations through 0003_user_auth_workspaces, PostgreSQL constraints and bounded runtime connection pooling.
- Free-tier Cloudflare Pages/Functions, Render and Neon deployment with HTTPS, deterministic GitHub Actions tests and an explicit rollback revision.
- Production UAT verified sample workflows, authentication, local PDF reference, private editing/validation/decisions/audit/CSV/isolation, and retained exactly two authorized synthetic private invoices.
- Capability-aware hosted intake and a 60-second dashboard read window. Controlled 42.922-second delay recovered automatically in production-browser verification.

Evidence, current test results and acceptance matrix are in [the final release report](docs/FINAL-RELEASE-REPORT.md). The application revision is bfe43db4c94c4984b3a6cd29d1f300caef173ed5. Tag and GitHub release creation remain pending. No source/package version change accompanies this documentation-only closure.

### Accepted limitations

Synthetic/non-confidential use only; public live Gemini off; no durable originals; default recovery email unavailable; free-tier cold starts and limits; process-local counters; unverified backup restoration; limited direct dashboard/Figma access; mitigated, unresolved pytest advisory. No enterprise readiness or certification claim.
