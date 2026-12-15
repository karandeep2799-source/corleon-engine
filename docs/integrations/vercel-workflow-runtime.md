# Vercel Workflow SDK runtime

## Scope

The web workspace uses the official `workflow` SDK at a pinned version and wraps the existing Next.js configuration with `withWorkflow()`. Turborepo caches the generated `.well-known/workflow` routes.

The first runtime capability is a durable approval gate. It is intentionally isolated from payments, refunds, trading, billing, and other irreversible actions.

## Enablement

The runtime is disabled unless `WORKFLOW_RUNTIME_ENABLED=true`. The API routes also require a server-side `WORKFLOW_API_TOKEN` with at least 32 characters, sent as a Bearer token. Keep this token in Vercel environment variables; never expose it to browser code.

Enable it only in a preview environment after access controls have been reviewed. Do not enable it in production as part of this change.

## API

### Start an approval

`POST /api/workflows/approvals`

Headers: `Authorization: Bearer <WORKFLOW_API_TOKEN>`

Body:

```json
{
  "requestId": "3f5b1c1a-8d8d-4d11-9a5e-9e3b4a4c0b11",
  "subject": "Review knowledge source publication"
}
```

The request ID is a caller-generated UUID and acts as the durable idempotency identity. Reusing it returns the existing run rather than creating another approval run. Reuse it only for the same logical request and subject.

The response includes the Workflow run ID. Use the Workflow CLI or Vercel Workflow Observability to inspect run progress.

### Submit a decision

`POST /api/workflows/approvals/:requestId/decision`

Headers: `Authorization: Bearer <WORKFLOW_API_TOKEN>`

Body:

```json
{
  "approved": true,
  "actorId": "internal-reviewer-id",
  "reason": "Source verified"
}
```

The workflow resumes and resolves to an approval result. A second decision is rejected.

## Security boundaries

- Both endpoints are server-to-server only and fail closed when disabled or unconfigured.
- Request identifiers are UUID-validated; request bodies are size-limited; responses are not cacheable.
- The shared token authenticates a trusted service, not an individual human. Before connecting a user-facing approval UI, integrate Corleon's identity provider, role/permission checks, tenant scoping, and an immutable business audit record.
- The approval workflow itself has no external side effects. Any downstream action must be a separate idempotent step with domain-level authorization.
- Do not enable speculative decisions for payments, refunds, trades, or other irreversible operations.
- No production environment variables are changed by this repository change.

## Local validation

```bash
pnpm install --frozen-lockfile
pnpm --filter @corleon/web lint
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web test
pnpm build
```

Use `npx workflow health` and `npx workflow web` while running locally. The Workflow SDK's version-matched documentation is bundled under `node_modules/workflow/docs/`.
