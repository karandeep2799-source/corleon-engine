# Corleon Realty & RWA Platform

## Status

The `/realty/rwa` route is an interface foundation using explicitly illustrative in-code records. It is not an investment marketplace, issuer portal, custody system, transfer agent, exchange, or production tokenization service. It does not connect wallets, accept investor data, create offers, execute trades, move funds, or deploy contracts.

## Product scope

The platform is designed around a controlled real-world asset lifecycle:

1. Asset intake and document inventory.
2. Property, title, encumbrance, valuation and cash-flow diligence.
3. Legal structuring and rights mapping (for example, SPV equity, fund units, contractual economic rights or another counsel-approved structure).
4. Issuer and investor onboarding with identity, KYC/AML and eligibility checks.
5. Permissioned token issuance only after legal and compliance approvals.
6. Transfer restrictions, corporate actions, servicing and reconciliation.
7. Distribution calculations, payment approvals and investor statements.
8. Immutable audit evidence and operational monitoring.

## Proposed architecture

- **Web:** Next.js App Router in `apps/web`.
- **Domain services:** dedicated asset, diligence, issuer, investor, compliance, issuance, transfer, distribution and audit modules.
- **Persistence:** PostgreSQL/Prisma with tenant-scoped records, explicit ownership and lifecycle states.
- **Documents:** encrypted object storage, malware scanning, checksum/version metadata and short-lived access URLs.
- **Identity:** replaceable KYC/KYB provider adapters; never store raw identity documents in application logs.
- **Blockchain:** isolated chain adapter and contract registry. ERC-3643 may be evaluated for permissioned security-token workflows; ERC-20 alone does not implement investor eligibility or securities compliance.
- **Events:** CorleonEvent/outbox pattern with idempotent consumers and reconciliation jobs.
- **Operations:** append-only audit events, human approvals, least-privilege service identities, alerting and incident procedures.

## Non-negotiable controls

- No production issuance, wallet signing, transfer, exchange matching, escrow release or payment without separate explicit approval and verified legal authority.
- Start with local development and testnet-only contracts. No mainnet private keys in Vercel or source control.
- Separate issuer, administrator, compliance officer, operations and investor roles; enforce authorization server-side on every request.
- Require dual control for issuance, pause/unpause, forced transfer, recovery, distributions and other privileged actions.
- Enforce jurisdiction, investor eligibility, transfer restrictions, sanctions screening and lock-up rules both on-chain and in the application.
- Maintain an auditable evidence trail for policy versions, approvals, provider responses, contract addresses, transaction hashes and reconciliation outcomes.
- Treat external property, investor and provider content as untrusted data.
- Never represent a token as direct legal title to real property unless the underlying legal instruments actually confer that right.

## India launch gate

The product must not assume that tokenization itself makes a property interest freely tradeable. Before any India-facing offer, Indian securities and real-estate counsel must determine the legal instrument, issuer, eligible investor class, offer restrictions, disclosure regime, intermediary obligations, custody/settlement model and permitted distribution channels. Assess SEBI requirements including applicable REIT/SM-REIT rules where relevant, Companies Act and securities requirements, PMLA/KYC obligations, FEMA and cross-border rules, stamp duty, registration, income tax and GST. Regulatory treatment depends on the actual rights and structure; an ERC-3643 contract is a technical control, not regulatory approval.

## Production readiness sequence

1. Approve product requirements and target jurisdictions.
2. Obtain a written legal structuring memo and issuer responsibility matrix.
3. Complete threat model, privacy impact assessment and provider due diligence.
4. Implement tenant isolation, RBAC/ABAC, audit, document security and data retention.
5. Add database schema and reviewed migrations (not run automatically at deploy).
6. Integrate sandbox KYC/KYB and screening providers.
7. Implement contract specifications, independent audit and testnet deployment.
8. Test transfer restrictions, recovery, pause, corporate actions, distribution math and reconciliation.
9. Complete penetration test, incident runbooks, operational sign-offs and investor disclosures.
10. Obtain explicit production approval before enabling any live offering or transaction.

## Current UI data

The asset values, target amounts, occupancy and yields on the demo page are fictional sample values for layout demonstration. They are not market data, forecasts, verified valuations or offers to invest.
