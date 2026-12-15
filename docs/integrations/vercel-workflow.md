# Vercel Workflow SDK integration

## Status

The official Vercel `workflow` agent skill is vendored under `.agents/skills/workflow/` so repository-aware coding agents can use the current SDK guidance. Its source is [vercel/workflow](https://github.com/vercel/workflow/tree/main/skills/workflow).

This change installs agent guidance only. It does **not** add the runtime SDK, change Next.js configuration, create production workflow endpoints, or alter Vercel project settings. Runtime adoption must be a separate reviewed change with a regenerated `pnpm-lock.yaml`.

## Corleon adoption boundaries

Candidate workflows, introduced incrementally after dependency and deployment validation:

- **TaskOS:** long-running task orchestration, retries, resumable execution, and progress streams.
- **Knowledge pipelines:** source ingestion, extraction, verification, and publication stages.
- **AI Command Center:** approval gates using durable hooks and externally resumed events.
- **Billing and payments:** only after a dedicated idempotency and reconciliation design is reviewed. Use stable step-scoped idempotency keys for provider operations; never assume retries are exactly-once.
- **Notifications and integrations:** webhook-driven completion instead of unbounded polling where the provider supports callbacks.

## Mandatory engineering rules

1. Keep external I/O, database writes, model calls, and side effects inside `"use step"` functions.
2. Treat workflow functions as deterministic replayable code. Do not perform direct network, filesystem, timer, or other non-deterministic operations in the workflow body.
3. Make every side effect idempotent. Use `getStepMetadata().stepId` plus an operation suffix for provider idempotency keys; use domain-level deduplication where providers lack idempotency support.
4. Do not enable speculative decisions for payment, refund, or other irreversible financial workflows until a specific failure-mode review proves the design safe. Prefer opt-in per run for non-financial workloads.
5. Use hooks or webhooks for external events. Poll only when callbacks are unavailable, with bounded attempts and a deadline.
6. Pass identifiers and compact serializable payloads between steps. Chunk large fan-outs and split large runs into child workflows.
7. Keep secrets in environment variables and never place credentials or sensitive customer data in workflow arguments, logs, or streams.
8. Add workflow-specific tests, including retry, duplicate-request, resume, failure, and authorization cases.

## Runtime adoption checklist

Before adding `workflow` to a workspace:

- Confirm the exact installed SDK version and read its bundled `node_modules/workflow/docs/` documentation.
- Add the dependency to the correct pnpm workspace package and regenerate `pnpm-lock.yaml` using the repository's pinned pnpm version.
- Apply the official Next.js integration to the existing Next config without discarding current settings.
- Add a minimal non-financial proof-of-concept workflow and a protected API route that starts it.
- Configure the required Workflow deployment/runtime settings for preview first.
- Add integration tests using a compatible `@workflow/vitest` major version.
- Verify lint, typecheck, tests, and production build in CI.
- Validate preview execution, retries, resume, observability, and deployment behavior before requesting production approval.

## Install or refresh the skill locally

```bash
npx skills add vercel/workflow --skill workflow
```

The skill source and bundled reference files should be kept together. When refreshing it, review upstream changes before replacing the vendored copy.
