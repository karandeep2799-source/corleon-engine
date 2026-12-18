import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const allowedSizes = new Set(['1024x1024', '1536x1024', '1024x1536']);
const allowedQualities = new Set(['low', 'medium', 'high']);
const requestBuckets = new Map<string, { count: number; resetAt: number }>();

function rateAllowed(request: NextRequest) {
  const key = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const bucket = requestBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    requestBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 4) return false;
  bucket.count += 1;
  return true;
}

function isAuthorized(request: NextRequest) {
  const expected = process.env.CORLEON_AI_ACCESS_TOKEN;
  const provided = request.headers.get('x-corleon-access-token');
  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!process.env.CORLEON_AI_ACCESS_TOKEN) {
    return NextResponse.json({ error: 'AI Studio is disabled. Configure CORLEON_AI_ACCESS_TOKEN on the server.' }, { status: 503 });
  }
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Unauthorized. Connect your private Corleon workspace first.' }, { status: 401 });
  }
  if (!rateAllowed(request)) {
    return NextResponse.json({ error: 'Image generation rate limit reached. Wait a minute and try again.' }, { status: 429 });
  }
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: 'Image generation is not configured. Add OPENAI_API_KEY to the server environment.' }, { status: 503 });
  }

  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    const input = body as Record<string, unknown>;
    if (input.type !== 'image') {
      return NextResponse.json({ error: 'This media provider adapter is not implemented. No simulated output was created.' }, { status: 501 });
    }
    if (typeof input.prompt !== 'string' || !input.prompt.trim() || input.prompt.length > 4000) {
      return NextResponse.json({ error: 'Provide a prompt between 1 and 4,000 characters.' }, { status: 400 });
    }
    const size = typeof input.size === 'string' && allowedSizes.has(input.size) ? input.size : '1024x1024';
    const quality = typeof input.quality === 'string' && allowedQualities.has(input.quality) ? input.quality : 'medium';
    const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-1';

    const upstream = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ model, prompt: input.prompt.trim(), size, quality, n: 1 }),
      signal: AbortSignal.timeout(90000),
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = typeof payload?.error?.message === 'string' ? payload.error.message : 'The image provider rejected the request.';
      return NextResponse.json({ error: providerMessage }, { status: upstream.status === 429 ? 429 : 502 });
    }
    const encoded = payload?.data?.[0]?.b64_json;
    if (typeof encoded !== 'string' || !encoded.length || encoded.length > 24000000) {
      return NextResponse.json({ error: 'The provider returned an unsupported or oversized image response.' }, { status: 502 });
    }
    return NextResponse.json({ dataUrl: 'data:image/png;base64,' + encoded, model }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error && error.name === 'TimeoutError'
      ? 'Image generation timed out. Try a smaller or simpler request.'
      : 'Image generation failed. Check provider configuration and try again.';
    console.error('Corleon AI Studio generation error:', error);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
