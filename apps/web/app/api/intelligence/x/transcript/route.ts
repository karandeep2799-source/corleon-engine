import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { isPublicXPostUrl } from '../../../../../lib/social-intelligence/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

const PROVIDER_URL = 'https://vid2context.com/api/v1/context';
const MAX_URL_LENGTH = 2_048;
const MAX_REQUEST_BYTES = 8_192;
const MAX_RESPONSE_BYTES = 2_000_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 10;
const MAX_BUCKETS = 5_000;
const UPSTREAM_TIMEOUT_MS = 175_000;

type RateBucket = { count: number; resetAt: number };
const buckets = new Map<string, RateBucket>();

class BodyTooLargeError extends Error {
  constructor() {
    super('Request body exceeds the size limit.');
    this.name = 'BodyTooLargeError';
  }
}

function authorized(request: NextRequest): boolean {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  const supplied = request.headers.get('x-corleon-access-token');
  if (!expected || !supplied) return false;

  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes);
}

function clientKey(request: NextRequest): string {
  // Vercel sets x-real-ip at the edge. x-forwarded-for is a fallback for local/proxy deployments.
  return request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
}

function rateAllowed(request: NextRequest): boolean {
  const key = clientKey(request);
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [bucketKey, bucket] of buckets) {
        if (bucket.resetAt <= now) buckets.delete(bucketKey);
      }
      if (buckets.size >= MAX_BUCKETS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
    }
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }

  if (current.count >= MAX_REQUESTS) return false;
  current.count += 1;
  return true;
}

async function readJsonBody(request: NextRequest): Promise<unknown> {
  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_REQUEST_BYTES) throw new BodyTooLargeError();

  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError('Request body is required.');

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BYTES) {
        await reader.cancel();
        throw new BodyTooLargeError();
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

async function readBoundedResponse(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length') || 0);
  if (declaredLength > MAX_RESPONSE_BYTES) throw new BodyTooLargeError();

  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new BodyTooLargeError();
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks).toString('utf8');
}

export async function POST(request: NextRequest) {
  if (!process.env.CORLEON_AI_ACCESS_TOKEN) {
    return NextResponse.json({ error: 'Social intelligence is not configured.' }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  if (!rateAllowed(request)) {
    return NextResponse.json(
      { error: 'Rate limit reached. Try again in one minute.' },
      { status: 429, headers: { 'Retry-After': '60' } },
    );
  }

  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return NextResponse.json({ error: error.message }, { status: 413 });
    }
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const url = body && typeof body === 'object' && 'url' in body
    ? (body as { url?: unknown }).url
    : undefined;
  if (typeof url !== 'string' || url.length > MAX_URL_LENGTH || !isPublicXPostUrl(url)) {
    return NextResponse.json({ error: 'Provide a public X/Twitter status URL.' }, { status: 400 });
  }

  try {
    const params = new URLSearchParams({ url });
    const upstream = await fetch(`${PROVIDER_URL}?${params.toString()}`, {
      method: 'GET',
      headers: { accept: 'application/json', 'user-agent': 'Corleon-Social-Intelligence/1.0' },
      cache: 'no-store',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    let raw: string;
    try {
      raw = await readBoundedResponse(upstream);
    } catch (error) {
      if (error instanceof BodyTooLargeError) {
        return NextResponse.json({ error: 'Transcript response exceeds the size limit.' }, { status: 502 });
      }
      throw error;
    }

    if (!upstream.ok) {
      const status = upstream.status === 429 ? 429 : upstream.status === 404 ? 404 : 502;
      return NextResponse.json(
        { error: 'Transcript provider could not process this post.', providerStatus: upstream.status },
        { status, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    let context: unknown;
    try {
      context = JSON.parse(raw) as unknown;
    } catch {
      return NextResponse.json(
        { error: 'Transcript provider returned an invalid context response.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (!context || typeof context !== 'object' || Array.isArray(context)) {
      return NextResponse.json(
        { error: 'Transcript provider returned an invalid context response.' },
        { status: 502, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    return NextResponse.json(
      { source: 'vid2context', sourceUrl: url, fetchedAt: new Date().toISOString(), context },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    const timedOut = error instanceof Error &&
      (error.name === 'TimeoutError' || error.name === 'AbortError');
    return NextResponse.json(
      { error: timedOut ? 'Transcript extraction timed out. Retry later.' : 'Transcript extraction failed.' },
      { status: timedOut ? 504 : 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
