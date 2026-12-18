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
| `CORLEON_AI_ACCESS_TOKEN` | Yes | Shared private access token for the AI chat API. Use a long, random value. |
| `OPENAI_API_KEY` | One provider key | Enables OpenAI chat. |
| `ANTHROPIC_API_KEY` | One provider key | Enables Claude chat. |
| `GOOGLE_GENERATIVE_AI_API_KEY` | One provider key | Enables Gemini chat. |
| `OPENAI_MODEL` | No | Overrides the default OpenAI model (`gpt-6.3-astra`, Responses API). |
| `ANTHROPIC_MODEL` | No | Overrides the default Anthropic model (`claude-sonnet-5`). |
| `GOOGLE_MODEL` | No | Overrides the default Gemini model (`gemini-3.8-flash`). |

At least one provider key and the access token are needed for chat to work. The browser stores the access token in session storage only; provider API keys remain server-side. The chat route validates message shape and size, reads request bodies with a hard byte cap, times out upstream calls, normalizes provider errors, disables response caching, and applies a bounded per-instance request limit. OpenAI requests use the Responses API with response storage disabled. The rate limiter remains process-local and is not a substitute for a shared Redis/Upstash limiter.

After setting variables, redeploy the Vercel project. The app's Integrations page and `/api/ai/status` report provider configuration without exposing secret values. The Agents, Knowledge Hub, Tasks, and Activity pages remain setup states until their respective runtimes and persistence integrations are connected. The shared-token gate is not real user authentication or organization membership enforcement. Conversations are not durably stored and the API currently returns completed JSON rather than a token stream. Do not expose this gateway as a public multi-user service until real session authentication, tenant-scoped authorization, shared rate limiting, persistent conversation storage, and streaming/cancellation are implemented and tested.

## AI workspace delivery status\n\nThe current branch adds a typed provider adapter, provider response normalization, bounded request parsing, security-focused route tests, and provider configuration documentation. It does **not** claim production-grade multi-user identity, persistent chat history, token streaming, retrieval-augmented knowledge, or autonomous agent execution. The Prisma schema already contains `CloudWorkspace` and `Organization` concepts; those models are not yet linked to a verified authenticated session in the AI routes. No database migration is generated or applied by this increment.\n\n## Release safety

- Keep production financial execution disabled; Binance integration is market-data and paper-trading only.
- Do not apply Prisma migrations as part of a web deployment.
- Commission-release cron fails closed unless `CRON_SECRET` is configured in Vercel; do not configure it until commission release is explicitly approved.
- Configure secrets only in Vercel's environment-variable manager; never commit populated environment files.
- Merge and promote only after CI, preview route checks, and application smoke tests pass.
