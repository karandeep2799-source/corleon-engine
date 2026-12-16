# Corleon Engine — Codex instructions

## Repository structure
- This is a pnpm 12.4.0 monorepo. The Next.js 16 application lives in `apps/web`.
- Preserve the existing workspace architecture and package boundaries.
- Use TypeScript and the existing patterns before introducing new dependencies.

## Required verification
Run from the repository root:
- `pnpm install --frozen-lockfile`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`

Do not claim a check passed unless its command or CI result confirms it.

## Review priorities
Report only actionable bugs, security vulnerabilities, data-loss risks, untested behavior, or breaking changes. Prioritize findings by severity and include the affected file and a concrete remediation. Avoid cosmetic or speculative comments.

## Security and integrations
- Keep credentials server-side. Never print, commit, or expose secrets in client bundles, URLs, logs, test snapshots, or API responses.
- External integrations must be disabled by default, feature-flagged, bounded, validated, and fail closed.
- Grant least-privilege permissions. Prefer read-only APIs unless a separately approved workflow requires writes.
- Do not add automatic approvals, merges, payments, production mutations, or deployment actions without explicit approval.
- Treat upstream responses as untrusted input; normalize them and never return raw upstream error bodies.
- Add tests for validation, authorization, failure paths, and credential non-disclosure when changing integration code.

## Financial correctness
- Store monetary values as integer paise. Apply the configured GST rules explicitly; do not use floating-point arithmetic for money.

## Change discipline
- Keep changes focused on the requested task. Preserve existing behavior outside its scope.
- Do not modify production configuration, rotate credentials, run migrations, merge pull requests, or deploy production as part of routine fixes.
- Update integration documentation and `.env.example` when configuration or behavior changes.
