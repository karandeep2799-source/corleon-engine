# Corleon Engine

Corleon Engine is a model-independent AI platform and integration backend. The deployable Next.js application lives in `apps/web`; the existing backend modules, Prisma data models, payment/webhook implementations, cash-flow services, and agent integrations remain at the repository root.

## Production stack

- Node.js 24
- pnpm 12 workspaces and Turborepo
- Next.js 16 App Router + React 19 + TypeScript
- Prisma + PostgreSQL
- Vercel deployment
- Existing AI, cash-flow, payment, MCP, and learning modules

## Local development

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Useful checks:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Vercel

The Vercel project root is `apps/web`. The project setting **Include source files outside the Root Directory** is enabled so the app can consume workspace packages and the existing backend implementations.

- Framework: Next.js
- Node.js: 24.x
- Package manager: `pnpm@12.4.0` (Corepack enabled)
- Install command: `cd ../.. && pnpm install --frozen-lockfile`
- Build command: `cd ../.. && pnpm turbo run build --filter=@corleon/web`
- Next.js output: `.next` (framework default)
- Deployment config: `apps/web/vercel.json`

The Next.js route handlers in `apps/web/app/api/` expose `/api/cron/release-commissions` and `/api/webhooks/stripe`, reusing the existing cash-flow and Stripe webhook services in `src/`. Legacy root `api/` handlers remain in the repository for compatibility.

The Vercel project uses `ENABLE_EXPERIMENTAL_COREPACK=1` so the pinned package-manager version is honored.

## Health check

After deployment, `/api/health` returns a machine-readable health response.

## Workspace layout

```text
apps/web       Deployable Next.js application and App Router endpoints
packages/ui    Shared React UI primitives
api/           Existing API and webhook implementations
src/           Existing AI, cash-flow, and MCP modules
prisma/        Existing Prisma schema
docs/          Architecture and operating documentation
```

## Corleon AI workspace

The root route (`/`) is the Corleon AI Command Center. It provides a responsive workspace UI, provider readiness visibility, and a protected chat endpoint for OpenAI, Anthropic Claude, and Google Gemini.

### AI environment configuration

Set these variables in the Vercel project environment manager (never commit real values):

| Variable | Required | Purpose |
| --- | --- | --- |
| `AUTH_SECRET` | Yes for sign-in | Auth.js session and verification-token encryption. Generate with `openssl rand -base64 32`. |
| `AUTH_GOOGLE_ID` + `AUTH_GOOGLE_SECRET` | Optional pair | Enables Google OAuth. Register `/api/auth/callback/google` for the preview/production host. |
| `EMAIL_SERVER` + `EMAIL_FROM` | Optional pair | Enables passwordless email sign-in through a verified SMTP sender. |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Recommended for preview/production | Enables atomic, shared AI rate limiting across serverless instances. Configure both or neither. |\n| `CORLEON_AI_ACCESS_TOKEN` | Temporary compatibility | Legacy single-workspace API token. Remove after all clients migrate to Auth.js sessions. |
| `OPENAI_API_KEY` | One provider key | Enables OpenAI chat. |
| `ANTHROPIC_API_KEY` | One provider key | Enables Anthropic chat. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | One provider key | Enables Google chat. |
| `OPENAI_MODEL` | No | Overrides the OpenAI model (default `gpt-6.3-astra`, Responses API). |
| `ANTHROPIC_MODEL` | No | Overrides the Anthropic model (default `claude-sonnet-5`). |
| `GOOGLE_MODEL` | No | Overrides the Google model (default `gemini-3.8-flash`). |

Configure `AUTH_SECRET` and at least one sign-in provider (Google or SMTP email) to activate account sign-in. Configure at least one AI provider key to use chat. Auth.js uses database-backed sessions and the Prisma adapter. Authenticated chat stores conversations, messages, and provider/model/status/latency usage records. Conversation list, detail, and delete endpoints scope every query to the signed-in user. The existing shared-token route is retained only as a temporary compatibility path; it is not multi-user authentication and does not create durable user-owned conversations.

The chat API validates message shape and size, reads request bodies with a hard byte cap, times out upstream calls, normalizes provider errors, and disables response caching. OpenAI requests use the Responses API with response storage disabled. When both Upstash REST variables are configured, AI requests use a single atomic Redis Lua script for shared rate limiting across instances. If neither is configured, development uses a bounded process-local fallback; if only one is configured or Redis is unavailable, the API fails closed with 503 rather than silently bypassing the shared limit. Authenticated sessions use a cancellable Server-Sent Events (SSE) endpoint for streamed text deltas and persisted completion/usage records. The temporary legacy shared-token path continues to use the JSON endpoint. Organization-level membership authorization, retrieval-augmented knowledge and live agent execution remain future release gates.

After setting variables, redeploy the preview project. The Integrations page and `/api/ai/status` report provider configuration without exposing secret values. The Knowledge Hub now supports private manual sources and text/Markdown ingestion up to 100 KB per document, content-hash deduplication, 1,600-character chunking with overlap, lexical search, and automatic top-five excerpt retrieval in authenticated AI chat. This is a first lexical retrieval implementation, not embeddings/vector search; PDF parsing, OCR, browser connectors, and scheduled ingestion are not enabled. Agents, Tasks, and Activity remain setup states until their runtimes and persistence integrations are connected.

## AI workspace delivery status

The feature branch adds provider adapters, Auth.js database sessions, Google/email sign-in wiring, per-user conversation persistence, usage records, owner-scoped conversation APIs, shared Redis rate limiting, cancellable SSE streaming, private knowledge ingestion/retrieval, and security regression tests. The Prisma migration is review-only and has not been applied. The lockfile must be generated and committed by the branch CI workflow; the full test/build pipeline must pass before this branch is ready. Do not expose the gateway as a public multi-user service until shared rate limiting, organization-level authorization, streaming/cancellation, and the remaining release checks are complete.

## Release safety

- Keep production financial execution disabled; Binance integration is market-data and paper-trading only.
- Do not apply Prisma migrations as part of a web deployment.
- Commission-release cron fails closed unless `CRON_SECRET` is configured in Vercel; do not configure it until commission release is explicitly approved.
- Configure secrets only in Vercel's environment-variable manager; never commit populated environment files.
- Merge and promote only after CI, preview route checks, and application smoke tests pass.
