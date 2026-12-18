import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { prisma } from "../../../../../lib/prisma";
import { readBoundedJson, RequestBodyError } from "../../../../../lib/http/read-bounded-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to view knowledge sources." }, { status: 401 });

  try {
    const sources = await prisma.aiKnowledgeSource.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        title: true,
        kind: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { documents: true } },
      },
    });
    return NextResponse.json({ sources }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Knowledge sources are temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to create a knowledge source." }, { status: 401 });

  let body: unknown;
  try {
    body = await readBoundedJson(request, 4_096);
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid JSON request body." }, { status });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const title = (body as { title?: unknown }).title;
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120) {
    return NextResponse.json({ error: "Source title must contain 1–120 characters." }, { status: 400 });
  }

  try {
    const source = await prisma.aiKnowledgeSource.create({
      data: { userId, title: title.trim(), kind: "manual" },
      select: { id: true, title: true, kind: true, createdAt: true },
    });
    return NextResponse.json({ source }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Knowledge source could not be created." }, { status: 503 });
  }
}
