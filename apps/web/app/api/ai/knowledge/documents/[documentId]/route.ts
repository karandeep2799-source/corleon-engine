import { NextResponse } from "next/server";
import { auth } from "../../../../../../auth";
import { prisma } from "../../../../../../lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ documentId: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to delete a knowledge document." }, { status: 401 });

  const { documentId } = await context.params;
  try {
    const result = await prisma.aiKnowledgeDocument.deleteMany({ where: { id: documentId, userId } });
    if (result.count === 0) return NextResponse.json({ error: "Knowledge document not found." }, { status: 404 });
    return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Knowledge document could not be deleted." }, { status: 503 });
  }
}
