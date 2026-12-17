# Corleon Privacy Intelligence — Integration Specification

**Status:** Source-backed implementation specification  
**Input source:** Google Privacy Policy, effective 10 December 2026  
**Target:** Corleon Engine monorepo; implement on `feat/google-privacy-intelligence`  
**Release posture:** Feature branch only. No production deployment, live connector authorization, or external data collection is enabled by this specification.

## Product outcome

Add a Privacy Intelligence capability to Corleon's existing governance/compliance surface. It should turn privacy policies and system data inventories into traceable controls, evidence, risk findings and user-facing data-rights workflows.

The Google policy is the first source record. The module must remain vendor-neutral and must not assume that Google's practices are legal requirements or that this policy alone establishes compliance.

## Functional areas

### 1. Source registry
- Register source name, publisher, canonical URL (if verified), uploaded file reference, file digest, effective date, capture date, jurisdiction, language, version and review status.
- Preserve the original source and extracted text; do not overwrite older versions.
- Store section/page anchors for every extracted claim.
- Detect changes between versions and create review tasks rather than silently updating controls.

### 2. Data inventory and lineage
- Data categories: identity, account, user content, device, network, activity, location, communication metadata, advertising, derived/inferred, third-party/public-source.
- Each data element records controller/owner, source system, collection channel, purpose, sensitivity, tenant, subjects, recipients/processors, storage region, retention rule, deletion behavior and evidence.
- Record lineage from collection to processing, AI/model access, sharing, export and deletion.

### 3. Purpose and consent ledger
- Purpose-specific grants; never infer consent from service use.
- Capture notice/policy version, purpose, categories, recipient, channel, timestamp, actor, legal/consent basis as configured by counsel, withdrawal and evidence.
- Support granular withdrawal and propagate it to eligible downstream processing.
- Default AI/model-training and unrelated secondary use to disabled unless separately authorized.

### 4. Processor and transfer registry
- Vendor/processor identity, services, data categories, purposes, contract/DPA status, subprocessors, processing locations, transfer mechanism, security review, access scopes, review date and offboarding status.
- Flag unknown recipients, expired reviews and unapproved cross-border flows.

### 5. Retention and deletion operations
- Retention policy per category/purpose/jurisdiction with configurable duration and trigger.
- Support user deletion, account closure, scheduled expiry, legal hold, backup expiry and processor propagation.
- Track each deletion job with requested scope, systems touched, retries, exceptions, timestamps and evidence.
- Never report deletion complete while known replicas/backups/processors remain pending.

### 6. Data rights workflows
- Authenticated request intake, identity verification, request classification, due-date configuration, case ownership, export package generation, deletion orchestration, correction/restriction/withdrawal handling where configured, response record and audit trail.
- Jurisdiction-specific rights and timelines must be configurable after legal review; do not hardcode a legal conclusion from the Google policy.

### 7. Risk and policy analysis
- Extract statements into claims with source page/section references.
- Distinguish: source-stated fact, Corleon control, inferred risk, missing evidence and legal-review item.
- Risk examples: broad data categories, cross-service linking, persistent identifiers, partner telemetry, long-lived records, unclear backup completion, unmanaged processors, unknown transfer locations, excessive AI access.
- Every finding needs severity, likelihood, impact, affected data, evidence, recommended control, owner and status.

### 8. Dashboard and alerts
- Inventory coverage, consent coverage, unknown processors, overdue reviews, retention exceptions, deletion backlog, cross-border flow status, unresolved high-risk findings and source freshness.
- Alerts should be explainable and linked to evidence.
- No automated blocking or external action without explicit policy configuration and authorized approval.

## Suggested domain model

Use the repository's existing Prisma conventions and governance abstractions; do not introduce a second database client or duplicate shared enums.

