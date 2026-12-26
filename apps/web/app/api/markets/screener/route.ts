import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Region = 'US' | 'IN';
type StockSeed = { symbol: string; name: string; sector: string; exchange: string };
type StockQuote = StockSeed & {
  price: number; change: number; changePercent: number; high: number; low: number;
  open: number; previousClose: number; currency: 'USD' | 'INR'; quoteTime: string;
};

const UNIVERSE: Record<Region, StockSeed[]> = {
  US: [
    { symbol: 'AAPL', name: 'Apple', sector: 'Technology', exchange: 'NASDAQ' },
    { symbol: 'MSFT', name: 'Microsoft', sector: 'Technology', exchange: 'NASDAQ' },
    { symbol: 'NVDA', name: 'NVIDIA', sector: 'Semiconductors', exchange: 'NASDAQ' },
    { symbol: 'AMZN', name: 'Amazon', sector: 'Consumer', exchange: 'NASDAQ' },
    { symbol: 'GOOGL', name: 'Alphabet', sector: 'Communication', exchange: 'NASDAQ' },
    { symbol: 'META', name: 'Meta Platforms', sector: 'Communication', exchange: 'NASDAQ' },
    { symbol: 'TSLA', name: 'Tesla', sector: 'Automotive', exchange: 'NASDAQ' },
    { symbol: 'AVGO', name: 'Broadcom', sector: 'Semiconductors', exchange: 'NASDAQ' },
    { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semiconductors', exchange: 'NASDAQ' },
    { symbol: 'NFLX', name: 'Netflix', sector: 'Communication', exchange: 'NASDAQ' },
    { symbol: 'ORCL', name: 'Oracle', sector: 'Technology', exchange: 'NYSE' },
    { symbol: 'JPM', name: 'JPMorgan Chase', sector: 'Financials', exchange: 'NYSE' },
    { symbol: 'V', name: 'Visa', sector: 'Financials', exchange: 'NYSE' },
    { symbol: 'MA', name: 'Mastercard', sector: 'Financials', exchange: 'NYSE' },
    { symbol: 'WMT', name: 'Walmart', sector: 'Consumer', exchange: 'NASDAQ' },
    { symbol: 'COST', name: 'Costco', sector: 'Consumer', exchange: 'NASDAQ' },
    { symbol: 'XOM', name: 'Exxon Mobil', sector: 'Energy', exchange: 'NYSE' },
    { symbol: 'LLY', name: 'Eli Lilly', sector: 'Healthcare', exchange: 'NYSE' },
    { symbol: 'PLTR', name: 'Palantir', sector: 'Technology', exchange: 'NASDAQ' },
    { symbol: 'CRM', name: 'Salesforce', sector: 'Technology', exchange: 'NYSE' },
  ],
  IN: [
    { symbol: 'RELIANCE.NS', name: 'Reliance Industries', sector: 'Energy', exchange: 'NSE' },
    { symbol: 'TCS.NS', name: 'Tata Consultancy Services', sector: 'Technology', exchange: 'NSE' },
    { symbol: 'HDFCBANK.NS', name: 'HDFC Bank', sector: 'Financials', exchange: 'NSE' },
    { symbol: 'ICICIBANK.NS', name: 'ICICI Bank', sector: 'Financials', exchange: 'NSE' },
    { symbol: 'INFY.NS', name: 'Infosys', sector: 'Technology', exchange: 'NSE' },
    { symbol: 'ITC.NS', name: 'ITC', sector: 'Consumer', exchange: 'NSE' },
    { symbol: 'SBIN.NS', name: 'State Bank of India', sector: 'Financials', exchange: 'NSE' },
    { symbol: 'BHARTIARTL.NS', name: 'Bharti Airtel', sector: 'Communication', exchange: 'NSE' },
    { symbol: 'LT.NS', name: 'Larsen & Toubro', sector: 'Industrials', exchange: 'NSE' },
    { symbol: 'BAJFINANCE.NS', name: 'Bajaj Finance', sector: 'Financials', exchange: 'NSE' },
    { symbol: 'HINDUNILVR.NS', name: 'Hindustan Unilever', sector: 'Consumer', exchange: 'NSE' },
    { symbol: 'AXISBANK.NS', name: 'Axis Bank', sector: 'Financials', exchange: 'NSE' },
    { symbol: 'MARUTI.NS', name: 'Maruti Suzuki', sector: 'Automotive', exchange: 'NSE' },
    { symbol: 'SUNPHARMA.NS', name: 'Sun Pharmaceutical', sector: 'Healthcare', exchange: 'NSE' },
    { symbol: 'TATAMOTORS.NS', name: 'Tata Motors', sector: 'Automotive', exchange: 'NSE' },
    { symbol: 'NTPC.NS', name: 'NTPC', sector: 'Utilities', exchange: 'NSE' },
    { symbol: 'TATASTEEL.NS', name: 'Tata Steel', sector: 'Materials', exchange: 'NSE' },
    { symbol: 'WIPRO.NS', name: 'Wipro', sector: 'Technology', exchange: 'NSE' },
    { symbol: 'ONGC.NS', name: 'Oil and Natural Gas Corporation', sector: 'Energy', exchange: 'NSE' },
    { symbol: 'ADANIENT.NS', name: 'Adani Enterprises', sector: 'Industrials', exchange: 'NSE' },
  ],
};

let quoteCache: Partial<Record<Region, { expiresAt: number; rows: StockQuote[] }>> = {};
const requestBuckets = new Map<string, { startedAt: number; count: number }>();
const CACHE_MS = 30_000;
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, max-age=15, stale-while-revalidate=30' },
  });
}

