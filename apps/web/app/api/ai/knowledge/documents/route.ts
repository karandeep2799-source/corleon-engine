import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../../../auth";
import { prisma } from "../../../../../lib/prisma";
import { chunkKnowledgeText } from "../../../../../lib/intelligence/knowledge";
import { readBoundedJson, RequestBodyError } from "../../../../../lib/http/read-bounded-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DOCUMENT_BYTES = 100_000;

export async function GET(request: NextRequest) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to view knowledge documents." }, { status: 401 });

  const sourceId = request.nextUrl.searchParams.get("sourceId");
  try {
    const documents = await prisma.aiKnowledgeDocument.findMany({
      where: { userId, ...(sourceId ? { sourceId } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        sourceId: true,
        title: true,
        mimeType: true,
        createdAt: true,
        _count: { select: { chunks: true } },
      },
    });
    return NextResponse.json({ documents }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Knowledge documents are temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to ingest knowledge." }, { status: 401 });

  let body: unknown;
  try {
    body = await readBoundedJson(request, 120_000);
  } catch (error) {
    const status = error instanceof RequestBodyError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid JSON request body." }, { status });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const input = body as { sourceId?: unknown; title?: unknown; content?: unknown; mimeType?: unknown };
  if (
    typeof input.sourceId !== "string" || !input.sourceId || input.sourceId.length > 64
    || typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 200
    || typeof input.content !== "string" || !input.content.trim()
    || Buffer.byteLength(input.content, "utf8") > MAX_DOCUMENT_BYTES
    || (input.mimeType !== undefined && input.mimeType !== "text/plain" && input.mimeType !== "text/markdown")
  ) {
    return NextResponse.json(
      { error: "Provide a source, title, and plain-text or Markdown content up to 100 KB." },
      { status: 400 },
    );
  }

  try {
    const source = await prisma.aiKnowledgeSource.findFirst({
      where: { id: input.sourceId, userId },
      select: { id: true },
    });
    if (!source) return NextResponse.json({ error: "Knowledge source not found." }, { status: 404 });

    const contentHash = createHash("sha256").update(input.content).digest("hex");
    const existing = await prisma.aiKnowledgeDocument.findUnique({
      where: { sourceId_contentHash: { sourceId: source.id, contentHash } },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ documentId: existing.id, duplicate: true }, { status: 200 });
    }

    const chunks = chunkKnowledgeText(input.content);
    if (chunks.length === 0) return NextResponse.json({ error: "Document content is empty." }, { status: 400 });

    const document = await prisma.aiKnowledgeDocument.create({
      data: {
        sourceId: source.id,
        userId,
        title: input.title.trim(),
        mimeType: input.mimeType === "text/markdown" ? "text/markdown" : "text/plain",
        content: input.content,
        contentHash,
        chunks: {
          create: chunks.map((content, ordinal) => ({ userId, ordinal, content })),
        },
      },
      select: { id: true, title: true, createdAt: true, _count: { select: { chunks: true } } },
    });
    return NextResponse.json(
      { document, duplicate: false },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Knowledge document could not be ingested." }, { status: 503 });
  }
}
