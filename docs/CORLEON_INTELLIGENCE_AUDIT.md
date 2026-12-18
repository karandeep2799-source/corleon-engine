# Corleon Intelligence implementation audit

Date: 2026-12-18  
Branch: `feat/corleon-intelligence-platform`  
Audited head: `9c3e021a754d44be7bb65b3aeab91b66893da9ac`  
Base: `main`

## Existing architecture retained

- Next.js App Router, React, TypeScript, pnpm workspaces, Turborepo, Prisma, and PostgreSQL.
- Existing web application remains in `apps/web`; the AI workspace remains integrated into the existing Command Center.
- Existing AI, MCP, business, payment, and learning modules are not replaced by a new standalone application.
- Provider credentials are read only by server-side adapters. Public model status uses capability labels.

## Implemented private-preview capabilities

- Typed model adapter boundary for synchronous and streaming responses.
- Auth.js database sessions using the Prisma adapter, with optional OAuth and passwordless verified email sign-in.
- Authenticated per-user conversations and messages persisted in PostgreSQL.
- Owner-scoped conversation list, detail, and delete endpoints; requests do not accept browser-supplied user IDs.
- Chat UI now exposes recent saved conversations, loading a prior conversation, starting a new conversation, and refreshing history.
- Server-sent-event streaming with request cancellation and usage records.
- Redis-backed atomic rate limiting when both Redis credentials are configured. Production fails closed if the shared limiter is partially configured or unavailable; local in-memory fallback is intended only for development.
- Private knowledge sources and plain-text/Markdown ingestion, SHA-256 deduplication, bounded chunking, lexical retrieval, search, and deletion.
- Request byte limits, input validation, sanitized errors, no-store response headers, and targeted regression tests.
- Customer-facing sign-in and model selection use neutral Corleon capability language rather than upstream provider branding.

## Known limitations and release blockers

1. Organization-level RBAC is not yet enforced. User ownership is enforced for the current private workspace, but this is not yet a fully tenant-isolated organization product.
2. Knowledge ingestion is plain text/Markdown only. PDF/DOCX/PPTX/XLSX parsing, OCR, embeddings, vector search, external source connectors, and scheduled ingestion are not implemented.
3. Five guided specialist workflows (research, writing, engineering review, business strategy, and data analysis) now run authenticated single-turn tasks through the selected model adapter. Runs are persisted as user-owned conversations and appear in task history. They are not autonomous agents: no public web browsing, external tool calls, code execution, multi-agent delegation, durable background orchestration, or approval engine is enabled.
4. Research/browser tools, source citation verification, and browser automation are not yet implemented in the product.
5. Sandboxed Python/JavaScript execution, code workspace, artifact generation/export, and collaboration are not yet implemented.
6. Usage is recorded and a private user-scoped activity dashboard is available. Budget enforcement, organization quotas, administrator audit UI, evaluation dashboards, and full trace observability remain outstanding.
7. The legacy shared-token compatibility path remains and must be removed after clients migrate to authenticated sessions.
8. OAuth/email sign-in and provider operations require valid preview environment configuration; credentials are not committed.

## Database and migration safety

- Auth.js adapter tables, AI conversation/message/usage records, and knowledge source/document/chunk records are represented in the Prisma schema.
- Migrations are committed for review only. They have not been applied to production.
- Validate schema and migration behavior against disposable PostgreSQL before any release.
- Verify the deployed database migration history and take a backup before a separately approved migration.
- Never combine a web deployment with an unreviewed production migration.

## Validation status

- The latest branch CI run is being used to validate lockfile generation, dependency installation, Prisma schema, lint, typecheck, tests, and production build.
- An earlier run reached dependency installation and Prisma validation, then was cancelled before lint/typecheck/tests/build. That is not a passing validation result.
- Do not mark this branch production-ready until the latest complete CI run passes and preview smoke tests cover sign-in, session expiry/revocation, cross-user isolation, conversation persistence/deletion, streaming cancellation, rate limiting, knowledge deletion, and provider failures.

## Release boundary

This branch is a private preview foundation. Do not merge, promote, deploy to production, apply migrations, activate billing, or enable financial execution without explicit approval. No financial execution is part of Corleon Intelligence.
