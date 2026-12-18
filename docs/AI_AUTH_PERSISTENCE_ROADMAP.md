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
