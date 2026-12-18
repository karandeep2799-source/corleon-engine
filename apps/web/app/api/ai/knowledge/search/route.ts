import { NextRequest, NextResponse } from "next/server";
import { auth } from "../../../../../../auth";
import { retrieveKnowledgeContext } from "../../../../../../lib/intelligence/knowledge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = process.env.AUTH_SECRET ? await auth() : null;
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Sign in to search workspace knowledge." }, { status: 401 });

  const query = request.nextUrl.searchParams.get("q")?.trim() || "";
  if (!query || query.length > 500) {
    return NextResponse.json({ error: "Search query must contain 1–500 characters." }, { status: 400 });
  }

  try {
    const context = await retrieveKnowledgeContext(userId, query);
    return NextResponse.json({ context }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Knowledge search is temporarily unavailable." }, { status: 503 });
  }
}
