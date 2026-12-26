import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type ProviderQuote = {
  symbol?: string;
  name?: string;
  price?: number;
  change?: number;
  changesPercentage?: number;
  volume?: number;
  timestamp?: number;
};

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') || '').trim().toUpperCase();
  if (!/^[A-Z0-9.^=_-]{1,24}$/.test(symbol)) {
    return NextResponse.json({ error: 'A valid ticker symbol is required.' }, { status: 400 });
  }

  const apiKey = process.env.FMP_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      error: 'Market data is not configured. Add FMP_API_KEY to the server environment; never expose it in browser code.',
      code: 'MARKET_DATA_NOT_CONFIGURED',
    }, { status: 503 });
  }

  try {
    const url = new URL('https://financialmodelingprep.com/stable/quote');
    url.searchParams.set('symbol', symbol);
    url.searchParams.set('apikey', apiKey);
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(9000), headers: { accept: 'application/json' } });
    if (!response.ok) {
      return NextResponse.json({ error: response.status === 429 ? 'Market data provider rate limit reached. Try again later.' : 'Market data provider returned an error.', code: 'UPSTREAM_ERROR' }, { status: response.status === 429 ? 429 : 502 });
    }
    const payload: unknown = await response.json();
    const row = (Array.isArray(payload) ? payload[0] : payload) as ProviderQuote | undefined;
    if (!row || typeof row !== 'object' || !Number.isFinite(Number(row.price)) || Number(row.price) <= 0) {
      return NextResponse.json({ error: 'No valid quote was returned for this symbol. Check the ticker and provider coverage.', code: 'QUOTE_UNAVAILABLE' }, { status: 404 });
    }

    const currency = symbol.endsWith('.NS') || symbol.endsWith('.BO') ? 'INR' : 'USD';
    return NextResponse.json({
      quote: {
        symbol,
        name: typeof row.name === 'string' && row.name.trim() ? row.name : symbol,
        price: Number(row.price),
        change: Number.isFinite(Number(row.change)) ? Number(row.change) : null,
        changePercent: Number.isFinite(Number(row.changesPercentage)) ? Number(row.changesPercentage) : null,
        volume: Number.isFinite(Number(row.volume)) ? Number(row.volume) : null,
        currency,
        source: 'Financial Modeling Prep',
        asOf: row.timestamp != null && Number.isFinite(Number(row.timestamp)) ? new Date(Number(row.timestamp) * 1000).toISOString() : null,
      },
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return NextResponse.json({ error: timedOut ? 'Market data request timed out.' : 'Market data request failed. Check provider availability and configuration.', code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FAILURE' }, { status: 502 });
  }
}