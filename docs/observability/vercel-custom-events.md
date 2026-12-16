# Vercel Web Analytics custom events

Corleon uses Vercel Web Analytics for privacy-filtered product interaction metrics. The application keeps operational records and audit history in its own backend; Vercel Analytics is not a business ledger or source of truth.

## Setup

1. Enable **Web Analytics** for the Corleon Engine project in the Vercel dashboard.
2. Confirm the project is on a plan that includes Custom Events (Vercel Pro or Enterprise).
3. Deploy the application with `@vercel/analytics` installed. The root layout mounts the official Next.js `<Analytics />` component.
4. Open **Analytics → Events** in the Vercel project dashboard to inspect event counts and approved properties.

No API key or additional environment variable is required for the standard SDK integration. Do not add a Vercel token or analytics secret to client-side code.

## Event catalogue

| Event | Source | Properties |
| --- | --- | --- |
| `workspace_viewed` | Browser navigation | `view` |
| `ai_chat_submitted` | Browser, after local validation | `provider`, `message_length_bucket` |
| `ai_chat_completed` | Server, after a successful provider response | `provider`, `duration_bucket` |
| `ai_chat_failed` | Server, after a provider failure | `provider`, `duration_bucket`, `failure_kind` |

The event registry and property allowlist live in `apps/web/src/analytics/events.ts`. Client and server helpers use the official SDK and intentionally swallow analytics failures so telemetry cannot break user-facing work.

## Privacy and security

- Never send prompts, AI responses, email addresses, names, customer records, invoice details, payment amounts, access tokens, API keys, or raw error messages as event properties.
- Event properties are allowlisted per event; enum values are validated and strings are capped at 255 characters.
- Message content is never retained by the analytics event helpers. Only a coarse message-length bucket is sent.
- Provider failures are classified as `provider` or `timeout`; raw upstream error text is not sent.
- Use Corleon's application database and audit controls for durable business events, financial records, and compliance evidence.

## Deployment protection

Vercel documents that server-side event tracking can return 401 on deployments protected by Vercel Authentication or Password Protection. If this occurs on a protected preview, configure a **Protection Bypass for Automation** secret in the Vercel project settings; the SDK reads `VERCEL_AUTOMATION_BYPASS_SECRET` automatically. Do not create or change this secret as part of this code change.

## Verification

Run from the repository root:

```bash
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web test
pnpm --filter @corleon/web lint
pnpm --filter @corleon/web build
```

Custom Events are not guaranteed to appear in the dashboard until Web Analytics is enabled and the deployment is running on an eligible plan. The SDK intentionally does not emit analytics events in local development mode, so verify event delivery in an eligible Vercel deployment.
