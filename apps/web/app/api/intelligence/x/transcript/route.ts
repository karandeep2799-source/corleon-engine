import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROVIDER_URL = 'https://vid2context.com/api/v1/transcript';
const MAX_URL_LENGTH = 2_048;
const MAX_RESPONSE_BYTES = 2_000_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;
const buckets = new Map<string, { count: number; resetAt: number }>();

function authorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  const supplied = request.headers.get('x-corleon-access-token');
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

function rateAllowed(request: NextRequest): boolean {
  const key = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.count >= MAX_REQUESTS) return false;
  current.count += 1;
  return true;
}

function isPublicXPost(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_URL_LENGTH) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === 'https:' &&
      (host === 'x.com' || host === 'www.x.com' || host === 'twitter.com' || host === 'www.twitter.com') &&
      /^\/@?[A-Za-z0-9_]{1,15}\/status\/\d+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!process.env.CORLEON_AI_ACCESS_TOKEN) {
    return NextResponse.json({ error: 'Social intelligence is not configured.' }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  if (!rateAllowed(request)) {
    return NextResponse.json({ error: 'Rate limit reached. Try again in one minute.' }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }
  const url = body && typeof body === 'object' && 'url' in body ? body.url : undefined;
  if (!isPublicXPost(url)) {
    return NextResponse.json({ error: 'Provide a public X/Twitter status URL.' }, { status: 400 });
  }

  try {
    const params = new URLSearchParams({ url, format: 'json', timestamps: '1' });
    const upstream = await fetch(`${PROVIDER_URL}?${params.toString()}`, {
      method: 'GET',
      headers: { accept: 'application/json', 'user-agent': 'Corleon-Social-Intelligence/1.0' },
      cache: 'no-store',
      signal: AbortSignal.timeout(180_000),
    });
    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MAX_RESPONSE_BYTES) {
      return NextResponse.json({ error: 'Transcript response exceeds the size limit.' }, { status: 413 });
    }
    const raw = await upstream.text();
    if (Buffer.byteLength(raw, 'utf8') > MAX_RESPONSE_BYTES) {
      return NextResponse.json({ error: 'Transcript response exceeds the size limit.' }, { status: 413 });
    }
    if (!upstream.ok) {
      let providerMessage = 'Transcript provider could not process this post.';
      try {
        const parsed = JSON.parse(raw) as { error?: { message?: string } };
        providerMessage = parsed.error?.message || providerMessage;
      } catch { /* keep generic provider message */ }
      return NextResponse.json(
        { error: providerMessage, providerStatus: upstream.status },
        { status: upstream.status === 429 ? 429 : upstream.status === 404 ? 404 : 502 },
      );
    }

    let transcript: unknown;
    try {
      transcript = JSON.parse(raw);
    } catch {
      transcript = { text: raw };
    }
    return NextResponse.json(
      { source: 'vid2context', sourceUrl: url, fetchedAt: new Date().toISOString(), transcript },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError';
    return NextResponse.json(
      { error: timedOut ? 'Transcript extraction timed out. Retry later.' : 'Transcript extraction failed.' },
      { status: timedOut ? 504 : 502 },
    );
  }
}
