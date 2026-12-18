import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  createProviderReply,
  ProviderRequestError,
  type IntelligenceMessage,
  type IntelligenceProvider,
} from "../../../../lib/intelligence/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const buckets = new Map<string, { count: number; resetAt: number }>();
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 8_000;
const MAX_BODY_BYTES = 200_000;

function authorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  const provided = request.headers.get("x-corleon-access-token");
  if (!expected || !provided) return false;

  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  return expectedBytes.length === providedBytes.length && timingSafeEqual(expectedBytes, providedBytes);
}

function rateAllowed(request: NextRequest): boolean {
  const key = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || entry.resetAt <= now) {
    if (buckets.size >= 10_000) {
      for (const [candidate, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(candidate);
      }
      if (buckets.size >= 10_000) return false;
    }
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }

  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

function validMessages(value: unknown): value is IntelligenceMessage[] {
  return Array.isArray(value)
    && value.length > 0
    && value.length <= MAX_MESSAGES
    && value.every((message) =>
      message !== null
      && typeof message === "object"
      && ((message as IntelligenceMessage).role === "user" || (message as IntelligenceMessage).role === "assistant")
      && typeof (message as IntelligenceMessage).content === "string"
      && (message as IntelligenceMessage).content.trim().length > 0
      && (message as IntelligenceMessage).content.length <= MAX_MESSAGE_LENGTH,
    );
}

export async function POST(request: NextRequest) {
  if (!process.env.CORLEON_AI_ACCESS_TOKEN) {
    return NextResponse.json({ error: "AI access is not configured." }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (!rateAllowed(request)) {
    return NextResponse.json(
      { error: "Rate limit reached. Wait a minute and try again." },
      { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } },
    );
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  }

  let body: unknown;
  const reader = request.body?.getReader();
  if (!reader) {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  try {
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { provider, messages } = body as { provider?: unknown; messages?: unknown };
  if (
    (provider !== "openai" && provider !== "anthropic" && provider !== "google")
    || !validMessages(messages)
  ) {
    return NextResponse.json(
      { error: "Choose a supported provider and provide up to 20 valid messages." },
      { status: 400 },
    );
  }

  try {
    const result = await createProviderReply(provider as IntelligenceProvider, messages);
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ProviderRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "The AI request could not be completed. Try again shortly." },
      { status: 502 },
    );
  }
}
