import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { crawlWebsite } from '../../../src/lib/website-intelligence/crawler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function authorized(request: NextRequest): boolean {
  const expected = process.env.WEBSITE_INTELLIGENCE_ACCESS_TOKEN;
  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!process.env.WEBSITE_INTELLIGENCE_ACCESS_TOKEN) {
    return NextResponse.json({ error: 'Website Intelligence is not configured.' }, { status: 503 });
  }
  if (!authorized(request)) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

  let input: unknown;
  try { input = await request.json(); }
  catch { return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 }); }
  if (!input || typeof input !== 'object' || !('url' in input) || typeof input.url !== 'string') {
    return NextResponse.json({ error: 'A website URL is required.' }, { status: 400 });
  }
  const body = input as { url: string; maxPages?: number; maxDepth?: number };
  if (body.url.length > 2048) return NextResponse.json({ error: 'URL is too long.' }, { status: 400 });
  try {
    const result = await crawlWebsite(body.url, body.maxPages ?? 40, body.maxDepth ?? 3);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Crawl failed.' }, { status: 400 });
  }
}
