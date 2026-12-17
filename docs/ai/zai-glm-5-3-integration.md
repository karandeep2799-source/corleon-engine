# Z.ai GLM-5.3 provider integration

## Included
- Server-side GLM-5.3-Flash, FlashX and FlashX-Legal model selection.
- OpenAI-compatible Chat Completions request transport using native fetch.
- Text and image message types, function tool schemas, JSON response format, thinking controls and streaming passthrough.
- A server-owned tool registry policy with scope checks and approval gates for writes, financial actions and destructive actions.
- A private Next.js route at `POST /api/ai/zai`.
- Unit tests for provider transport and tool authorization.

## Configuration
Set these values in the server environment (never expose them with a NEXT_PUBLIC_ prefix):

```dotenv
ZAI_API_KEY=
ZAI_BASE_URL=https://api.z.ai/api/paas/v4
ZAI_MODEL=glm-5.3-flash
CORLEON_AI_API_TOKEN=
```

The API token is mandatory for production deployments. The route currently permits unauthenticated calls only when that token is not configured, which is intended for isolated local development. Configure the token before enabling the route in any shared environment.

## Tool integration contract
GLM returns function tool calls; it does not receive authority to execute them. Corleon must:
1. Build tool schemas from a server-owned registry.
2. Filter tools using the authenticated user's tenant and scopes.
3. Parse and validate every returned argument against the registered JSON schema.
4. Call `authorizeToolExecution` immediately before dispatch.
5. Require a separate, auditable approval for writes, financial operations and destructive actions.
6. Execute through existing Corleon service/MCP adapters, never directly from model-generated code.
7. Append tool results to the conversation and request the next model turn.

Do not pass arbitrary MCP server URLs, bearer tokens, or tool definitions from the browser. MCP server connections must be configured server-side with explicit per-server and per-tool allowlists. Network egress must be restricted to approved hosts to prevent SSRF.

## Supported model capabilities
The provider accepts text and image content blocks, function tools, JSON response format, thinking settings and streaming responses. Video and file inputs require a separate ingestion/normalization pipeline; do not assume arbitrary file URLs are accepted by the chat endpoint. Use short-lived signed object URLs or server-side extraction, with MIME, size and malware checks.

## Validation
Run:
- `pnpm --filter @corleon/web test`
- `pnpm --filter @corleon/web typecheck`
- `pnpm --filter @corleon/web lint`
- `pnpm build`

Live API validation requires a Z.ai key configured in a non-production test environment.
