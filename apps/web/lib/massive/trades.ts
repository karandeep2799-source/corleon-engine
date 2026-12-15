const MASSIVE_API_BASE_URL = "https://api.massive.com";

export type MassiveTrade = {
  conditions?: number[];
  correction?: number;
  decimal_size?: string;
  exchange: number;
  id: string;
  participant_timestamp?: number;
  price: number;
  sequence_number: number;
  sip_timestamp: number;
  size: number;
  tape?: number;
  trf_id?: number;
  trf_timestamp?: number;
};

export type MassiveTradesQuery = {
  ticker: string;
  timestamp?: string;
  order: "asc" | "desc";
  limit: number;
  cursor?: string;
};

export type MassiveTradesResponse = {
  ticker: string;
  results: MassiveTrade[];
  nextCursor: string | null;
  requestId: string | null;
  status: string;
};

export class MassiveApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "MassiveApiError";
  }
}

function isTrade(value: unknown): value is MassiveTrade {
  if (!value || typeof value !== "object") return false;
  const trade = value as Record<string, unknown>;
  return (
    typeof trade.exchange === "number" &&
    typeof trade.id === "string" &&
    typeof trade.price === "number" &&
    Number.isFinite(trade.price) &&
    typeof trade.sequence_number === "number" &&
    typeof trade.sip_timestamp === "number" &&
    typeof trade.size === "number" &&
    Number.isFinite(trade.size)
  );
}

function isValidTimestamp(value: string): boolean {
  if (/^\\d{16,20}$/.test(value)) return true;
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateMassiveTradesQuery(input: {
  ticker: string;
  timestamp?: string | null;
  order?: string | null;
  limit?: string | null;
  cursor?: string | null;
}): MassiveTradesQuery {
  const ticker = input.ticker.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(ticker)) {
    throw new MassiveApiError("Invalid US stock ticker.", 400);
  }

  const timestamp = input.timestamp?.trim() || undefined;
  if (timestamp && !isValidTimestamp(timestamp)) {
    throw new MassiveApiError("Timestamp must be YYYY-MM-DD or a nanosecond timestamp.", 400);
  }

  const order = input.order || "desc";
  if (order !== "asc" && order !== "desc") {
    throw new MassiveApiError("Order must be asc or desc.", 400);
  }

  const rawLimit = input.limit ?? "100";
  if (!/^\d+$/.test(rawLimit)) {
    throw new MassiveApiError("Limit must be an integer between 1 and 1000.", 400);
  }
  const limit = Number(rawLimit);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000) {
    throw new MassiveApiError("Limit must be an integer between 1 and 1000.", 400);
  }

  const cursor = input.cursor?.trim() || undefined;
  if (cursor && (cursor.length > 4096 || !/^[A-Za-z0-9_~.+=/-]+$/.test(cursor))) {
    throw new MassiveApiError("Invalid pagination cursor.", 400);
  }

  return { ticker, timestamp, order, limit, cursor };
}

/**
 * Retrieves read-only US equity trade prints. The API key is only ever used
 * server-side and is never included in a returned URL or response payload.
 */
export async function getMassiveTrades(
  query: MassiveTradesQuery,
): Promise<MassiveTradesResponse> {
  const apiKey = process.env.MASSIVE_API_KEY;
  if (!apiKey) {
    throw new MassiveApiError("Massive market data is not configured.", 503);
  }

  const url = new URL(`/v3/trades/${encodeURIComponent(query.ticker)}`, MASSIVE_API_BASE_URL);
  url.searchParams.set("order", query.order);
  url.searchParams.set("limit", String(query.limit));
  url.searchParams.set("sort", "timestamp");
  if (query.timestamp) url.searchParams.set("timestamp", query.timestamp);
  if (query.cursor) url.searchParams.set("cursor", query.cursor);
  url.searchParams.set("apiKey", apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
  } catch {
    throw new MassiveApiError("Massive market data is temporarily unavailable.", 502);
  }

  if (response.status === 401 || response.status === 403) {
    throw new MassiveApiError("Massive rejected the API credentials or plan access.", 502);
  }
  if (response.status === 429) {
    throw new MassiveApiError("Massive rate limit reached. Retry later.", 503);
  }
  if (response.status === 404 || response.status === 400) {
    throw new MassiveApiError("Massive could not find data for the requested ticker or query.", 404);
  }
  if (!response.ok) {
    throw new MassiveApiError("Massive returned an upstream error.", 502);
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    throw new MassiveApiError("Massive returned an invalid response.", 502);
  }

  const body = payload as Record<string, unknown>;
  if (!Array.isArray(body.results) || !body.results.every(isTrade)) {
    throw new MassiveApiError("Massive returned an unexpected trades response.", 502);
  }

  let nextCursor: string | null = null;
  if (typeof body.next_url === "string") {
    try {
      const nextUrl = new URL(body.next_url);
      if (nextUrl.origin === MASSIVE_API_BASE_URL) {
        nextCursor = nextUrl.searchParams.get("cursor");
      }
    } catch {
      // Ignore malformed pagination URLs; never return upstream URLs to clients.
    }
  }

  return {
    ticker: query.ticker,
    results: body.results,
    nextCursor,
    requestId: typeof body.request_id === "string" ? body.request_id : null,
    status: typeof body.status === "string" ? body.status : "OK",
  };
}
