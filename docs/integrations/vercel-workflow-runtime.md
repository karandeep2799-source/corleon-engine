# Vercel Workflow SDK runtime

## Scope

The web workspace uses the official `workflow` SDK pinned to `5.11.0` 5.11.0 and wraps the existing Next.js configuration with `withWorkflow()`. Turborepo caches the generated `.well-known/workflow` routes.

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

The decision route first atomically inserts a row keyed by the UUID in PostgreSQL. A unique primary key arbitrates concurrent requests across server instances: the first decision wins, an exact retry reuses the stored decision and timestamp, and a different decision receives HTTP 409. The stored decision is then delivered to the Workflow hook. If delivery fails, retry the exact same body; do not submit a changed decision.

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

Apply the approval-decision table migration before enabling the approval runtime: `pnpm prisma:deploy`. Confirm `DATABASE_URL` points to the intended preview database and verify the migration completed. If the migration is not applied, decision submission fails closed with HTTP 503. Use `npx workflow health` and `npx workflow web` while running locally. The Workflow SDK's version-matched documentation is bundled under `node_modules/workflow/docs/`.


## Workflow 5.11.0 concurrency locks

The SDK exposes `experimental_lock()` for concurrency limits shared across runs in the same Workflow project and environment. It is available on the Vercel World in Workflow 5.11.0 and requires workflow spec version 11. The default lock concurrency is 1 (mutex); leases range from 1 minute to 1 day and default to 1 hour.

The order-confirmation workflow uses this API to serialize sends for the same opaque order ID across concurrent runs:

```ts
import { experimental_lock } from "workflow";

export async function orderConfirmationWorkflow(order: OrderConfirmationInput) {
  "use workflow";

  await using lock = await experimental_lock(
    `corleon:order-confirmation:${order.orderId}`,
    { concurrency: 1, lease: "10m" },
  );

  return await sendOrderConfirmation(order);
}
```

The workflow validates the order ID before using it as a lock key. The send step uses a stable SHA-256-derived, order-scoped Resend idempotency key and a bounded HTTP timeout. The lock serializes concurrent sends; provider idempotency remains the final duplicate-send safeguard. The fencing token is not currently passed to Resend because the email API does not expose a fencing-token contract.

Choose opaque, non-PII lock keys (maximum 512 UTF-8 bytes). Keep the same concurrency setting for every call using a given key. A lease expiry causes subsequent workflow operations under that lock to fail with `LockLostError`; it does not cancel a step that is already running. For external resources that can enforce fencing, persist the `fencingToken` as a 64-bit integer and reject stale tokens.

Do not hold a lock while waiting on a long-lived approval hook, human response, or unbounded sleep. Do not treat a lock as payment idempotency: payment and email side effects still require provider-level idempotency keys and durable domain-level uniqueness constraints.

This integration uses Vercel's managed Workflow World. The PostgreSQL Workflow World's `0037_add_locks` bootstrap migration is not applicable unless Corleon explicitly adopts the PostgreSQL World backend. No Prisma schema migration is required for Vercel-managed locks.


## Supply-chain policy

The Workflow 5.11.0 dependency graph was published less than the repository's default 24-hour package-age window. To install this specifically requested official release without disabling the guard, `pnpm-workspace.yaml` contains exact-version `minimumReleaseAgeExclude` entries for the 17 Workflow packages resolved by the lockfile. This does not exempt future versions or the broader `@workflow/*` namespace; subsequent upgrades remain subject to the normal release-age check.
