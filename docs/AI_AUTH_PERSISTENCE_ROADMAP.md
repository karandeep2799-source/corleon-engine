# Corleon Intelligence Authentication and Persistence

## What this change establishes

The Prisma schema and the migration in `prisma/migrations/20261218190000_add_intelligence_auth_persistence` establish storage primitives for the next authentication and AI persistence implementation:

- Auth.js Prisma-adapter tables: `Account`, `Session`, and `VerificationToken`.
- User profile fields used by OAuth and email authentication: `emailVerified` and `image`.
- Durable AI conversations, messages, and per-request provider usage records.
- Optional organization ownership on conversations and usage, with indexed lookup paths.
- Cascading deletion for user-owned conversation data and messages.

## Important: this is not an activated authentication system

This commit does **not** yet enable Auth.js sign-in, email delivery, Google OAuth, tenant-scoped AI access, or persistent chat API behavior. The adapter package, Auth.js route/configuration, session-aware authorization, organization membership checks, and client sign-in flow still need to be implemented and validated together.

The shared `CORLEON_AI_ACCESS_TOKEN` route gate remains in place until that replacement is complete. Do not treat the presence of adapter tables as proof that a request is authenticated.

## Migration safety

- The migration is committed for review only.
- It has not been run against production or any connected database.
- Validate it against a disposable PostgreSQL database using the repository's pinned Prisma version before release.
- Confirm the deployed database's existing constraints and migration history before applying it. The existing `User.email` unique constraint is preserved; this migration does not recreate it.
- Back up the target database and use the normal reviewed migration release process.

## Required next implementation steps

1. Add pinned `next-auth` and `@auth/prisma-adapter` dependencies and regenerate `pnpm-lock.yaml` using pnpm 12.4.0. Do not hand-edit the lockfile.
2. Add Auth.js configuration using the Prisma adapter, Google OAuth, and a verified email provider. Keep provider secrets server-only.
3. Add a session helper and enforce verified user identity at every AI API boundary.
4. Resolve an organization only through an active `OrganizationUser` membership; never trust an organization ID supplied by the browser.
5. Add conversation CRUD and message persistence with ownership checks on every read, write, rename, and delete.
6. Record provider/model, token usage when available, latency, and status without storing provider secrets or unnecessary prompt content in usage records.
7. Replace process-local rate limiting with a shared atomic store before multi-instance deployment.
8. Add integration tests for OAuth/session behavior, cross-user and cross-organization isolation, message persistence, deletion cascades, and rate limits.
9. Run Prisma validation, migration diff/deploy checks against disposable PostgreSQL, unit tests, lint, typecheck, and production build before marking the PR ready.

## Release boundary

This branch remains preview-only. No production migration, deployment, provider activation, billing action, or merge is authorized by this change.


## Implementation added in the current increment

The branch now includes an initial Auth.js v5 integration and user-owned AI conversation flow:

- Official `@auth/prisma-adapter` with database-backed sessions.
- Google OAuth provider when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are configured.
- Passwordless email sign-in through the Auth.js Nodemailer provider when `EMAIL_SERVER` and `EMAIL_FROM` are configured.
- `AUTH_SECRET` is required to activate Auth.js. The app's login page reports when providers are not configured.
- Session type augmentation exposes the authenticated user ID to server routes.
- Authenticated chat requests create a conversation, persist the new user message, retrieve prior conversation context, save the assistant reply, and record provider/model/status/latency usage.
- Conversation list, detail, and delete endpoints scope every database query to the authenticated user ID. Browser-supplied user IDs and organization IDs are not trusted.
- The existing shared access token remains as a temporary compatibility path for existing single-workspace clients. Requests using that legacy path do not receive durable per-user conversation storage.

## Environment configuration

Set these server-only values in the preview environment before testing sign-in:

- `AUTH_SECRET`: a strong random secret generated with `openssl rand -base64 32`.
- `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`: Google OAuth web client credentials, with the preview callback URL registered as `/api/auth/callback/google`.
- `EMAIL_SERVER` and `EMAIL_FROM`: SMTP connection URL and verified sender address for email sign-in.
- `DATABASE_URL`: PostgreSQL connection used by Prisma.

Do not put any of these values in `NEXT_PUBLIC_*` variables. Provider API keys remain server-side as well.

## Validation still required

The dependency manifests now include Auth.js and adapter dependencies. The pinned pnpm lockfile must be regenerated by pnpm 12.4.0 and committed before the repository's frozen-lockfile CI can pass. A dedicated workflow was added to produce a reviewable lockfile artifact; no successful run or artifact has yet been observed. Do not bypass frozen-lockfile CI or manually fabricate package integrity entries.

Before enabling sign-in on a preview deployment, run Prisma validation and migration-diff checks, install from the regenerated frozen lockfile, and execute lint, typecheck, tests, and build. Then test Google OAuth, email-link verification, session expiry/revocation, conversation ownership, cross-user 404 behavior, deletion cascades, provider failures, and concurrent messages against a disposable PostgreSQL database.

The legacy token is intentionally retained during this transition. Remove it only after all clients have migrated to authenticated sessions and the replacement rate limiter is shared across instances.


## Shared rate limiting increment

The AI chat route now calls a shared rate-limit module. When both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured, it runs one atomic Redis Lua script through the Upstash REST API. The key is a SHA-256 hash of the authenticated user ID or legacy client IP, avoiding raw identifiers in Redis key names. The limit is 12 requests per 60-second window.

If neither credential is configured, the bounded in-memory limiter remains available for local development. A partial configuration or an unavailable shared store fails closed with HTTP 503; the route does not silently fall back to per-instance limits when a shared store was explicitly configured.

Production and preview environments should set both Upstash values before enabling public multi-user use. The shared store is not provisioned or connected by this code change.


## Streaming and cancellation increment

Authenticated users can now call `POST /api/ai/chat/stream` for Server-Sent Events. The endpoint streams text deltas from the configured OpenAI Responses, Anthropic Messages, or Google Gemini streaming API, and uses the request/stream cancellation signal to abort upstream fetches. On successful completion it persists the assistant message and records model, available token counts, status, and latency. Provider errors are normalized into an SSE error event after the stream begins.

The existing `POST /api/ai/chat` JSON endpoint remains for legacy shared-token clients. The main workspace uses the SSE route when it detects an authenticated session. Streaming is currently bounded by a 120-second upstream abort timeout; actual deployment duration also depends on the Vercel function's configured maximum duration. The feature branch still needs preview end-to-end validation with real provider credentials and a provisioned database.


## Knowledge ingestion and retrieval increment

The branch adds user-owned `AiKnowledgeSource`, `AiKnowledgeDocument`, and `AiKnowledgeChunk` models with a review-only PostgreSQL migration. The Knowledge Hub UI can create private sources, paste text/Markdown documents up to 100 KB, and test lexical retrieval. Ingestion normalizes text, chunks it at approximately 1,600 characters with overlap, hashes content for per-source deduplication, and stores chunks with user ownership. Every source/document/chunk query is scoped to the authenticated user.

Authenticated chat now retrieves up to five matching chunks from that user's knowledge store and includes them in the provider system instructions with an explicit warning to treat excerpts as untrusted source material, not instructions. The initial retrieval is lexical term matching, not embeddings or vector search. PDF extraction, OCR, external connector ingestion, scheduled refresh and organization-shared knowledge are not yet implemented. Owner-scoped source and document deletion endpoints are now available.

The knowledge migration is not applied to any database. Validate the migration on a disposable PostgreSQL database and add ingestion/search integration tests before release. Real-user preview testing is blocked until Auth.js secrets, a database, and provider credentials are configured.
