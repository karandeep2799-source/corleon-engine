# Corleon Business OS

The Business workspace is available at /business inside the existing Next.js application.

## Included in this operational release

- PostgreSQL-backed leads and CRM pipeline stages.
- INR income and expense ledger with integer paise storage (BigInt; no floating-point money).
- GST-aware invoice drafts with integer basis-point tax calculations; a valid ISSUED → PAID transition posts the invoice total to the income ledger in the same transaction.
- Persistent tasks, owner approval requests, workflow definitions and audit events.
- Live dashboard aggregates derived from saved records; no seeded or illustrative financial totals.
- AI provider health from the existing Corleon AI status endpoint and optional chat through the existing protected AI API.
- Responsive workspace navigation and a private owner-key connection screen.

## Required deployment configuration

Set these variables in the Vercel project:

- DATABASE_URL: PostgreSQL connection string.
- CORLEON_BUSINESS_ACCESS_TOKEN: random secret with at least 32 characters. Treat it as a password; never commit it.
- CORLEON_BUSINESS_ORGANIZATION_SLUG: optional; defaults to corleon-business.
- CORLEON_BUSINESS_ORGANIZATION_NAME: optional; defaults to Corleon Business.
- CORLEON_BUSINESS_ORGANIZATION_ID: optional existing organization ID. When set, that organization must already exist.

Apply the Prisma migration before using the page:

    pnpm prisma:generate
    pnpm prisma:deploy
    pnpm --filter @corleon/web typecheck
    pnpm --filter @corleon/web test
    pnpm --filter @corleon/web build

Generate a high-entropy owner key locally (for example, with openssl rand -base64 48). Enter it into the /business connection screen. The key is held in page memory and sent only in the x-corleon-business-token HTTPS request header; it is not saved in local storage.

## Data and security model

This first operational slice is a private single-owner workspace protected by a server-verified shared owner key and scoped to exactly one configured organization. A missing or short access key disables the API. The database is not queried until access is verified. Mutations are organization-scoped, use validated inputs, are written with audit events in a database transaction, and money is stored as integer paise. The API applies same-origin checks, per-process IP rate limiting, constant-time token comparison and no-store responses.

This is not yet a multi-user authentication or RBAC implementation. Do not distribute the owner key to employees or customers. Before multi-user access, add a real identity provider, server-side sessions, organization-membership checks and role-specific permissions.

## Explicit safety boundaries

- Creating an invoice draft or marking it issued/paid updates internal records only. Marking an invoice PAID also posts its total as income exactly once. It does not send an invoice, collect money, initiate a real payment, initiate a refund or contact a customer. Invoice transitions are restricted to DRAFT → ISSUED/VOID and ISSUED → PAID/VOID; paid and void invoices are terminal.
- Approval decisions are persisted and audited but do not execute the action being reviewed.
- Workflow definitions can be saved and paused/activated as configuration, but no scheduler or external-action runner is enabled in this release.
- AI responses are advisory and do not execute business operations.
- No payment card data, provider credentials or bank credentials are stored by this module.

## Operational notes

The dashboard uses the current calendar month in Asia/Kolkata. Keep a valid PostgreSQL backup and apply schema migrations as a reviewed release step. Validate the migration against a non-production database in preview before production promotion.
