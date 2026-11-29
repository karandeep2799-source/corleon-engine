import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  callHubSpotTool,
  HubSpotMcpError,
  isHubSpotConfigured,
  isHubSpotWriteTool,
  listHubSpotTools,
} from "../../../../../src/mcp/hubspot-mcp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function authorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_INTEGRATION_API_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\\s+/i, "") ?? "";
  return Boolean(expected && supplied && safeEqual(supplied, expected));
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ ok: false, error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) return jsonError("Unauthorized", 401);
  if (!isHubSpotConfigured()) return jsonError("HubSpot MCP is not configured.", 503);

  try {
    const tools = await listHubSpotTools();
    return NextResponse.json({
      ok: true,
      provider: "hubspot",
      endpoint: "https://mcp.hubspot.com/",
      toolCount: tools.length,
      tools: tools.map(({ name, description, inputSchema }) => ({
        name,
        description,
        inputSchema,
        write: isHubSpotWriteTool(name),
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof HubSpotMcpError ? error.status : 502;
    return jsonError(error instanceof Error ? error.message : "HubSpot MCP request failed.", status);
  }
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return jsonError("Unauthorized", 401);
  if (!isHubSpotConfigured()) return jsonError("HubSpot MCP is not configured.", 503);

  let body: { action?: string; name?: string; arguments?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }

  if (body.action !== "call_tool" || typeof body.name !== "string") {
    return jsonError("Use action=call_tool and provide a tool name.", 400);
  }

  if (!body.arguments || typeof body.arguments !== "object" || Array.isArray(body.arguments)) {
    return jsonError("Tool arguments must be a JSON object.", 400);
  }

  try {
    const availableTools = await listHubSpotTools();
    if (!availableTools.some((tool) => tool.name === body.name)) {
      return jsonError("The requested tool is not available to the authorized HubSpot account.", 404);
    }
  } catch (error) {
    const status = error instanceof HubSpotMcpError ? error.status : 502;
    return jsonError(error instanceof Error ? error.message : "Unable to verify HubSpot tool permissions.", status);
  }

  if (isHubSpotWriteTool(body.name)) {
    const approval = request.headers.get("x-corleon-write-approval") ?? "";
    const expected = process.env.HUBSPOT_MCP_WRITE_APPROVAL_TOKEN ?? "";
    if (process.env.HUBSPOT_MCP_ALLOW_WRITES !== "true" || !expected || !safeEqual(approval, expected)) {
      return jsonError("This HubSpot tool may modify CRM data. Explicit write approval is required and writes are disabled by default.", 403);
    }
  }

  try {
    const result = await callHubSpotTool(body.name, body.arguments ?? {});
    return NextResponse.json({ ok: true, result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const status = error instanceof HubSpotMcpError ? error.status : 502;
    return jsonError(error instanceof Error ? error.message : "HubSpot MCP tool call failed.", status);
  }
}
