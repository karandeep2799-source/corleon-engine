export type MarketQuote = {
  symbol: string;
  current: number;
  change: number;
  changePercent: number;
  high: number;
  low: number;
  open: number;
  previousClose: number;
  timestamp: number;
};

export type CompanyProfile = {
  country: string;
  currency: string;
  exchange: string;
  ipo: string;
  marketCapitalization: number;
  name: string;
  phone: string;
  shareOutstanding: number;
  ticker: string;
  weburl: string;
  logo: string;
  finnhubIndustry: string;
};

export type CompanyMetrics = Record<string, number | string | null>;

export class MarketDataError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "MarketDataError";
  }
}

const BASE_URL = "https://finnhub.io/api/v1";

function validSymbol(value: string): string {
  const symbol = value.trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._:-]{0,24}$/.test(symbol)) {
    throw new MarketDataError("Invalid security symbol.", 400);
  }
  return symbol;
}

function getToken(): string {
  const token = process.env.FINNHUB_API_KEY;
  if (!token) throw new MarketDataError("Market data provider is not configured. Set FINNHUB_API_KEY.", 503);
  return token;
}

async function request<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${BASE_URL}/${path}`);
  for (const [key, value] of Object.entries({ ...params, token: getToken() })) {
    url.searchParams.set(key, value);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new MarketDataError("Market data provider timed out or is unavailable.", 502);
  }

  if (response.status === 429) throw new MarketDataError("Market data provider rate limit reached. Retry later.", 503);
  if (!response.ok) throw new MarketDataError("Market data provider returned an upstream error.", 502);

  const payload: unknown = await response.json().catch(() => null);
  if (payload === null) throw new MarketDataError("Market data provider returned invalid JSON.", 502);
  return payload as T;
}

export async function getQuote(rawSymbol: string): Promise<MarketQuote> {
  const symbol = validSymbol(rawSymbol);
  const data = await request<Record<string, unknown>>("quote", { symbol });
  const fields = ["c", "d", "dp", "h", "l", "o", "pc", "t"] as const;
  if (fields.some((field) => typeof data[field] !== "number")) {
    throw new MarketDataError(`No quote data is available for ${symbol}.`, 404);
  }
  return {
    symbol,
    current: data.c as number,
    change: data.d as number,
    changePercent: data.dp as number,
    high: data.h as number,
    low: data.l as number,
    open: data.o as number,
    previousClose: data.pc as number,
    timestamp: data.t as number,
  };
}

export async function getCompanyProfile(rawSymbol: string): Promise<CompanyProfile> {
  const symbol = validSymbol(rawSymbol);
  const data = await request<Record<string, unknown>>("stock/profile2", { symbol });
  if (typeof data.ticker !== "string" || typeof data.name !== "string") {
    throw new MarketDataError(`No company profile is available for ${symbol}.`, 404);
  }
  return {
    country: typeof data.country === "string" ? data.country : "",
    currency: typeof data.currency === "string" ? data.currency : "",
    exchange: typeof data.exchange === "string" ? data.exchange : "",
    ipo: typeof data.ipo === "string" ? data.ipo : "",
    marketCapitalization: typeof data.marketCapitalization === "number" ? data.marketCapitalization : 0,
    name: data.name,
    phone: typeof data.phone === "string" ? data.phone : "",
    shareOutstanding: typeof data.shareOutstanding === "number" ? data.shareOutstanding : 0,
    ticker: data.ticker,
    weburl: typeof data.weburl === "string" ? data.weburl : "",
    logo: typeof data.logo === "string" ? data.logo : "",
    finnhubIndustry: typeof data.finnhubIndustry === "string" ? data.finnhubIndustry : "",
  };
}

export async function getCompanyMetrics(rawSymbol: string): Promise<CompanyMetrics> {
  const symbol = validSymbol(rawSymbol);
  const data = await request<{ metric?: Record<string, unknown>; metricType?: string }>(
    "stock/metric",
    { symbol, metric: "all" },
  );
  if (!data.metric || typeof data.metric !== "object") {
    throw new MarketDataError(`No fundamental metrics are available for ${symbol}.`, 404);
  }
  const allowed = [
    "peBasicExclExtraTTM", "peTTM", "pbQuarterly", "psTTM", "currentRatioQuarterly",
    "quickRatioQuarterly", "roeTTM", "roaTTM", "netProfitMarginTTM",
    "grossMarginTTM", "operatingMarginTTM", "52WeekHigh", "52WeekLow",
    "dividendYieldIndicatedAnnual", "beta", "marketCapitalization",
  ];
  return Object.fromEntries(allowed.map((key) => [key, typeof data.metric?.[key] === "number" ? data.metric[key] as number : null]));
}

export async function searchSecurities(query: string): Promise<unknown[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2 || cleaned.length > 60) {
    throw new MarketDataError("Search query must contain 2–60 characters.", 400);
  }
  const data = await request<{ result?: unknown[] }>("search", { q: cleaned });
  return Array.isArray(data.result) ? data.result.slice(0, 20) : [];
}

export async function getCompanyNews(rawSymbol: string): Promise<unknown[]> {
  const symbol = validSymbol(rawSymbol);
  const to = new Date();
  const from = new Date(to.getTime() - 14 * 24 * 60 * 60 * 1000);
  const date = (value: Date) => value.toISOString().slice(0, 10);
  const data = await request<unknown>("company-news", { symbol, from: date(from), to: date(to) });
  return Array.isArray(data) ? data.slice(0, 30) : [];
}
