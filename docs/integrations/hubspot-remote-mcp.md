# HubSpot Remote MCP integration

Corleon connects to HubSpot's hosted remote MCP server at `https://mcp.hubspot.com/`. This is the CRM-context server, not HubSpot's local Developer MCP server.

## Current implementation

- Server-side Streamable HTTP / JSON-RPC client; no browser-side HubSpot token exposure.
- Server-to-server API routes protected by `CORLEON_INTEGRATION_API_TOKEN`.
- Tool discovery through MCP `initialize` and `tools/list`.
- Tool invocation through MCP `tools/call`.
- Mutating tools are denied by default. They require both `HUBSPOT_MCP_ALLOW_WRITES=true` and a matching `x-corleon-write-approval` header.
- No credentials are committed to Git; all credentials are environment variables.
- This first deployment adapter expects an access token to be provisioned out-of-band. It does not yet implement HubSpot's interactive OAuth authorization-code/PKCE callback or durable refresh-token rotation. Do not treat an access token as a permanent credential.

## HubSpot setup

1. In HubSpot, open **Development → MCP Auth Apps** and create an MCP auth app.
2. Use the official HubSpot documentation to connect an OAuth/PKCE-capable MCP client to `https://mcp.hubspot.com/`.
3. Start with read-only permissions. Grant write permissions only after reviewing the tools available to the account.
4. Provision the resulting access token directly into the deployment's encrypted environment-variable store. Never paste it into chat, a ticket, a commit, or a client-side variable.
5. Set `CORLEON_INTEGRATION_API_TOKEN` to a long random secret used by trusted server-to-server callers.
6. Keep writes disabled until an operator explicitly configures the separate write-approval secret.

Official setup guide: https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server

## Environment

- `HUBSPOT_MCP_ACCESS_TOKEN`: short-lived HubSpot MCP OAuth access token.
- `CORLEON_INTEGRATION_API_TOKEN`: required caller authentication secret.
- `HUBSPOT_MCP_ALLOW_WRITES`: optional; must be exactly `true` to permit approved writes.
- `HUBSPOT_MCP_WRITE_APPROVAL_TOKEN`: separate secret required for every mutating tool call.

## API

Both routes require `Authorization: Bearer <CORLEON_INTEGRATION_API_TOKEN>`.

- `GET /api/integrations/hubspot/mcp`: initialize the MCP connection and return the account-authorized tool catalog.
- `POST /api/integrations/hubspot/mcp`: invoke a tool with JSON body `{"action":"call_tool","name":"<tool>","arguments":{}}`.

For a mutating tool, also send `x-corleon-write-approval: <HUBSPOT_MCP_WRITE_APPROVAL_TOKEN>`. Tool classification is a conservative name heuristic, not a substitute for reviewing HubSpot's permission grants. Keep the HubSpot app itself read-only until the full write workflow and audit trail are enabled.

## Operational limitations and next phase

HubSpot's available tools vary by account, subscription, and granted permissions. Sensitive-data settings can restrict activity/conversation access. Access tokens expire and must be refreshed by the OAuth-capable provisioning client; this adapter intentionally does not persist or refresh tokens. The current client rejects stateful MCP sessions rather than silently dropping session IDs. Before enabling unattended multi-tenant operation, add per-organization OAuth state, encrypted rotating refresh-token storage, revocation, and immutable audit events, integrated with Corleon's authenticated organization membership model.

See HubSpot's documentation for current object and permission availability.
