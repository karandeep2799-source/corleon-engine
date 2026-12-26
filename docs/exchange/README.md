# Corleon Exchange — India foundation

This is an additive, gated foundation for an India-first digital-asset product inside Corleon Engine. It is not an exchange, broker, custodian, payment service, or legal-compliance certification.

## Current implementation

- `apps/web/app/exchange/page.tsx`: server-rendered product landing page.
- `apps/web/app/api/exchange/status/route.ts`: read-only capability/status endpoint.
- No exchange orders, deposits, withdrawals, wallets, KYC decisions, private keys, derivatives, or money movement are implemented.
- Real-money execution is deliberately unavailable.

## Market-data provider onboarding

Before implementing an adapter, confirm commercial data rights, attribution, rate limits, allowed caching, and redistribution. Implement adapters server-side with strict response validation, timeout, circuit breaker, and source timestamps. Never label cached or missing data as live. Keep credentials server-side and redact them from logs.

## Paper trading persistence — next backend step

The fill calculator is pure and deterministic. A persistent paper portfolio still requires:
- authenticated user/workspace ownership and authorization checks using the repository's established auth model;
- reviewed Prisma models and a forward-only SQL migration for portfolios, cash/asset ledger entries, order intents, fills, idempotency keys, and audit events;
- atomic transactions with unique idempotency constraints and replay-safe state transitions;
- a verified database client and test database, plus concurrency and rollback tests.

Do not expose a paper-trading mutation route until those dependencies are verified. Do not store financial balances as floating-point values.

## Configuration

Optional feature flags are documented in `.env.example`. Do not put secrets in this file. A flag alone must never authorize a money movement or order execution; future execution requires authenticated server-side authorization, policy checks, provider controls, audit trail, and a separate approval gate.

## Development

```bash
pnpm install --frozen-lockfile
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web test
pnpm --filter @corleon/web build
```

## Before adding market-data providers

1. Confirm commercial data rights, attribution, rate limits, allowed caching, and redistribution.
2. Implement a server-only adapter with strict response validation, timeout, circuit breaker, and source timestamp.
3. Never label cached or missing data as live.
4. Keep credentials server-side and redact them from logs.
5. Test provider outage, stale data, malformed payloads, and rate limiting.

## Before real-money features

Require a documented legal/compliance assessment for the actual operating entity and service model in India; verify FIU-IND/PMLA applicability and registration/reporting obligations, KYC/AML/CFT, sanctions, records, privacy, tax/TDS, payment provider terms, consumer disclosures, custody and cybersecurity. Obtain provider contracts and sandbox sign-off. Complete threat modelling, independent security testing, reconciliation and restore drills, operational runbooks, and an explicit owner go/no-go approval. Do not infer authorization from third-party articles or API availability.
