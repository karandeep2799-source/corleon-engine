# OmniRoute development routing for Corleon Engine

This is an opt-in local development integration. It does not change deployed Corleon Engine runtime, Vercel environment, production secrets, or payment flows.

## Topology

Claude Code -> Anthropic Messages API -> OmniRoute (local/private gateway)
Gemini/OpenAI-compatible client -> /v1 -> OmniRoute -> configured Gemini/other provider

OmniRoute is a gateway, not a model provider or source of free credentials. Connect only provider accounts you are authorized to use. Provider quotas, costs, data handling and terms remain provider-specific.

## 1. Start OmniRoute separately

Follow the upstream self-host guide: https://github.com/cheaper-inference/OmniRoute

For a single-developer setup, bind the service to loopback (127.0.0.1). Do not expose the dashboard or proxy to a LAN/WAN without authentication and a correctly configured reverse proxy. The upstream self-host example documents dashboard/API port 20128, loopback binding, API-key protection and 2048 MB memory for coding-agent workloads. Confirm defaults against the exact release deployed.

Do not commit the OmniRoute checkout, its .env, provider credentials, access tokens or dashboard password into this repository.

## 2. Claude Code (Anthropic Messages API)

The upstream Claude Code integration specifies that ANTHROPIC_BASE_URL is the gateway root URL, without a trailing /v1; ANTHROPIC_AUTH_TOKEN carries the OmniRoute access token as a Bearer credential; and ANTHROPIC_MODEL can select an enabled model. Claude Code reads these values at process startup.

Use the helper from this repository:

```bash
export OMNIROUTE_BASE_URL=http://127.0.0.1:20128
export OMNIROUTE_API_KEY='your-local-omniroute-token'
export OMNIROUTE_MODEL='claude/your-enabled-model'
bash scripts/claude-omniroute-dev.sh
```

The script validates loopback by default, requires a token from the current shell, and starts Claude Code as a child process with gateway environment variables. It does not write Claude settings or persist credentials. For a remote private gateway, explicitly set OMNIROUTE_ALLOW_REMOTE=1 and use HTTPS.

If using a non-Claude model ID, consult the current upstream guide for model discovery/alias behavior and context-window settings.

## 3. Gemini and other OpenAI-compatible clients

OmniRoute exposes an OpenAI-compatible API at /v1. The OpenAI SDK can target it with a base URL and OmniRoute token. This is separate from Claude Code's Anthropic Messages API.

Example for a local test script (not production application configuration):

```ts
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: process.env.OMNIROUTE_OPENAI_BASE_URL ?? 'http://127.0.0.1:20128/v1',
  apiKey: process.env.OMNIROUTE_API_KEY,
});

const result = await client.chat.completions.create({
  model: process.env.OMNIROUTE_GEMINI_MODEL ?? 'gemini/your-enabled-model',
  messages: [{ role: 'user', content: 'Reply with a short health check.' }],
});

console.log(result.choices[0]?.message?.content);
```

Use a model ID present in the running gateway's /v1/models response. The example uses a placeholder and does not assume a particular Gemini alias is configured. If Corleon's existing Gemini integration uses Google's native GenAI SDK, do not change its provider adapter blindly. Use this separate OpenAI-compatible dev test or verify that the deployed gateway version exposes a compatible Gemini-native endpoint.

## 4. Development-only acceptance checks

1. Confirm the gateway is reachable only on loopback or an authenticated private HTTPS endpoint.
2. Check its health endpoint and /v1/models without printing credentials.
3. Send one low-cost synthetic request through the Anthropic path and one through the OpenAI-compatible path.
4. Verify provider/model, streaming, tool calls where relevant, timeout and rate-limit handling.
5. Confirm usage/cost attribution and provider data-retention terms.
6. Keep production model routing unchanged until separately reviewed and explicitly approved.

## 5. Rollback

Stop launching Claude Code through this helper and unset OMNIROUTE_BASE_URL, OMNIROUTE_API_KEY and model variables. Existing Corleon production configuration is unaffected.

## Upstream references

- https://github.com/cheaper-inference/OmniRoute/blob/main/docs/guides/CLAUDE-CODE-CONFIGURATION.md
- https://github.com/cheaper-inference/OmniRoute/blob/main/.env.selfhost.example
- https://github.com/cheaper-inference/OmniRoute/blob/main/docs/DEVELOPER-ENVIRONMENT.md