function isLimited(request: NextRequest) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const key = request.headers.get('x-real-ip') || forwarded || 'unknown';
  const now = Date.now();
  if (requestBuckets.size > 1_000) {
    for (const [candidate, value] of requestBuckets) {
      if (now - value.startedAt >= WINDOW_MS) requestBuckets.delete(candidate);
    }
    if (requestBuckets.size > 1_000) requestBuckets.clear();
  }
  const bucket = requestBuckets.get(key);
  if (!bucket || now - bucket.startedAt >= WINDOW_MS) {
    requestBuckets.set(key, { startedAt: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > MAX_REQUESTS;
}

async function mapLimit<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await task(items[index]);
    }
  }));
  return results;
}

async function fetchQuote(seed: StockSeed, region: Region, apiKey: string): Promise<StockQuote | null> {
  const url = new URL('https://finnhub.io/api/v1/quote');
  url.searchParams.set('symbol', seed.symbol);
  url.searchParams.set('token', apiKey);
  try {
    const result = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
    if (!result.ok) return null;
    const quote: unknown = await result.json();
    if (!quote || typeof quote !== 'object') return null;
    const value = quote as Record<string, unknown>;
    const price = Number(value.c);
    if (!Number.isFinite(price) || price <= 0) return null;
    const change = Number(value.d) || 0;
    return {
      ...seed,
      price,
      change,
      changePercent: Number(value.dp) || 0,
      high: Number(value.h) || 0,
      low: Number(value.l) || 0,
      open: Number(value.o) || 0,
      previousClose: Number(value.pc) || 0,
      currency: region === 'IN' ? 'INR' : 'USD',
      quoteTime: typeof value.t === 'number' && value.t > 0
        ? new Date(value.t * 1000).toISOString()
        : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (isLimited(request)) return json({ error: 'Rate limit exceeded. Try again shortly.' }, 429);
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return json({
    error: 'Live market data is not configured. Add FINNHUB_API_KEY to the server environment.',
    code: 'MARKET_PROVIDER_NOT_CONFIGURED',
  }, 503);

  const params = request.nextUrl.searchParams;
  const region = (params.get('region') || 'US').toUpperCase() as Region;
  if (region !== 'US' && region !== 'IN') return json({ error: 'Unsupported market. Choose US or IN.' }, 400);

  const query = (params.get('q') || '').trim().slice(0, 80).toLowerCase();
  const sector = (params.get('sector') || '').trim().slice(0, 40);
  const minPrice = Number(params.get('minPrice') || 0);
  const maxPrice = Number(params.get('maxPrice') || 0);
  const minChange = Number(params.get('minChange') || -100);
  const maxChange = Number(params.get('maxChange') || 1000);
  const numericFilters = [minPrice, maxPrice, minChange, maxChange];
  if (numericFilters.some((value) => !Number.isFinite(value))) return json({ error: 'Invalid numeric filter.' }, 400);
  if (minPrice < 0 || maxPrice < 0 || minChange < -100 || maxChange > 1000 || (maxPrice > 0 && maxPrice < minPrice) || maxChange < minChange) {
    return json({ error: 'Filter range is invalid.' }, 400);
  }

  const cached = quoteCache[region];
  let rows = cached && cached.expiresAt > Date.now() ? cached.rows : null;
  if (!rows) {
    rows = (await mapLimit(UNIVERSE[region], 5, (seed) => fetchQuote(seed, region, apiKey)))
      .filter((item): item is StockQuote => item !== null);
    if (rows.length === 0) return json({
      error: 'The market-data provider returned no usable quotes. Check your Finnhub plan and symbol permissions.',
      code: 'MARKET_DATA_UNAVAILABLE',
    }, 502);
    quoteCache[region] = { rows, expiresAt: Date.now() + CACHE_MS };
  }

  const filtered = rows.filter((row) => {
    const matchesQuery = !query || [row.symbol, row.name, row.sector, row.exchange].some((field) => field.toLowerCase().includes(query));
    const matchesSector = !sector || row.sector === sector;
    const matchesPrice = (!minPrice || row.price >= minPrice) && (!maxPrice || row.price <= maxPrice);
    return matchesQuery && matchesSector && matchesPrice && row.changePercent >= minChange && row.changePercent <= maxChange;
  });
  if (sort === 'change_asc') filtered.sort((a, b) => a.changePercent - b.changePercent);
  else if (sort === 'price_desc') filtered.sort((a, b) => b.price - a.price);
  else if (sort === 'price_asc') filtered.sort((a, b) => a.price - b.price);
  else filtered.sort((a, b) => b.changePercent - a.changePercent);

  return json({
    region,
    source: 'Finnhub',
    mode: 'live-provider',
    asOf: new Date().toISOString(),
    universeSize: UNIVERSE[region].length,
    matched: filtered.length,
    rows: filtered,
  });
}
