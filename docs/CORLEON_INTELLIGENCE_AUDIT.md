# Corleon Intelligence implementation audit

Date: 2026-12-18
Branch: `feat/corleon-intelligence-platform`
Audited head: `da53e2156c21abc45db8c1cd0ad31b6f3fbf09ee`
Base: `main` at `a5c81fb65e5669e272135d2b239be6a3cc8b54d4`

## Repository baseline

- Existing monorepo: Next.js 16 / React 19 / TypeScript, pnpm 12 workspaces, Turborepo, Prisma and PostgreSQL.
- Existing web application: `apps/web`; shared UI package: `packages/ui`.
- Existing AI modules: `src/ai/client.js`, `src/ai/agents.js`, `apps/web/app/api/ai/chat/route.ts`, and `apps/web/app/api/ai/status/route.ts`.
- Existing MCP policy module: `src/mcp/policy.js`.
- Existing CI validates lint, typecheck, tests and build, but its push trigger does not include this feature branch. Pull requests targeting main are covered.
- Prisma contains business/affiliate/payment models, `User`, `Organization`, `OrganizationUser`, and a separate `CloudWorkspace` domain. The inspected schema does not connect the AI gateway to a verified authenticated session or provide conversation/message/usage records.
- Current Command Center UI is a single client component at `apps/web/app/page.tsx`. Agents, Knowledge, Tasks and Activity are explicitly setup/empty states, not live runtimes.

## Findings and risks

1. The chat route implements three provider integrations inline. This duplicates provider concerns and makes adding providers, testing, and consistent error handling harder.
2. Chat access is controlled by one shared `CORLEON_AI_ACCESS_TOKEN`; it is not user identity or workspace authorization. It must not be represented as multi-tenant authentication.
3. The rate limiter is process-local memory. It resets on cold starts and is not shared across Vercel instances.
4. Conversation history is held in React state only; no durable persistence, ownership model, or deletion/export lifecycle exists.
5. The current API returns one completed JSON response, not a cancellable token stream.
6. The root UI labels platform health as operational while specialist features are setup placeholders. Readiness labels should remain capability-specific.
7. The feature branch's latest commit has successful Vercel deployment status checks. This does not establish that lint, typecheck, tests, or build have passed for the branch.
8. The root-level file named `corleon ai` contains only the text `corleon ai` and has no apparent application purpose; it is removed in this implementation cleanup.

## Phase 1 implementation boundary

This increment introduces a typed provider boundary, OpenAI Responses API support, current configurable model defaults, bounded request parsing, provider normalization, route/provider regression tests, and explicit operating documentation. It preserves the existing JSON API contract and browser UI. It does not claim to deliver authentication, durable history, shared rate limiting, or streaming.

Those capabilities require a deliberate identity/session implementation, a verified relation from authenticated users to an organization/workspace, and reviewed Prisma migrations. Existing `Organization`/`OrganizationUser` and `CloudWorkspace` models must not be treated as connected until that mapping is implemented and tested. The current shared-token mechanism is retained only as a private single-workspace gate. No production deployment, migration, merge, payment action, or live financial execution is authorized by this change.

## Required next steps

1. Select and implement a real authentication/session mechanism and workspace membership enforcement.
2. Add tenant-scoped conversation/message/usage models and repositories with migration tests.
3. Replace process-local throttling with a shared store and add abuse controls.
4. Add streaming, cancellation, retry, and persistence with end-to-end tests.
5. Add file ingestion, retrieval, source citations, tool permissions, approvals, and agent sessions in separate reviewed increments.
6. Make CI validate feature branches and require the full validation suite before merge.


## Phase 2 persistence groundwork (2026-12-18)

The branch now adds Auth.js Prisma-adapter storage primitives and durable AI persistence models in `prisma/schema.prisma`:

- `Account`, `Session`, and `VerificationToken` tables plus `User.emailVerified` and `User.image`.
- `AiConversation`, `AiMessage`, and `AiProviderUsage` with user ownership and optional organization association.
- PostgreSQL migration `20261218190000_add_intelligence_auth_persistence` and `migration_lock.toml`.
- Operational/release gates in `docs/AI_AUTH_PERSISTENCE_ROADMAP.md`.

This is schema groundwork only. Auth.js dependencies/configuration, Google and verified email sign-in, session enforcement, organization membership authorization, durable chat handlers, and integration tests are not yet implemented. The migration has not been executed. No CI run has been observed for the latest branch head, so schema validity, migration application, tests, lint, typecheck, and build remain unverified. The existing shared-token route is intentionally unchanged until a complete authenticated replacement is ready.


## Auth.js and durable chat increment (2026-12-18)

The branch now contains an initial Auth.js v5 integration using the official Prisma adapter, database-backed sessions, optional Google OAuth, and optional passwordless email sign-in. It includes a login page, auth route handlers, a Prisma singleton, and session typing. The AI chat route accepts authenticated sessions and persists per-user conversations, messages, and provider usage. Conversation list/detail/delete endpoints apply user ownership filters to every query.

A temporary legacy shared-token path remains for compatibility; it is not multi-tenant authentication and does not persist user-owned conversations. Authenticated requests do not accept browser-supplied user or organization IDs. Organization-level access has not yet been exposed in the AI UI/API.

The package manifest now includes Auth.js and related packages, but `pnpm-lock.yaml` has not yet been regenerated. A dedicated lockfile-generation workflow was added, but no run/artifact has been observed. CI and deployment are therefore blocked/unverified until the lockfile is generated and the full validation suite passes. No production migration or deployment has occurred.


## Shared rate limiting increment (2026-12-18)

The AI chat route now supports an atomic Upstash Redis rate limiter via the REST API. It uses a Lua EVAL operation, hashed identity keys, a 12-request/60-second window, and fails closed if a partially configured or unavailable shared store is selected. A bounded process-local fallback is retained only when neither Upstash variable is configured, primarily for local development. Preview/production still need the operator to provision and configure Upstash credentials. Streaming/cancellation and organization-level AI authorization remain open work.


## Streaming increment (2026-12-18)

The authenticated AI workspace now uses a new SSE route for streamed text deltas with request cancellation propagated to provider fetches. OpenAI Responses, Anthropic Messages, and Google Gemini streaming endpoints are supported through a normalized adapter. Completed assistant responses and available usage metadata are persisted. The legacy shared-token JSON endpoint remains for compatibility. Real provider streaming and client-disconnect behavior still require preview end-to-end tests; Vercel build-rate-limit failures have prevented a preview deployment so far.


## Knowledge Hub increment (2026-12-18)

The Knowledge Hub is no longer only an empty state. Authenticated users can create private manual sources, ingest bounded plain text/Markdown, deduplicate by SHA-256 content hash, chunk text with overlap, list indexed documents, and test lexical retrieval. Authenticated chat automatically retrieves up to five relevant chunks scoped to the signed-in user and passes them as untrusted reference context to the selected provider. New Prisma models and a review-only migration back this feature.

This first implementation does not include embeddings/vector search, PDF/OCR, browser or app connectors, scheduled refresh, document deletion, or organization-shared knowledge. The migration has not been applied. The new knowledge routes and chunking/retrieval tests are part of the pending CI validation.


Knowledge source and document deletion endpoints are now available. Both use user-scoped `deleteMany` filters; the schema's cascade relations remove dependent documents/chunks when a source or document is deleted. The Knowledge Hub UI exposes these controls with confirmation prompts.
