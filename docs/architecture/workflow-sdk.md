# Corleon Engine Workflow SDK

Corleon uses Vercel Workflow SDK 5 for durable, resumable execution inside the existing Next.js application.

## Runtime

- Next.js integration is enabled through `withWorkflow` in `apps/web/next.config.ts`.
- Workflow definitions live in `apps/web/workflows`.
- API entry points live under `apps/web/app/api/workflows`.
- Vercel manages workflow persistence, queueing, scaling, and observability for production deployments.

## Protected runtime probe

`POST /api/workflows` starts a small durable probe and returns a `runId`.
`GET /api/workflows?runId=<id>` returns the current run status.

Both endpoints require:

```http
Authorization: Bearer <CORLEON_WORKFLOW_API_KEY>
```

Configure `CORLEON_WORKFLOW_API_KEY` as an encrypted Vercel environment variable for Production, Preview, and Development as appropriate. The API fails closed with HTTP 503 until configured and returns HTTP 401 for missing or invalid credentials. Generate a unique high-entropy value; never commit it or expose it in client-side code.

## Local verification

```bash
pnpm install
pnpm --filter @corleon/web build
pnpm --filter @corleon/web test
```

For local run inspection, use `pnpm --filter @corleon/web exec workflow web` while the app is running.

## Production verification

1. Confirm CI and the Vercel build are green.
2. Configure the encrypted API key in Vercel.
3. Call the protected POST endpoint and capture its `runId`.
4. Poll the protected GET endpoint until it reports `completed`.
5. Inspect the run in the Vercel project's Workflows observability view.

The probe validates the durable runtime only. It does not enable payment processing, trading, migrations, or other external side effects.
