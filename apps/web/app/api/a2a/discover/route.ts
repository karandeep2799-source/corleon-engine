import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { discoverA2AAgentCard } from "../../../../lib/a2a/discovery";
import { A2ADiscoveryError } from "../../../../lib/a2a/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  const supplied = request.headers.get("x-corleon-ai-token");
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  }

  const rawUrl = request.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ error: "Provide an Agent Card URL." }, { status: 400 });
  }

  const allowedHosts = (process.env.CORLEON_A2A_ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

  if (allowedHosts.length === 0) {
    return NextResponse.json(
      { error: "A2A discovery is disabled until CORLEON_A2A_ALLOWED_HOSTS is configured." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const agentCard = await discoverA2AAgentCard(rawUrl, allowedHosts);
    return NextResponse.json({ agentCard }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const status = error instanceof A2ADiscoveryError ? error.status : 500;
    const message = error instanceof Error ? error.message : "Agent discovery failed.";
    return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "private, no-store" } });
  }
}
