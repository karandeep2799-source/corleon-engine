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

## Corleon Intelligence workspace

The root route (`/`) is the Corleon Intelligence workspace inside Corleon Engine. The customer-facing product uses original Corleon branding and capability labels. Upstream model identifiers and credentials remain server-side implementation details.

### Included in the private preview

- Responsive command center and AI chat workspace with cancellable streamed responses.
- Account sign-in through configured OAuth or verified email-link authentication, backed by database sessions.
- User-owned conversation history with open, new-chat, and delete API support.
- Five guided specialist workflows: research analyst, writing studio, engineering reviewer, business strategist, and data analyst.
- Specialist results are stored in the user's conversation history and can use excerpts from that user's private knowledge hub.
- Private knowledge sources with plain-text/Markdown ingestion, content-hash deduplication, chunking, lexical search, and retrieval context.
- Private activity dashboard with request totals, success/failure status, timestamps, and latency.
- Task history view for completed specialist runs.
- Server-side model adapter routing, bounded request bodies, sanitized errors, no-store responses, and shared rate limiting.

### Configure a preview environment

Set the following in the Vercel project environment manager:

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. |
| `AUTH_SECRET` | Auth.js session and verification-token encryption. Generate with `openssl rand -base64 32`. |
| One verified sign-in method | Configure the OAuth credentials or the SMTP sender settings in the private environment manager. |
| At least one model credential | Configure one or more server-side model adapters. Never use `NEXT_PUBLIC_*` for secrets. |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Shared atomic rate limiting across serverless instances. Required for production AI requests; configure both. |

The Integrations page shows capability readiness without displaying credentials or upstream model identifiers. Production AI requests fail closed when shared rate limiting is missing, partially configured, or unavailable. A bounded process-local fallback is only available outside production.

### Specialist workflow boundaries

The five specialists currently perform guided, single-turn tasks using the selected model and the user's retrieved workspace knowledge. They do not browse the public web, execute code, trigger external integrations, or perform autonomous multi-step actions. The research specialist explicitly identifies claims requiring external verification; it does not invent citations. Agent outputs are saved as conversations, and the Tasks view lists those runs.

### Knowledge and data handling

The Knowledge Hub currently accepts manually entered text and Markdown content up to 100 KB per document. It deduplicates by content hash, chunks content for lexical retrieval, and adds relevant excerpts to authenticated chat and specialist requests as untrusted reference material. PDF/DOCX/PPTX/XLSX parsing, OCR, embeddings/vector retrieval, external source connectors, and scheduled ingestion are not enabled in this preview.

### Validation and migration safety

The Prisma schema and migrations are review-only until a separately approved database migration. Validate schema and migration behavior against disposable PostgreSQL first. Full CI must pass Prisma validation, lint, typecheck, tests, and production build before the branch is considered release-ready. Preview smoke tests must cover sign-in, session revocation, cross-user isolation, conversation deletion, stream cancellation, rate limiting, knowledge deletion, specialist runs, and provider failure paths.

The implementation audit is maintained in `docs/CORLEON_INTELLIGENCE_AUDIT.md`; the product scope and phased roadmap are in `docs/CORLEON_INTELLIGENCE_PRODUCT_SPEC.md`.

## Release safety

- Keep production financial execution disabled; Binance integration is market-data and paper-trading only.
- Do not apply Prisma migrations as part of a web deployment.
- Commission-release cron fails closed unless `CRON_SECRET` is configured in Vercel; do not configure it until commission release is explicitly approved.
- Configure secrets only in Vercel's environment-variable manager; never commit populated environment files.
- Merge and promote only after CI, preview route checks, and application smoke tests pass.
