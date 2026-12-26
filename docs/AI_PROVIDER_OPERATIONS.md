# Corleon AI provider operations

This document describes the current server-side provider adapter used by the Corleon AI workspace.

## Supported providers

| Provider | Default API model | API surface |
| --- | --- | --- |
| OpenAI | `gpt-6.3-astra` | Responses API |
| Anthropic | `claude-sonnet-5` | Messages API |
| Google | `gemini-3.8-flash` | Gemini generateContent API |

Model availability depends on the provider account, region, quota, and API access. Set the matching model override in the server environment when a model is unavailable. Do not place API keys in browser variables or commit real secrets.

## Required configuration

- `CORLEON_AI_ACCESS_TOKEN`: required shared-token gate for the current single-workspace deployment.
- At least one of `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GOOGLE_GENERATIVE_AI_API_KEY`.
- Optional model overrides: `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `GOOGLE_MODEL`.

Copy the variable names from the repository root `.env.example`. Configure values in the hosting provider's secret manager and redeploy.

## Request controls currently implemented

- Timing-safe comparison for the configured shared token.
- Up to 20 messages per request; each message is limited to 8,000 characters.
- 200 KB hard request-body limit enforced while reading the request stream.
- 25-second upstream request timeout.
- Normalized provider errors; upstream error bodies and credentials are not returned to the browser.
- No-store responses.
- Bounded per-process rate buckets and a retry-after response for throttled requests.
- OpenAI Responses API requests set `store: false`.

## Operational limitations and required production gates

The shared token is not a user identity. It does not provide per-user sessions, organization membership checks, role-based access, tenant isolation, or a secure account recovery lifecycle. It is suitable only as a temporary private single-workspace gate, not as the authentication layer for a public multi-user service.

The rate limiter is process-local. It does not coordinate limits across serverless instances, cold starts, or regions. Use a shared rate-limit store and enforce per-user/workspace quotas before expanding access.

Conversation history remains in browser memory. There is no durable transcript, retention policy, user export/deletion workflow, or token-usage ledger yet. Responses are returned as completed JSON; streaming and cancellation are not implemented.

The specialist Agents, Knowledge Hub, Tasks, and Activity areas remain setup states. Do not advertise autonomous execution, retrieval-augmented answers, file ingestion, or durable workflows until their implementations and authorization boundaries are in place.

## Provider references

- OpenAI Responses API: https://platform.openai.com/docs/api-reference/responses
- OpenAI models and pricing: https://platform.openai.com/pricing
- Anthropic Messages API: https://docs.anthropic.com/en/api/messages
- Anthropic model lifecycle: https://docs.anthropic.com/en/docs/about-claude/model-deprecations
- Google Gemini API models: https://ai.google.dev/gemini-api/docs/models

## Release checklist

1. Configure a high-entropy `CORLEON_AI_ACCESS_TOKEN` and at least one provider key in a non-production preview environment.
2. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
3. Verify each configured provider with a controlled smoke test and a strict spend cap.
4. Implement real authentication and tenant membership before enabling multiple users.
5. Replace process-local rate limiting with shared enforcement.
6. Add durable, tenant-scoped persistence and data lifecycle controls.
7. Add streaming/cancellation and end-to-end tests.
8. Obtain explicit approval before production environment changes, database migration execution, merge, or deployment.
