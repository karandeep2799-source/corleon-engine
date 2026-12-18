import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { prisma } from "../../../../../lib/prisma";
import {
  checkAiRateLimit,
  RateLimitUnavailableError,
} from "../../../../../lib/intelligence/rate-limit";
import {
  ProviderRequestError,
  type IntelligenceMessage,
  type IntelligenceProvider,
} from "../../../../../lib/intelligence/providers";
import { streamProviderReply } from "../../../../../lib/intelligence/stream";
import { retrieveKnowledgeContext } from "../../../../../lib/intelligence/knowledge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 200_000;
const MAX_MESSAGE_LENGTH = 8_000;
const MAX_CONTEXT_MESSAGES = 20;

function isProvider(value: unknown): value is IntelligenceProvider {
  return value === "primary" || value === "reasoning" || value === "fast" || value === "openai" || value === "anthropic" || value === "google";
}

function isSingleUserMessage(value: unknown): value is [IntelligenceMessage] {
  return Array.isArray(value)
    && value.length === 1
    && value[0] !== null
    && typeof value[0] === "object"
    && value[0].role === "user"
    && typeof value[0].content === "string"
    && value[0].content.trim().length > 0
    && value[0].content.length <= MAX_MESSAGE_LENGTH;
}

async function readJsonBody(request: NextRequest): Promise<unknown> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    throw new Error("BODY_TOO_LARGE");
  }

  const reader = request.body?.getReader();
  if (!reader) throw new Error("INVALID_BODY");

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof Error && error.message === "BODY_TOO_LARGE") throw error;
    throw new Error("INVALID_BODY");
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error("INVALID_BODY");
  }
}

function eventFrame(value: Record<string, unknown>): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(value)}\n\n`);
}

export async function POST(request: NextRequest) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Sign in to use streaming AI chat." }, { status: 401 });
  }

  try {
    const rate = await checkAiRateLimit(`user:${userId}`);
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

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "BODY_TOO_LARGE";
    return NextResponse.json(
      { error: tooLarge ? "Request body is too large." : "Invalid JSON request body." },
      { status: tooLarge ? 413 : 400 },
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { provider: requestedProvider, messages, conversationId } = body as {
    provider?: unknown;
    messages?: unknown;
    conversationId?: unknown;
  };
  const provider: IntelligenceProvider = requestedProvider === "primary" ? "openai" : requestedProvider === "reasoning" ? "anthropic" : requestedProvider === "fast" ? "google" : requestedProvider as IntelligenceProvider;
  if (
    !isProvider(provider)
    || !isSingleUserMessage(messages)
    || (conversationId !== undefined && (typeof conversationId !== "string" || conversationId.length > 64))
  ) {
    return NextResponse.json(
      { error: "Choose a supported provider and provide one valid new user message." },
      { status: 400 },
    );
  }

  let conversation;
  let providerMessages: IntelligenceMessage[];
  try {
    conversation = conversationId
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

    const previous = await prisma.aiMessage.findMany({
      where: { conversationId: conversation.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: MAX_CONTEXT_MESSAGES - 1,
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
    ].slice(-MAX_CONTEXT_MESSAGES);
  } catch {
    return NextResponse.json({ error: "Conversation storage is temporarily unavailable." }, { status: 503 });
  }

  let knowledgeContext = "";
  try {
    knowledgeContext = await retrieveKnowledgeContext(userId, messages[0].content);
  } catch {
    return NextResponse.json({ error: "Workspace knowledge is temporarily unavailable." }, { status: 503 });
  }

  const abortController = new AbortController();
  const onRequestAbort = () => abortController.abort();
  if (request.signal.aborted) abortController.abort();
  else request.signal.addEventListener("abort", onRequestAbort, { once: true });

  const startedAt = Date.now();
  const responseStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let assistantText = "";
      try {
        const result = await streamProviderReply(
          provider,
          providerMessages,
          abortController.signal,
          (delta) => {
            assistantText += delta;
            if (!abortController.signal.aborted) {
              controller.enqueue(eventFrame({ type: "delta", text: delta }));
            }
          },
          knowledgeContext,
        );

        await prisma.$transaction([
          prisma.aiMessage.create({
            data: { conversationId: conversation.id, role: "assistant", content: assistantText },
          }),
          prisma.aiProviderUsage.create({
            data: {
              userId,
              conversationId: conversation.id,
              provider,
              model: result.model,
              inputTokens: result.inputTokens,
              outputTokens: result.outputTokens,
              status: "success",
              latencyMs: Date.now() - startedAt,
            },
          }),
          prisma.aiConversation.update({
            where: { id: conversation.id },
            data: { model: result.model, updatedAt: new Date() },
          }),
        ]);

        controller.enqueue(eventFrame({
          type: "done",
          conversationId: conversation.id,
          model: result.model,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
        }));
      } catch (error) {
        const cancelled = abortController.signal.aborted
          || (error instanceof DOMException && error.name === "AbortError");
        await prisma.aiProviderUsage.create({
          data: {
            userId,
            conversationId: conversation.id,
            provider,
            status: cancelled ? "cancelled" : "error",
            latencyMs: Date.now() - startedAt,
          },
        }).catch(() => undefined);

        if (!cancelled && !abortController.signal.aborted) {
          const message = error instanceof ProviderRequestError
            ? error.message
            : "The AI request could not be completed. Try again shortly.";
          controller.enqueue(eventFrame({ type: "error", message }));
        }
      } finally {
        request.signal.removeEventListener("abort", onRequestAbort);
        if (!abortController.signal.aborted) controller.close();
      }
    },
    cancel() {
      abortController.abort();
    },
  });

  return new Response(responseStream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
