# Corleon Agent Network — A2A discovery foundation

This change introduces the first A2A Protocol v1.0 integration slice inside the existing Corleon Engine application. It is deliberately limited to secure remote Agent Card discovery; it does not claim that Corleon is yet a complete A2A task server or that discovered agents are trusted.

## Included

- A2A v1.0 Agent Card TypeScript types using `supportedInterfaces` and per-interface `protocolVersion`.
- Structural validation for the required Agent Card fields and skill descriptors.
- An authenticated discovery endpoint: `GET /api/a2a/discover?url=https%3A%2F%2Fagent.example.com%2F.well-known%2Fagent-card.json`.
- HTTPS-only discovery, exact hostname allowlisting, default-port-only policy, no URL credentials, private/local/IP host rejection, redirects disabled, a five-second timeout, JSON content-type enforcement, and a 256 KiB response limit.
- Unit tests for schema validation and destination policy.

## Configuration

Keep using the existing server-side `CORLEON_AI_ACCESS_TOKEN` for endpoint authorization. Add a comma-separated exact hostname allowlist to the server environment:

```dotenv
CORLEON_A2A_ALLOWED_HOSTS="agents.example.com,partner-agent.example.org"
```

Do not use wildcards. Do not add arbitrary user-supplied domains. Do not expose this variable with a `NEXT_PUBLIC_` prefix.

## Request

```http
GET /api/a2a/discover?url=https%3A%2F%2Fagents.example.com%2F.well-known%2Fagent-card.json
x-corleon-ai-token: <CORLEON_AI_ACCESS_TOKEN>
```

The response contains the validated public Agent Card. Agent Card metadata is untrusted input. In particular, discovering a card does not authorize calls to its advertised interface. A later A2A client must independently validate the interface URL against the same or a stricter egress policy, establish agent identity, authenticate, apply tenant scopes, and enforce budgets.

## Not enabled in this slice

- Corleon-hosted Agent Card at `/.well-known/agent-card.json`.
- A2A JSON-RPC task/message transport, streaming, push notifications, or task persistence.
- Public or tenant-wide agent registry.
- Agent-to-agent delegation or autonomous tool execution.
- JWS Agent Card signature verification.
- Any payment, trading, deployment, or other consequential execution.

These features must be implemented against the pinned upstream A2A specification and tested as separate capabilities. Until the transport exists, Corleon must not advertise a server Agent Card that points to a non-functional endpoint.

## Verification

Run from the repository root:

```bash
pnpm --filter @corleon/web test -- apps/web/lib/a2a/discovery.test.ts
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web lint
```

The endpoint is disabled by default until the host allowlist is configured. No database migration, production environment change, deployment, or external agent execution is part of this change.
