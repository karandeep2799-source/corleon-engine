import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { prisma } from "../../../../lib/prisma";
import { checkAiRateLimit, RateLimitUnavailableError } from "../../../../lib/intelligence/rate-limit";
import { retrieveKnowledgeContext } from "../../../../lib/intelligence/knowledge";
import {
  createProviderReply,
  ProviderRequestError,
  type IntelligenceMessage,
} from "../../../../lib/intelligence/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 8_000;
const MAX_BODY_BYTES = 200_000;

function legacyAuthorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  const provided = request.headers.get("x-corleon-access-token");
  if (!expected || !provided) return false;

  const expectedBytes = Buffer.from(expected);
  const providedBytes = Buffer.from(provided);
  return expectedBytes.length === providedBytes.length && timingSafeEqual(expectedBytes, providedBytes);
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
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  const hasLegacyAccess = legacyAuthorized(request);

  if (!userId && !hasLegacyAccess) {
    return NextResponse.json({ error: "Sign in to access Corleon AI." }, { status: 401 });
  }
  const rateIdentity = userId
    ? `user:${userId}`
    : `ip:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown"}`;
  try {
    const rate = await checkAiRateLimit(rateIdentity);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit reached. Wait a minute and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(rate.retryAfterSeconds),
            "Cache-Control": "no-store",
          },
        },
      );
    }
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      return NextResponse.json(
        { error: "AI request protection is temporarily unavailable. Try again shortly." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    throw error;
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

  const { provider: requestedProvider, messages, conversationId } = body as {
    provider?: unknown;
    messages?: unknown;
    conversationId?: unknown;
  };
  const provider = requestedProvider === "primary" ? "openai" : requestedProvider === "reasoning" ? "anthropic" : requestedProvider === "fast" ? "google" : requestedProvider;
  if (
    (provider !== "openai" && provider !== "anthropic" && provider !== "google")
    || !validMessages(messages)
    || (conversationId !== undefined && (typeof conversationId !== "string" || conversationId.length > 64))
  ) {
    return NextResponse.json(
      { error: "Choose a supported provider and provide valid messages." },
      { status: 400 },
    );
  }

  let persistedConversationId: string | undefined;
  let providerMessages = messages;

  if (userId) {
    if (messages.length !== 1 || messages[0].role !== "user") {
      return NextResponse.json(
        { error: "Authenticated conversations accept one new user message per request." },
        { status: 400 },
      );
    }

    try {
      const conversation = conversationId
        ? await prisma.aiConversation.findFirst({ where: { id: conversationId, userId } })
        : await prisma.aiConversation.create({
            data: {
              userId,
              provider,
              title: messages[0].content.trim().replace(/\s+/g, " ").slice(0, 80) || "New conversation",
            },
          });

      if (!conversation) {
        return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
      }

      persistedConversationId = conversation.id;
      const previous = await prisma.aiMessage.findMany({
        where: { conversationId: conversation.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: MAX_MESSAGES - 1,
        select: { role: true, content: true },
      });

      await prisma.$transaction([
        prisma.aiMessage.create({
          data: { conversationId: conversation.id, role: "user", content: messages[0].content },
        }),
        prisma.aiConversation.update({
          where: { id: conversation.id },
          data: { provider, updatedAt: new Date() },
        }),
      ]);

      providerMessages = [
        ...previous.reverse().map((message) => ({
          role: message.role as IntelligenceMessage["role"],
          content: message.content,
        })),
        messages[0],
      ].slice(-MAX_MESSAGES);
    } catch {
      return NextResponse.json({ error: "Conversation storage is temporarily unavailable." }, { status: 503 });
    }
  }

  let knowledgeContext = "";
  if (userId) {
    try {
      knowledgeContext = await retrieveKnowledgeContext(userId, messages[0].content);
    } catch {
      return NextResponse.json({ error: "Workspace knowledge is temporarily unavailable." }, { status: 503 });
    }
  }

  const startedAt = Date.now();
  try {
    const result = await createProviderReply(provider, providerMessages, knowledgeContext);

    if (userId && persistedConversationId) {
      const latencyMs = Date.now() - startedAt;
      await prisma.$transaction([
        prisma.aiMessage.create({
          data: { conversationId: persistedConversationId, role: "assistant", content: result.message },
        }),
        prisma.aiProviderUsage.create({
          data: {
            userId,
            conversationId: persistedConversationId,
            provider,
            model: result.model,
            status: "success",
            latencyMs,
          },
        }),
        prisma.aiConversation.update({
          where: { id: persistedConversationId },
          data: { model: result.model, updatedAt: new Date() },
        }),
      ]);
    }

    return NextResponse.json(
      { message: result.message, model: "Configured model", ...(persistedConversationId ? { conversationId: persistedConversationId } : {}) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (userId) {
      await prisma.aiProviderUsage.create({
        data: {
          userId,
          conversationId: persistedConversationId,
          provider,
          status: "error",
          latencyMs: Date.now() - startedAt,
        },
      }).catch(() => undefined);
    }
    if (error instanceof ProviderRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "The AI request could not be completed. Try again shortly." },
      { status: 502 },
    );
  }
}
