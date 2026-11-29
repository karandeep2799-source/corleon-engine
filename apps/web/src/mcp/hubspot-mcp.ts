const HUBSPOT_MCP_URL = "https://mcp.hubspot.com/";
const PROTOCOL_VERSION = "2025-03-26";
const REQUEST_TIMEOUT_MS = 20_000;

type JsonRpcEnvelope = {
  jsonrpc?: string;
  id?: string | number;
  result?: unknown;
  error?: { code?: number; message?: string; data?: unknown };
};

export type HubSpotTool = {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
};

export class HubSpotMcpError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
    this.name = "HubSpotMcpError";
  }
}

function readAccessToken(): string {
  const token = process.env.HUBSPOT_MCP_ACCESS_TOKEN?.trim();
  if (!token) {
    throw new HubSpotMcpError("HubSpot MCP is not configured. Set HUBSPOT_MCP_ACCESS_TOKEN in the server environment.", 503);
  }
  return token;
}

async function readRpcResponse(response: Response): Promise<JsonRpcEnvelope> {
  const body = await response.text();
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new HubSpotMcpError("HubSpot authorization failed. Re-authorize the MCP connector and update its server-side access token.", 401);
    }
    throw new HubSpotMcpError(`HubSpot MCP returned HTTP ${response.status}.`, response.status >= 500 ? 502 : response.status);
  }
  if (!body.trim() || response.status === 202) return {};

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    const data = body.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).filter(Boolean);
    for (const item of data.reverse()) {
      try {
        const parsed = JSON.parse(item) as JsonRpcEnvelope;
        if (parsed.result !== undefined || parsed.error !== undefined) return parsed;
      } catch {
        // Ignore non-JSON SSE events such as keep-alives.
      }
    }
    throw new HubSpotMcpError("HubSpot MCP returned an event stream without a JSON-RPC result.");
  }
  try {
    return JSON.parse(body) as JsonRpcEnvelope;
  } catch {
    throw new HubSpotMcpError("HubSpot MCP returned an invalid JSON response.");
  }
}

async function rpc(
  method: string,
  params?: Record<string, unknown>,
  sessionId?: string,
  notification = false,
): Promise<{ envelope: JsonRpcEnvelope; sessionId?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(HUBSPOT_MCP_URL, {
      method: "POST",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${readAccessToken()}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "MCP-Protocol-Version": PROTOCOL_VERSION,
        ...(sessionId ? { "MCP-Session-Id": sessionId } : {}),
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        ...(notification ? {} : { id: crypto.randomUUID() }),
        method,
        ...(params ? { params } : {}),
      }),
    });
    const envelope = await readRpcResponse(response);
    if (envelope.error) throw new HubSpotMcpError(envelope.error.message ?? "HubSpot MCP request failed.");
    return { envelope, sessionId: response.headers.get("mcp-session-id") ?? sessionId };
  } catch (error) {
    if (error instanceof HubSpotMcpError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new HubSpotMcpError("HubSpot MCP request timed out.", 504);
    }
    throw new HubSpotMcpError("Unable to reach the HubSpot MCP server.");
  } finally {
    clearTimeout(timeout);
  }
}

async function withInitializedSession<T>(operation: (sessionId?: string) => Promise<T>): Promise<T> {
  const initialized = await rpc("initialize", {
    protocolVersion: PROTOCOL_VERSION,
    capabilities: {},
    clientInfo: { name: "corleon-engine", version: "1.0.0" },
  });
  const sessionId = initialized.sessionId;
  await rpc("notifications/initialized", undefined, sessionId, true);
  return operation(sessionId);
}

export async function listHubSpotTools(): Promise<HubSpotTool[]> {
  return withInitializedSession(async (sessionId) => {
    const { envelope } = await rpc("tools/list", undefined, sessionId);
    const result = envelope.result as { tools?: HubSpotTool[] } | undefined;
    return Array.isArray(result?.tools) ? result.tools : [];
  });
}

export function isHubSpotWriteTool(name: string): boolean {
  const readOnlyVerb = /(^|[._-])(get|list|search|find|fetch|read|query|count|describe|inspect|check|whoami)([._-]|$)/i;
  const mutationVerb = /(create|update|delete|remove|archive|publish|schedule|send|activate|deactivate|manage|associate|disassociate|upsert|write|add|assign|set|submit|close|merge|move|restore)/i;
  return mutationVerb.test(name) || !readOnlyVerb.test(name);
}

export async function callHubSpotTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  if (!name || name.length > 160) throw new HubSpotMcpError("Invalid HubSpot tool name.", 400);
  return withInitializedSession(async (sessionId) => {
    const { envelope } = await rpc("tools/call", { name, arguments: args }, sessionId);
    return envelope.result ?? null;
  });
}

export function isHubSpotConfigured(): boolean {
  return Boolean(process.env.HUBSPOT_MCP_ACCESS_TOKEN && process.env.CORLEON_INTEGRATION_API_TOKEN);
}
