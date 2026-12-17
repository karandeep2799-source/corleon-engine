# Corleon Cloud & Commerce

A private, INR-native Cloud & Commerce workspace inside the existing Corleon Engine Next.js application.

## Included in this foundation

- Workspace-scoped website/application project records.
- Product catalogue with integer-paise pricing and inventory.
- AI-agent registry with provider metadata.
- Deployment history model, intentionally read-only until a provider adapter is approved.
- Workspace audit log for resource creation.
- Protected API using a server-side access token, timing-safe comparison, bounded input validation, rate limiting, and private/no-store responses.
- Responsive dashboard at `/cloud-commerce`.

## Stack

- Existing Next.js 16 App Router and React 19 application.
- Existing Prisma/PostgreSQL data layer.
- Prisma migration: `20261218030000_cloud_commerce_foundation`.
- No new runtime dependencies.

## Required configuration

Set `CORLEON_CLOUD_ACCESS_TOKEN` as an encrypted server-side environment variable in Vercel and local development. Use a long random secret. Do not prefix it with `NEXT_PUBLIC_`, commit it, or paste it into source code.

Also configure the existing `DATABASE_URL` for PostgreSQL.

## Database setup

Review the migration, then apply it in a controlled environment:

```bash
pnpm prisma:generate
pnpm prisma:deploy
```

Do not apply the migration to production until the database backup, preview verification, and migration review are complete. No migration is run automatically by the application.

## API

All requests require:
- `x-corleon-cloud-token`: the private workspace access token.
- `x-corleon-workspace`: optional lowercase workspace slug (defaults to `owner-workspace`).

`GET /api/cloud-commerce` returns workspace metrics and recent project, product, agent, deployment, and audit records.

`POST /api/cloud-commerce` accepts one of:
- `{ "kind": "project", "name": "...", "type": "website" | "application" }`
- `{ "kind": "product", "name": "...", "pricePaise": "49900", "inventory": 10 }`
- `{ "kind": "agent", "name": "...", "purpose": "...", "provider": "openai" | "anthropic" | "google" }`

Prices are integer paise in storage. The UI accepts rupees and converts to paise before sending.

## Deliberate safety boundaries

This release does **not**:
- charge, refund, or capture money;
- connect live Razorpay, Stripe, PayPal or other payment credentials;
- register, transfer, or purchase domains;
- deploy projects or provision hosting;
- execute AI agents autonomously;
- store payment-card data.

Those require provider-specific adapters, signed webhooks, authorization scopes, idempotency, audit trails, approval workflows, and separate rollout reviews. The deployment and payment capabilities are explicitly reported as disabled.

## Operational notes

- The token is held in session storage only and is not persisted across browser sessions.
- The in-memory rate limiter is per runtime instance; use a shared limiter such as Redis/Upstash before broad multi-instance public exposure.
- Configure a real identity provider and organization membership/role checks before inviting multiple customers or exposing this to the public.
- Prisma migration and generated client must be applied before enabling the route.
