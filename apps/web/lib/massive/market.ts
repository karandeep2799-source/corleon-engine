const MASSIVE_API_BASE_URL = "https://api.massive.com";

export type MassiveMarketResource =
  | "tickers"
  | "ticker"
  | "aggregates"
  | "previous"
  | "snapshot"
  | "market-status"
  | "movers";

export class MassiveMarketError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "MassiveMarketError";
  }
}

export type MassiveMarketQuery = {
  resource: MassiveMarketResource;
  ticker?: string;
  from?: string;
  to?: string;
  multiplier?: number;
  timespan?: "minute" | "hour" | "day" | "week" | "month" | "quarter" | "year";
  direction?: "gainers" | "losers";
  limit?: number;
  order?: "asc" | "desc";
  sort?: string;
  search?: string;
  market?: string;
  active?: boolean;
  date?: string;
};

const ALLOWED_SORTS = new Set(["ticker", "name", "market", "locale", "primary_exchange", "type", "currency", "last_updated_utc"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateTicker(value: string): string {
  const ticker = value.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(ticker)) {
    throw new MassiveMarketError("Invalid US stock ticker.", 400);
  }
  return ticker;
}

function buildEndpoint(query: MassiveMarketQuery): { path: string; params: URLSearchParams } {
  const params = new URLSearchParams();
  const ticker = query.ticker ? validateTicker(query.ticker) : undefined;

  switch (query.resource) {
    case "tickers":
      if (query.search) params.set("search", query.search.slice(0, 100));
      if (query.market) params.set("market", query.market);
      if (query.active !== undefined) params.set("active", String(query.active));
      if (query.sort) {
        if (!ALLOWED_SORTS.has(query.sort)) throw new MassiveMarketError("Unsupported ticker sort field.", 400);
        params.set("sort", query.sort);
      }
      params.set("order", query.order ?? "asc");
      params.set("limit", String(query.limit ?? 100));
      return { path: "/v3/reference/tickers", params };
    case "ticker":
      if (!ticker) throw new MassiveMarketError("Ticker is required.", 400);
      return { path: `/v3/reference/tickers/${encodeURIComponent(ticker)}`, params };
    case "aggregates": {
      if (!ticker || !query.from || !query.to || !query.multiplier || !query.timespan) {
        throw new MassiveMarketError("Ticker, from, to, multiplier and timespan are required.", 400);
      }
      if (!validDate(query.from) || !validDate(query.to) || query.from > query.to) {
        throw new MassiveMarketError("Date range must use valid YYYY-MM-DD dates with from no later than to.", 400);
      }
      if (!Number.isSafeInteger(query.multiplier) || query.multiplier < 1 || query.multiplier > 1000) {
        throw new MassiveMarketError("Multiplier must be an integer between 1 and 1000.", 400);
      }
      params.set("adjusted", "true");
      params.set("sort", query.order === "asc" ? "asc" : "desc");
      params.set("limit", String(query.limit ?? 5000));
      return {
        path: `/v2/aggs/ticker/${encodeURIComponent(ticker)}/range/${query.multiplier}/${query.timespan}/${query.from}/${query.to}`,
        params,
      };
    }
    case "previous":
      if (!ticker) throw new MassiveMarketError("Ticker is required.", 400);
      params.set("adjusted", "true");
      return { path: `/v2/aggs/ticker/${encodeURIComponent(ticker)}/prev`, params };
    case "snapshot":
      if (ticker) return { path: `/v2/snapshot/locale/us/markets/stocks/tickers/${encodeURIComponent(ticker)}`, params };
      params.set("include_otc", "false");
      return { path: "/v2/snapshot/locale/us/markets/stocks/tickers", params };
    case "market-status":
      return { path: "/v1/marketstatus/now", params };
    case "movers":
      if (query.direction !== "gainers" && query.direction !== "losers") {
        throw new MassiveMarketError("Mover direction must be gainers or losers.", 400);
      }
      return { path: `/v2/snapshot/locale/us/markets/stocks/${query.direction}`, params };
    default:
      throw new MassiveMarketError("Unsupported market data resource.", 400);
  }
}

function validateLimit(limit: number | undefined, resource: MassiveMarketResource): number | undefined {
  if (limit === undefined) return undefined;
  const max = resource === "aggregates" ? 50000 : 1000;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > max) {
    throw new MassiveMarketError(`Limit must be an integer between 1 and ${max}.`, 400);
  }
  return limit;
}

/** Read-only Massive Stocks REST client. Credentials never leave the server. */
export async function getMassiveMarketData(query: MassiveMarketQuery): Promise<unknown> {
  const apiKey = process.env.MASSIVE_API_KEY;
  if (!apiKey) throw new MassiveMarketError("Massive market data is not configured.", 503);

  const limit = validateLimit(query.limit, query.resource);
  const normalizedQuery = { ...query, limit };
  const { path, params } = buildEndpoint(normalizedQuery);
  if (query.order && query.order !== "asc" && query.order !== "desc") {
    throw new MassiveMarketError("Order must be asc or desc.", 400);
  }

  const url = new URL(path, MASSIVE_API_BASE_URL);
  params.forEach((value, key) => url.searchParams.set(key, value));

  let response: Response | undefined;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
    } catch {
      if (attempt === 2) throw new MassiveMarketError("Massive market data is temporarily unavailable.", 502);
    }
    if (response && response.status !== 429 && response.status < 500) break;
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 150 * 2 ** attempt));
  }

  if (!response) throw new MassiveMarketError("Massive market data is temporarily unavailable.", 502);
  if (response.status === 401 || response.status === 403) {
    throw new MassiveMarketError("Massive rejected the API credentials or plan access.", 502);
  }
  if (response.status === 429) throw new MassiveMarketError("Massive rate limit reached. Retry later.", 503);
  if (response.status === 400 || response.status === 404) {
    throw new MassiveMarketError("Massive could not find data for the requested query.", response.status);
  }
  if (!response.ok) throw new MassiveMarketError("Massive returned an upstream error.", 502);

  const payload: unknown = await response.json().catch(() => null);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new MassiveMarketError("Massive returned an invalid response.", 502);
  }
  return payload;
}
