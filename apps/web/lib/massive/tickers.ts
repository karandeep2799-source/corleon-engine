import { prisma } from "../prisma";

type MassiveTicker = {
  ticker: string;
  name: string;
  market: string;
  locale?: string;
  type?: string;
  primary_exchange?: string;
  currency_name?: string;
  currency_symbol?: string;
  base_currency_name?: string;
  base_currency_symbol?: string;
  active?: boolean;
  cik?: string;
  composite_figi?: string;
  share_class_figi?: string;
  last_updated_utc?: string;
  delisted_utc?: string;
};

type MassivePage = { results?: MassiveTicker[]; next_url?: string; count?: number; status?: string };

const API_BASE = "https://api.massive.com";

function parseDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function mapTicker(item: MassiveTicker) {
  return {
    ticker: item.ticker,
    market: item.market,
    name: item.name,
    locale: item.locale ?? null,
    type: item.type ?? null,
    primaryExchange: item.primary_exchange ?? null,
    currencyName: item.currency_name ?? null,
    currencySymbol: item.currency_symbol ?? null,
    baseCurrencyName: item.base_currency_name ?? null,
    baseCurrencySymbol: item.base_currency_symbol ?? null,
    active: item.active ?? true,
    cik: item.cik ?? null,
    compositeFigi: item.composite_figi ?? null,
    shareClassFigi: item.share_class_figi ?? null,
    lastUpdatedUtc: parseDate(item.last_updated_utc),
    delistedUtc: parseDate(item.delisted_utc),
    raw: item,
    source: "massive",
    syncedAt: new Date(),
  };
}

export async function syncMassiveTickers(input: {
  market?: string;
  active?: boolean;
  cursor?: string;
  maxPages?: number;
}) {
  const apiKey = process.env.MASSIVE_API_KEY;
  if (!apiKey) throw new Error("MASSIVE_API_KEY is not configured");

  const maxPages = Math.min(Math.max(input.maxPages ?? 5, 1), 20);
  let nextCursor = input.cursor;
  let pages = 0;
  let received = 0;
  let upserted = 0;
  let reportedCount: number | undefined;

  while (pages < maxPages) {
    const url = new URL("/v3/reference/tickers", API_BASE);
    url.searchParams.set("limit", "1000");
    url.searchParams.set("order", "asc");
    url.searchParams.set("sort", "ticker");
    url.searchParams.set("active", String(input.active ?? true));
    if (input.market) url.searchParams.set("market", input.market);
    if (nextCursor) url.searchParams.set("cursor", nextCursor);
    url.searchParams.set("apiKey", apiKey);

    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(25_000),
      cache: "no-store",
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Massive API returned ${response.status}: ${body.slice(0, 300)}`);
    }

    const page = (await response.json()) as MassivePage;
    const items = page.results ?? [];
    reportedCount = page.count ?? reportedCount;
    received += items.length;

    for (const item of items) {
      if (!item.ticker || !item.market || !item.name) continue;
      const data = mapTicker(item);
      await prisma.marketTicker.upsert({
        where: { market_ticker: { market: data.market, ticker: data.ticker } },
        create: data,
        update: data,
      });
      upserted += 1;
    }

    pages += 1;
    if (!page.next_url) {
      nextCursor = undefined;
      break;
    }
    const next = new URL(page.next_url);
    if (next.origin !== API_BASE) throw new Error("Massive returned an unexpected pagination host");
    nextCursor = next.searchParams.get("cursor") ?? undefined;
    if (!nextCursor) break;
  }

  return {
    status: "ok",
    provider: "massive",
    pagesProcessed: pages,
    recordsReceived: received,
    recordsUpserted: upserted,
    providerCount: reportedCount ?? null,
    hasMore: Boolean(nextCursor),
    nextCursor: nextCursor ?? null,
    completedAt: new Date().toISOString(),
  };
}
