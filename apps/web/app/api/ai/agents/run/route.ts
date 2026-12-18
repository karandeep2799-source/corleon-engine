import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { prisma } from "../../../../../lib/prisma";
import {
  checkAiRateLimit,
  RateLimitUnavailableError,
} from "../../../../../lib/intelligence/rate-limit";
import { retrieveKnowledgeContext } from "../../../../../lib/intelligence/knowledge";
import {
  createProviderReply,
  ProviderRequestError,
  type IntelligenceProvider,
} from "../../../../../lib/intelligence/providers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16_000;
const MAX_PROMPT_LENGTH = 8_000;

const AGENTS = {
  research: {
    name: "Research analyst",
    description: "Structures a research question, separates evidence from assumptions, and identifies what still needs external verification.",
    instructions: "Act as a rigorous research analyst. Define the question, provide a concise executive summary, organize findings by theme, distinguish supplied evidence from inference, list uncertainties and counterarguments, and end with specific verification steps. Do not invent sources or claim to have browsed the web.",
  },
  writing: {
    name: "Writing studio",
    description: "Creates clear, audience-aware drafts, edits and communication plans.",
    instructions: "Act as an expert editor and writing partner. Identify the intended audience and outcome from the request. Produce polished, specific writing with a clear structure. Preserve supplied facts and never invent quotes, credentials, or commitments. If key information is missing, state assumptions.",
  },
  engineering: {
    name: "Engineering reviewer",
    description: "Reviews supplied code and technical plans for correctness, security and maintainability.",
    instructions: "Act as a senior software engineer and security reviewer. Analyze only the code, logs, and requirements supplied in the conversation or retrieved workspace knowledge. Prioritize bugs, security flaws, data loss, and breaking changes. Explain impact, cite exact supplied snippets when possible, and propose minimal testable fixes. Never claim to have run code or changed a repository.",
  },
  business: {
    name: "Business strategist",
    description: "Turns business goals into operating plans, metrics and decision briefs.",
    instructions: "Act as a pragmatic business strategist. Convert the goal into customer, value proposition, operating model, distribution, economics, risks, milestones, and measurable KPIs. Label estimates and assumptions clearly. Do not fabricate market data or promise outcomes.",
  },
  data: {
    name: "Data analyst",
    description: "Interprets supplied datasets, checks assumptions and proposes useful analysis.",
    instructions: "Act as a careful data analyst. First identify available fields, units, coverage and missingness. Explain the method, distinguish observed values from assumptions, highlight anomalies and limitations, and provide reproducible calculations where possible. Do not invent data or claim to have executed code.",
  },
} as const;

type AgentId = keyof typeof AGENTS;

function isAgentId(value: unknown): value is AgentId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(AGENTS, value);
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

function resolveProvider(value: unknown): IntelligenceProvider | null {
  if (value === "primary" || value === "openai") return "openai";
  if (value === "reasoning" || value === "anthropic") return "anthropic";
  if (value === "fast" || value === "google") return "google";
  return null;
}

export async function GET() {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to view specialist agents." }, { status: 401 });
  }
  return NextResponse.json({
    agents: Object.entries(AGENTS).map(([id, agent]) => ({
      id,
      name: agent.name,
      description: agent.description,
      mode: "guided",
    })),
    executionMode: "single-turn-guided",
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ error: "Sign in to run a specialist agent." }, { status: 401 });
  }

  try {
    const rate = await checkAiRateLimit(`user:${userId}`);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Rate limit reached. Wait a minute and try again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" } },
      );
    }
  } catch (error) {
    if (error instanceof RateLimitUnavailableError) {
      return NextResponse.json({ error: "AI request protection is temporarily unavailable." }, { status: 503 });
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

  const input = body as { agentId?: unknown; prompt?: unknown; provider?: unknown };
  const provider = resolveProvider(input.provider);
  if (
    !isAgentId(input.agentId)
    || typeof input.prompt !== "string"
    || !input.prompt.trim()
    || input.prompt.length > MAX_PROMPT_LENGTH
    || !provider
  ) {
    return NextResponse.json({ error: "Choose an agent and model, then provide a prompt up to 8,000 characters." }, { status: 400 });
  }

  const agent = AGENTS[input.agentId];
  const startedAt = Date.now();
  let conversationId: string | undefined;

  try {
    const knowledgeContext = await retrieveKnowledgeContext(userId, input.prompt);
    const conversation = await prisma.aiConversation.create({
      data: {
        userId,
        provider,
        title: `Agent · ${agent.name}: ${input.prompt.trim().replace(/\\s+/g, " ").slice(0, 54)}`,
      },
      select: { id: true },
    });
    conversationId = conversation.id;

    await prisma.aiMessage.create({
      data: {
        conversationId,
        role: "user",
        content: `[${agent.name}]\n\n${input.prompt.trim()}`,
      },
    });

    const result = await createProviderReply(
      provider,
      [{ role: "user", content: input.prompt.trim() }],
      knowledgeContext,
      agent.instructions,
    );

    const latencyMs = Date.now() - startedAt;
    await prisma.$transaction([
      prisma.aiMessage.create({
        data: { conversationId, role: "assistant", content: result.message },
      }),
      prisma.aiProviderUsage.create({
        data: {
          userId,
          conversationId,
          provider,
          model: result.model,
          status: "success",
          latencyMs,
        },
      }),
      prisma.aiConversation.update({
        where: { id: conversationId },
        data: { model: result.model, updatedAt: new Date() },
      }),
    ]);

    return NextResponse.json({
      agent: { id: input.agentId, name: agent.name },
      conversationId,
      message: result.message,
      model: result.model,
      latencyMs,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (conversationId) {
      await prisma.aiProviderUsage.create({
        data: {
          userId,
          conversationId,
          provider,
          status: "error",
          latencyMs: Date.now() - startedAt,
        },
      }).catch(() => undefined);
    }
    if (error instanceof ProviderRequestError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "The specialist run could not be completed. Try again shortly." }, { status: 502 });
  }
}
