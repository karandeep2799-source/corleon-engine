import { NextResponse } from "next/server";
import { auth } from "../../../../auth";
import { prisma } from "../../../../lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const capabilityLabel = (provider: string) => {
  if (provider === "openai") return "Primary model";
  if (provider === "anthropic") return "Advanced reasoning";
  if (provider === "google") return "Fast model";
  return "AI model";
};

export async function GET() {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to view workspace activity." }, { status: 401 });

  try {
    const [events, total, successful, failed] = await Promise.all([
      prisma.aiProviderUsage.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, provider: true, model: true, status: true, latencyMs: true, createdAt: true, conversationId: true },
      }),
      prisma.aiProviderUsage.count({ where: { userId } }),
      prisma.aiProviderUsage.count({ where: { userId, status: "success" } }),
      prisma.aiProviderUsage.count({ where: { userId, status: "error" } }),
    ]);
    return NextResponse.json({
      summary: { total, successful, failed },
      events: events.map((event) => ({
        id: event.id,
        capability: capabilityLabel(event.provider),
        model: event.model ? "Configured model" : null,
        status: event.status,
        latencyMs: event.latencyMs,
        createdAt: event.createdAt,
        conversationId: event.conversationId,
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Workspace activity is temporarily unavailable." }, { status: 503 });
  }
}
