# Corleon Exchange — India foundation

This is an additive, gated foundation for an India-first digital-asset product inside Corleon Engine. It is not an exchange, broker, custodian, payment service, or legal-compliance certification.

## Current implementation

- `apps/web/app/exchange/page.tsx`: server-rendered product landing page.
- `apps/web/app/api/exchange/status/route.ts`: read-only capability/status endpoint.
- CoinSwitch PRO Spot signed read-only client: server-time check, portfolio read and order-history read. No create/cancel order methods are exposed.
- Real-money execution is deliberately unavailable.

## Market-data provider onboarding

Before implementing an adapter, confirm commercial data rights, attribution, rate limits, allowed caching, and redistribution. Implement adapters server-side with strict response validation, timeout, circuit breaker, and source timestamps. Never label cached or missing data as live. Keep credentials server-side and redact them from logs.

## CoinSwitch PRO integration

The server-only adapter is at `apps/web/lib/exchange/coinswitch/client.ts`. It uses Node.js Ed25519 signing and CoinSwitch's `X-AUTH-APIKEY`, `X-AUTH-SIGNATURE`, and `X-AUTH-EPOCH` headers. It currently exposes only read operations: server time, account portfolio, and order history. It intentionally has no create-order, cancel-order, transfer, withdrawal, futures, or HFT methods.

Set `COINSWITCH_API_KEY` and `COINSWITCH_SECRET_KEY` only in encrypted server-side environment settings (Vercel project environment variables for the intended preview environment). Do not add either value to a browser bundle, logs, Git, issue comments, or chat. Use an API key with the narrowest permissions CoinSwitch supports; disable withdrawal/transfer permissions if offered. Rotate credentials immediately if exposed.

Before any live execution is implemented: confirm CoinSwitch API account access, verify official endpoint schemas and exchange identifiers, add order precision/minimum-notional checks, idempotent client order IDs, durable order state and reconciliation, rate-limit/backoff handling, circuit breakers, per-bot risk limits, an account-wide kill switch, and explicit owner approval. Live execution and derivatives remain disabled.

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
