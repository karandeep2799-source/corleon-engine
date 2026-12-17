import { NextRequest, NextResponse } from "next/server";
import { ZaiProvider } from "../../../../src/ai/zai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODELS = new Set([
  "glm-5.3-flash",
  "glm-5.3-flashx",
  "glm-5.3-flashx-legal",
]);

export async function POST(request: NextRequest) {
  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Z.ai provider is not configured" }, { status: 503 });
  }

  const expectedToken = process.env.CORLEON_AI_API_TOKEN;
  if (!expectedToken && process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Provider route authentication is not configured" }, { status: 503 });
  }
  if (expectedToken && request.headers.get("authorization") !== `Bearer ${expectedToken}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!Array.isArray(payload.messages) || payload.messages.length === 0) {
    return NextResponse.json({ error: "messages must be a non-empty array" }, { status: 400 });
  }
  if (payload.model && !MODELS.has(String(payload.model))) {
    return NextResponse.json({ error: "Unsupported model" }, { status: 400 });
  }

  try {
    const provider = new ZaiProvider({
      apiKey,
      baseURL: process.env.ZAI_BASE_URL,
      model: (process.env.ZAI_MODEL as "glm-5.3-flash" | undefined) ?? "glm-5.3-flash",
    });
    const response = await provider.chat(payload as never, request.signal);
    const headers = new Headers();
    for (const key of ["content-type", "cache-control", "x-request-id"]) {
      const value = response.headers.get(key);
      if (value) headers.set(key, value);
    }
    headers.set("Cache-Control", "no-store");
    return new Response(response.body, { status: response.status, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Provider request failed";
    return NextResponse.json(
      { error: "Z.ai request failed", detail: message.slice(0, 500) },
      { status: 502 },
    );
  }
}
