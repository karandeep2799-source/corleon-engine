# Corleon Platform Studio — Implementation Plan

**Status:** Phase 0 architecture and product control surface  
**Target repository:** `karandeep2799-source/corleon-engine`  
**Implementation branch:** `feat/bluehost-inspired-platform`  
**Base:** `main`  
**Deployment policy:** Preview only after CI; production promotion requires explicit approval.

## Product decision

Build the useful capabilities identified in the Bluehost research into Corleon Engine's existing multi-tenant platform. Do not clone Bluehost's hosting business, pricing copy, visual identity, or proprietary implementation. Corleon remains the system of record for identity, organizations, entitlements, usage, audit, and approvals.

The five modules are separate bounded contexts under one Command Center:

1. **AI Website & App Studio** — prompt-to-project briefs, approved templates, generated artifacts, previews, and deployment requests.
2. **Commerce Engine** — catalogue, cart/checkout orchestration, orders, subscriptions, refunds, GST/tax records, and invoices.
3. **Multi-Model AI Gateway** — provider-neutral model catalogue, routing, budgets, metering, retries, and policy enforcement.
4. **Agent Marketplace** — versioned agent manifests, tool allowlists, permission grants, run records, approvals, and audit trails.
5. **Infrastructure Manager** — connected deployment targets, project/environment mapping, deployment status, domains, and operational health.

## Existing architecture constraints

- Keep the existing pnpm 12 / Turborepo workspace, Next.js 16 App Router, React 19, TypeScript, Prisma, PostgreSQL, and Vercel layout.
- The deployable web application is `apps/web`; do not introduce another standalone application.
- Reuse the current AI access-control and provider status/chat routes. Provider keys remain server-side.
- Reuse existing payment, billing, customer, order, subscription, webhook, and audit models/services where they already satisfy the contract. Extend them only through reviewed migrations.
- Keep root-level legacy APIs compatible.
- Do not modify or expose production secrets. Never store raw payment-card data.
- Do not run database migrations, activate live payment credentials, create live provider resources, or promote a production deployment as part of this feature branch.

## Shared platform contracts

Every persisted business resource must be scoped to an organization/tenant. Every mutating operation must:
- authenticate the caller and resolve organization membership;
- authorize the requested action against a role/permission policy;
- validate payload shape, size, and allowed state transitions;
- enforce idempotency for externally retried operations;
- record actor, organization, resource, action, timestamp, outcome, and correlation ID;
- emit a domain event through the existing event/outbox pattern where applicable.

Money is stored as integer minor units (paise for INR) in new payment-facing contracts. Currency is explicit and never inferred. GST is a configurable tax policy; 18% may be a default only where the applicable product/tax category supports it, not a universal hard-coded rate. Tax invoices must preserve the tax breakdown used at issue time.

Usage credits are an internal metering unit, not a payment balance. Record immutable usage ledger entries with quantity, unit, provider/model, rate-card version, estimated/settled cost, organization, actor, request ID, and status. Never let a browser submit an authoritative price or balance.

## Module boundaries

### 1. AI Website & App Studio

Core entities: `StudioProject`, `StudioRevision`, `StudioArtifact`, `StudioPreview`, `DeploymentRequest`.

Lifecycle: draft brief → validated specification → generation job → artifact/revision → isolated preview → human review → deployment request → provider deployment → verified deployment.

Initial release should create project briefs and structured generation plans, not execute arbitrary generated code on the application server. Build execution must happen in an isolated provider sandbox with resource limits, no ambient credentials, restricted network egress, artifact scanning, and explicit approval before deployment. Generated output is untrusted input.

Supported starter templates should be versioned and reviewed. Template metadata includes supported capabilities, dependencies, required environment variables, security posture, and maintenance owner.

### 2. Commerce Engine

Core entities: existing `Customer`, `Order`, `Subscription`, `BillingEvent`, `WebhookEvent`, plus reviewed catalogue, product/price, invoice, tax, and refund extensions only where absent.

Provider adapters: Razorpay for India-first UPI/cards/netbanking; Stripe for supported international flows; PayPal only where commercially required. Use hosted checkout/tokenized provider flows. Store provider customer/payment references, never PAN/CVV or raw card details.

Webhook processing must verify provider signatures, persist the event before processing, enforce unique provider event IDs, handle out-of-order delivery, and make handlers idempotent. Refunds and subscription changes require explicit authorization and reconciliation.

India tax support must model seller/buyer GSTINs when applicable, place of supply, HSN/SAC, taxable value, CGST/SGST/IGST, cess where applicable, invoice numbering, credit notes, and export/SEZ cases. Tax calculation must be server-side and policy-driven.

### 3. Multi-Model AI Gateway

