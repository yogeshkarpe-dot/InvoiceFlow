# InvoiceFlow documentation

Start with the [product overview and local setup](../README.md). **Current application:** `ae46dd0cae9e90020e840f5922b3636f01933bfd`, branch `release/portfolio-v1-ux`. Implementation and portfolio production acceptance are complete; v1.0.0 publication is pending.

## Getting started

- [Local setup](../README.md#local-setup), [testing commands and isolated database setup](TESTING.md).
- [Backend environment template](../backend/.env.example), [frontend template](../frontend/.env.example), [production template](../backend/.env.production.example). Templates contain placeholders; real environment files are excluded.
- [Project handover](PROJECT-HANDOVER.md): current architecture, domain flow and operating responsibilities.

## Product requirements

- [Business requirements](BRD.md), [product requirements](PRD.md), [user journeys](USER_FLOWS.md).
- [Frontend specification](FRONTEND_SPEC.md), [screen inventory](SCREEN-INVENTORY.md), [Figma handoff](FIGMA-HANDOFF.md). These are design/implementation references; direct final Figma equivalence was not verified.

## Architecture and engineering decisions

- [System architecture and decisions](ARCHITECTURE.md), [database design](DATABASE_DESIGN.md), [API contract](API_CONTRACT.md).
- [Frontend API mapping](FRONTEND-API-MAPPING.md), [security architecture](SECURITY.md).

## AI integration

- [Integration test report and local live-provider verification](INTEGRATION-TEST-REPORT.md): historical real extraction evidence, separately identified from deterministic fixture tests.
- [Opt-in Gemini testing](TESTING.md#separate-opt-in-gemini-smoke), [AI/data privacy and deployment policy](DEPLOYMENT.md#storage-demo-availability-and-ai-privacy).
- Hosted live extraction remains disabled. Provider/model verification dates in historical reports are not a perpetual availability guarantee.

## Testing and quality assurance

- [Test commands](TESTING.md), [test plan](TEST_PLAN.md).
- [Current production acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md) and [release candidate review](PRODUCT-RELEASE-CANDIDATE-REPORT.md) are canonical for the approved application.
- [Production UAT history](PRODUCTION-UAT-REPORT.md), [earlier remediation history](UAT-REMEDIATION-REPORT.md), [integration history](PRODUCTION-INTEGRATION-REPORT.md).
- [Performance baseline](PERFORMANCE-REPORT.md) retains its measured older revision/sample size; no new benchmark is implied by later product changes.
- Evidence: [latest production](qa/step10.6d-production), [local candidate](qa/step10.6d), [UX remediation](qa/step10.6c).

## Security

- [Security controls](SECURITY.md), [scoped security review/advisory assessment](SECURITY-REVIEW.md), [current security acceptance](PRODUCT-PRODUCTION-ACCEPTANCE-REPORT.md).
- [Release readiness](RELEASE-READINESS-REPORT.md) and [release gate report](RELEASE-GATE-REPORT.md) are historical prerequisites, not current deployment identities.

## Deployment

- [Deployment guide](DEPLOYMENT.md), [current checklist](DEPLOYMENT-CHECKLIST.md).
- [Neon initialization](NEON-DEPLOYMENT-REPORT.md), [Render history/current status](RENDER-DEPLOYMENT-REPORT.md), [production integration](PRODUCTION-INTEGRATION-REPORT.md).
- [Deployment preparation history](DEPLOYMENT-PREPARATION-REPORT.md). Do not reapply preparation commands to initialized production resources.

## Operations and maintenance

- [Operations runbook and rollback](OPERATIONS-RUNBOOK.md), [handover](PROJECT-HANDOVER.md), [task tracker](TASKS.md).
- Secret rotation, failure recovery, usage limits and backup limitations belong to operational documentation, not browser-visible product messaging.

## Product maturity remediation

- [Audit](PRODUCT-MATURITY-AUDIT.md), [content inventory](UX-CONTENT-AUDIT.md), [product writing/UX standards](PRODUCT-UX-STANDARDS.md), [phased plan](PRODUCT-REMEDIATION-PLAN.md).
- [Content remediation](PRODUCT-CONTENT-REMEDIATION-REPORT.md) records Step 10.6B; [UX remediation](PRODUCT-UX-REMEDIATION-REPORT.md) records Step 10.6C and the final finding ledger.
- [61 findings plus four recommendation dispositions](qa/step10.6c/finding-status.md), [127 content occurrence dispositions](qa/step10.6b/content-dispositions.md).

## Release history and publication

- [Current closure preparation](FINAL-RELEASE-CLOSURE-REPORT.md), [proposed staging inventory](qa/step10.7a/proposed-documentation-inventory.md).
- [Prepared v1.0.0 release notes](RELEASE-NOTES-v1.0.0.md), [changelog](../CHANGELOG.md).
- [Earlier final-release report](FINAL-RELEASE-REPORT.md) refers to the pre-product-maturity bfe43db revision and is retained as historical evidence. Use the current closure/production acceptance reports for ae46dd0.

Dated historical reports may contain superseded NO-GO decisions, branch names and test counts. Their newer closeout sections and the canonical current documents above identify what is now verified. No historical report is silently relabeled as a fresh test run.