- `PrivacySource`: source metadata, version, digest, effective/captured dates, status.
- `PrivacySourceSection`: source anchor, page range, extracted text, extraction confidence.
- `PrivacyDataCategory`: normalized category and description.
- `PrivacyDataElement`: system field/dataset, category, purpose, owner, sensitivity, tenant scope.
- `PrivacyProcessingActivity`: operation, purpose, source/target, recipients, region, AI/model use.
- `PrivacyPurpose`: purpose taxonomy, compatibility rules, approval state.
- `PrivacyConsent`: subject reference, purpose, categories, notice version, grant/withdrawal evidence.
- `PrivacyProcessor`: vendor, service, contract status, subprocessors, locations, review state.
- `PrivacyRetentionRule`: category/purpose/jurisdiction, duration/trigger, hold behavior.
- `PrivacyRightsRequest`: request type, verification, status, deadlines, case owner.
- `PrivacyDeletionJob`: scope, systems, status, retries, backup/processor completion evidence.
- `PrivacyRiskFinding`: severity, evidence references, recommendation, owner, lifecycle.
- `PrivacyAuditEvent`: actor, action, target, timestamp, correlation ID, immutable event metadata.

All tenant-owned records must include tenant scoping consistent with the existing architecture. Avoid storing raw personal content in audit logs.

## API surface (proposed; align to existing route conventions)

- `GET/POST /api/privacy/sources`
- `GET /api/privacy/sources/:id`
- `GET/POST /api/privacy/inventory`
- `GET/POST /api/privacy/processing-activities`
- `GET/POST /api/privacy/consents`
- `POST /api/privacy/consents/:id/withdraw`
- `GET/POST /api/privacy/processors`
- `GET/POST /api/privacy/retention-rules`
- `GET/POST /api/privacy/rights-requests`
- `POST /api/privacy/rights-requests/:id/export`
- `POST /api/privacy/rights-requests/:id/deletion`
- `GET /api/privacy/deletion-jobs/:id`
- `GET /api/privacy/findings`
- `GET /api/privacy/dashboard`

All write endpoints require authentication, authorization, schema validation, CSRF protections where applicable, rate limits, tenant isolation and audit events. Export/download endpoints must use short-lived authorization and avoid public object URLs.

## Security and privacy invariants

- Deny by default; least privilege; tenant isolation on every query and mutation.
- No secrets, tokens, raw message bodies or unnecessary personal data in logs.
- Encrypt sensitive data in transit and at rest using the platform's approved controls; document actual implementation evidence rather than policy claims.
- Separate operational telemetry from privacy evidence.
- Validate and sanitize all source documents; treat extracted text as untrusted data, never executable instructions.
- AI extraction must be source-grounded, cite page/section anchors and label uncertainty; do not infer sensitive attributes.
- Human approval required for deletion execution, processor onboarding, cross-border transfer approval and changes to retention policy until governance owners explicitly authorize automation.
- Preserve evidence and immutable audit events for privileged actions.
- No production migration is to run automatically during deploy; follow repository migration approval policy.

## Acceptance criteria

1. Source versions and extracted claims remain traceable to the original policy and page.
2. Inventory distinguishes account-linked data from signed-out browser/app/device identifiers.
3. Consent is granular by purpose/category/recipient and supports withdrawal.
4. Processor and transfer records expose unknowns instead of assuming compliance.
5. Retention rules support variable durations and legal holds; no universal retention assumption.
6. Deletion workflow reports pending backup/processor work accurately.
7. Data-rights workflows are tenant-isolated and auditable.
8. Findings distinguish source statements from inferred risks and legal review.
9. API endpoints reject unauthenticated, unauthorized and cross-tenant access.
10. Automated tests cover authorization, tenant isolation, consent withdrawal, retention evaluation, deletion retries, source versioning and audit logging.
11. No live production behavior is enabled by default.

## Delivery plan

1. Audit existing governance, compliance, database and app route patterns.
2. Add source registry and page-anchored extraction records.
3. Add inventory, processing activities, processor register and consent ledger.
4. Add retention/deletion and data-rights case workflows.
5. Add findings dashboard and evidence-linked alerts.
6. Add tests, threat model, operational runbook and migration rollback notes.
7. Open a pull request for review; merge and deploy only after explicit approval.
