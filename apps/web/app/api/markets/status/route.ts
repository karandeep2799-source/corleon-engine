import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const configured = Boolean(process.env.FINNHUB_API_KEY);
  return NextResponse.json({
    provider: configured ? 'Finnhub' : null,
    configured,
    mode: configured ? 'live-provider' : 'not-configured',
    supportedMarkets: ['US', 'IN'],
    checkedAt: new Date().toISOString(),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