Provider adapters expose a common request/response contract while preserving provider-specific capabilities. Initial providers: OpenAI, Anthropic, Google Gemini. Future adapters can be added without coupling the UI to vendor SDKs.

Gateway responsibilities:
- provider/model capability registry and health state;
- policy-based routing and fallback;
- per-organization model allowlists and budgets;
- prompt/response size limits and timeout controls;
- sensitive-data redaction hooks;
- usage and cost metering;
- provider error normalization and trace correlation.

Do not claim zero-retention or privacy guarantees unless supported by the provider contract and configured account terms. Provider readiness is not the same as a successful inference.

### 4. Agent Marketplace

Agent manifests are versioned and declarative. Each manifest declares purpose, input/output schema, allowed tools, required scopes, model constraints, budget ceiling, timeout, retry policy, and human-approval points.

Tool execution uses a server-side registry and allowlist. No arbitrary shell, filesystem, unrestricted HTTP, or cross-tenant tool access. Runs have states such as queued, awaiting approval, running, succeeded, failed, cancelled. Tool calls and approvals are auditable. Marketplace publication requires review and version pinning.

### 5. Infrastructure Manager

Initial adapters: Vercel and GitHub. Model connected accounts as references to provider-managed credentials; do not persist plaintext tokens. Use least-privilege OAuth/app installation scopes and encrypted secret storage if a provider integration requires credentials.

The module may inspect projects, deployments, build outcomes, domains, and health. Deployment creation, environment-variable mutation, domain changes, production promotion, rollback, and deletion are privileged actions requiring a fresh confirmation and audit record.

## Navigation and UX

Add a single Platform Studio surface under the existing Command Center. It should link to:
- Website & App Studio
- Commerce
- AI Gateway
- Agent Marketplace
- Infrastructure

The first iteration must be honest about readiness: show available, planned, needs-configuration, and approval-required states. Do not display fake usage, fake deployment history, fake products, or simulated provider connections as real data. Use clear empty states until backed by persisted records and live service checks.

## Delivery phases

### Phase 0 — architecture and control surface
- Add this implementation contract.
- Add a Platform Studio landing page that describes modules and readiness without claiming backend completion.
- Preserve existing navigation and routes.
- Run lint, typecheck, tests, and build in CI.

### Phase 1 — shared governance and persistence
- Review existing auth/organization/audit/event patterns.
- Add schema changes only for missing shared entities.
- Add tenant-scoped service contracts, authorization, idempotency, and audit coverage.
- Add migrations and rollback notes; apply only in a controlled environment.

### Phase 2 — AI Gateway and Agent Marketplace
- Extract current provider calls behind adapters.
- Add model catalogue, usage ledger, budget policies, agent manifests, tool registry, approval workflow, and run persistence.
- Add contract tests and provider-mocked integration tests.

### Phase 3 — Commerce
- Reconcile existing payment models before extending schema.
- Add product/price catalogue and tax/invoice services.
- Add Razorpay/Stripe sandbox adapters and signed webhook tests.
- Verify INR paise arithmetic, rounding, refunds, retries, reconciliation, and GST cases.
- Keep live payment execution disabled until separately approved.

### Phase 4 — Website & App Studio
- Add project brief/spec persistence, template registry, generation jobs, artifact versions, and isolated preview integration.
- Start with provider-backed sandboxes; do not run untrusted generated code in Next.js/Vercel server functions.
- Add review/approval and deployment handoff.

### Phase 5 — Infrastructure Manager
- Add read-only GitHub/Vercel inventory and deployment status first.
- Add deployment actions only with scoped credentials, explicit confirmation, audit, and preview-first defaults.

## Acceptance criteria

- No production route or existing Command Center behavior regresses.
- All data access is tenant-scoped and authorization-tested.
- All mutation routes validate input and apply rate limits.
- Provider secrets are never returned to the browser or written to logs.
- Payment/webhook flows are idempotent and sandbox-tested.
- All money calculations use integer minor units and explicit currency.
- AI/agent usage is metered and budget-enforced server-side.
- Generated code is isolated and reviewed before deployment.
- Infrastructure mutations are approval-gated.
- CI passes: lint, typecheck, tests, build.
- Preview smoke tests pass before any production promotion.

## Rollout and operational controls

Feature flags should gate each module independently. Initial defaults: Studio generation disabled until a sandbox is configured; live payment execution disabled; agent tools restricted to read-only; infrastructure actions read-only; production deployment actions disabled. Log correlation IDs, provider request IDs where safe, and outcome metadata, never secrets or raw payment details.

Production rollout is a separate approval step. A successful branch commit or preview deployment is not authorization to merge, promote, activate payment processing, or run migrations.
