# Corleon Engine — Claude Code Operating Guide

## Project shape
- This is a pnpm 12 + Turborepo monorepo. Node.js support is >=22 <25; Vercel currently uses Node 24.x.
- Deployable Next.js 16 application: `apps/web` (Vercel project root).
- Shared workspace packages: `packages/*`.
- Existing backend, AI, MCP and cash-flow modules: `src/` and `api/`.
- Prisma schema and migrations: `prisma/`.
- Documentation: `docs/`.
- Use the existing package boundaries and import conventions. Do not create a parallel app or duplicate established services.

## Commands
- Install: `pnpm install --frozen-lockfile`
- Dev: `pnpm dev`
- Lint: `pnpm lint`
- Typecheck: `pnpm typecheck`
- Tests: `pnpm test`
- Build: `pnpm build`
- Prisma client generation: `pnpm prisma:generate`

Run the narrowest relevant checks while iterating, then the full applicable suite. Report commands that could not be run and why.

## Mandatory engineering rules
1. Inspect the existing implementation, git status, relevant tests and callers before editing. Preserve the current architecture and unrelated user changes.
2. Prefer minimal, focused diffs. Do not rewrite files or migrate frameworks just to satisfy a local preference.
3. Treat all external input as untrusted. Validate at API boundaries; enforce authentication and authorization server-side; never trust client-provided roles, ownership, prices or payment state.
4. Never expose secrets, tokens, provider keys, database URLs or personal data in source, logs, client bundles, examples or test snapshots. Use environment variables and update `.env.example` with placeholders only when needed.
5. Money is represented as integer paise in INR-sensitive business logic. Preserve existing currency and rounding conventions; GST default is 18% only where the existing business rule calls for it.
6. Financial execution, trading, payouts, payment capture/refunds and commission release remain disabled or in test/paper mode unless the user explicitly authorizes the specific production action.
7. Do not run production deployments, promote deployments, apply database migrations, mutate production data, activate live payment credentials, merge PRs or push to protected branches without explicit authorization for that exact action.
8. Do not run destructive commands, force-push, rewrite git history, or remove user data. Ask before any operation with irreversible effects.
9. Do not invent environment variables, API contracts, schema fields or provider capabilities. Verify them in source/docs or mark assumptions clearly.
10. Add or update tests for behavior changes, security boundaries and regressions. Keep accessibility, responsive behavior and loading/error/empty states in scope for UI work.

## Working protocol
- Start with a read-only assessment: inspect branch/status, project instructions, relevant files, tests and current behavior.
- For non-trivial work, present a short plan and risks before editing.
- Implement on the current feature branch unless asked otherwise.
- Review the final diff for correctness, security, data loss, scope creep and accidental secrets.
- Run lint, typecheck, tests and build when feasible. Never claim a check passed unless it was run and passed.
- Summarize changed files, decisions, checks, known limitations and any required human approval.

## Git and deployment
- Never commit directly to `main`; use a feature branch and PR.
- Vercel project root is `apps/web`; preserve the monorepo build settings documented in README.
- Preview/test validation only by default. Production deployment requires a separate explicit approval.
- Do not change Vercel project settings or environment variables as part of ordinary code changes.

## Response format
Be concise but complete. Distinguish verified facts from assumptions. Call out any security, migration, billing or production risks before suggesting execution.
