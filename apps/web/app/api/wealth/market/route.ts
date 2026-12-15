import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'LINKUSDT'];

type BinanceTicker = {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
};

export async function GET() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const [tickerResponse, fxResponse] = await Promise.all([
      fetch('https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22%2C%22ETHUSDT%22%2C%22SOLUSDT%22%2C%22BNBUSDT%22%2C%22LINKUSDT%22%5D', {
        cache: 'no-store',
        signal: controller.signal,
        headers: { accept: 'application/json' },
      }),
      fetch('https://open.er-api.com/v6/latest/USD', {
        cache: 'no-store',
        signal: controller.signal,
        headers: { accept: 'application/json' },
      }),
    ]);

    if (!tickerResponse.ok || !fxResponse.ok) {
      return NextResponse.json(
        { error: 'Market data provider is temporarily unavailable.', asOf: new Date().toISOString() },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const tickers = (await tickerResponse.json()) as BinanceTicker[];
    const fx = (await fxResponse.json()) as { result?: string; rates?: { INR?: number } };
    const usdInr = fx.rates?.INR;

    if (fx.result !== 'success' || !usdInr || !Number.isFinite(usdInr)) {
      return NextResponse.json(
        { error: 'INR conversion rate is unavailable.', asOf: new Date().toISOString() },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const prices = Object.fromEntries(
      tickers.map((ticker) => [
        ticker.symbol.replace('USDT', ''),
        {
          usd: Number(ticker.lastPrice),
          inr: Number(ticker.lastPrice) * usdInr,
          change24h: Number(ticker.priceChangePercent),
        },
      ]),
    );

    return NextResponse.json({
      prices: { ...prices, USDT: { usd: 1, inr: usdInr, change24h: 0 } },
      usdInr,
      source: 'Binance Spot + ExchangeRate-API',
      asOf: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json(
      { error: 'Unable to retrieve live market data right now.', asOf: new Date().toISOString() },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  } finally {
    clearTimeout(timeout);
  }
}
