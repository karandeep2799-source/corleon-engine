const MASSIVE_API_BASE_URL = "https://api.massive.com";

export type MassiveLastTrade = {
  ticker: string;
  price: number;
  tradeId?: string;
  size?: number;
  decimalSize?: string;
  exchange: number;
  conditions?: number[];
  correction?: number;
  participantTimestamp?: string;
  sipTimestamp: string;
  sequenceNumber: number;
  trfId?: number;
  trfTimestamp?: string;
  tape?: number;
};

export type MassiveLastTradeResponse = {
  ticker: string;
  trade: MassiveLastTrade | null;
  requestId: string | null;
  status: string;
};

export class MassiveLastTradeError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "MassiveLastTradeError";
  }
}

export function validateMassiveLastTradeTicker(input: string): string {
  const ticker = input.trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(ticker)) {
    throw new MassiveLastTradeError("Invalid US stock ticker.", 400);
  }
  return ticker;
}

function isOptionalInteger(value: unknown): boolean {
  return value === undefined || (typeof value === "number" && Number.isSafeInteger(value));
}

function isOptionalNonNegativeNumber(value: unknown): boolean {
  return value === undefined || (typeof value === "number" && Number.isFinite(value) && value >= 0);
}

function isOptionalTimestamp(value: unknown): boolean {
  return value === undefined || (typeof value === "string" && /^\d{1,20}$/.test(value));
}

function normalizeTimestampFields(raw: string): string {
  // Massive timestamps are nanoseconds. Quote them before JSON.parse so the
  // JavaScript number parser cannot silently round 64-bit integer values.
  return raw.replace(/("(?:t|y|f)"\s*:\s*)(-?\d+)/g, '$1"$2"');
}

function parseLastTrade(value: unknown, ticker: string): MassiveLastTrade | null {
  if (value === null || value === undefined) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new MassiveLastTradeError("Massive returned an unexpected last-trade response.", 502);
  }

  const trade = value as Record<string, unknown>;
  const valid =
    trade.T === ticker &&
    typeof trade.p === "number" &&
    Number.isFinite(trade.p) &&
    trade.p >= 0 &&
    Number.isSafeInteger(trade.x) &&
    Number.isSafeInteger(trade.q) &&
    typeof trade.t === "string" &&
    /^\d{1,20}$/.test(trade.t) &&
    isOptionalTimestamp(trade.y) &&
    isOptionalTimestamp(trade.f) &&
    isOptionalNonNegativeNumber(trade.s) &&
    (trade.ds === undefined || (typeof trade.ds === "string" && /^\d+(\.\d+)?$/.test(trade.ds))) &&
    (trade.c === undefined || (Array.isArray(trade.c) && trade.c.every(Number.isSafeInteger))) &&
    isOptionalInteger(trade.e) &&
    isOptionalInteger(trade.r) &&
    (trade.i === undefined || typeof trade.i === "string") &&
    isOptionalInteger(trade.z);

  if (!valid) {
    throw new MassiveLastTradeError("Massive returned an invalid last-trade payload.", 502);
  }

  return {
    ticker,
    price: trade.p as number,
    tradeId: typeof trade.i === "string" ? trade.i : undefined,
    size: typeof trade.s === "number" ? trade.s : undefined,
    decimalSize: typeof trade.ds === "string" ? trade.ds : undefined,
    exchange: trade.x as number,
    conditions: Array.isArray(trade.c) ? trade.c as number[] : undefined,
    correction: typeof trade.e === "number" ? trade.e : undefined,
    participantTimestamp: typeof trade.y === "string" ? trade.y : undefined,
    sipTimestamp: trade.t,
    sequenceNumber: trade.q as number,
    trfId: typeof trade.r === "number" ? trade.r : undefined,
    trfTimestamp: typeof trade.f === "string" ? trade.f : undefined,
    tape: typeof trade.z === "number" ? trade.z : undefined,
  };
}

/**
 * Retrieves the latest available US equity trade. API credentials remain
 * server-side. Nanosecond timestamps are returned as decimal strings to
 * preserve their exact 64-bit integer values.
 */
export async function getMassiveLastTrade(
  inputTicker: string,
): Promise<MassiveLastTradeResponse> {
  const ticker = validateMassiveLastTradeTicker(inputTicker);
  const apiKey = process.env.MASSIVE_API_KEY;
  if (!apiKey) {
    throw new MassiveLastTradeError("Massive market data is not configured.", 503);
  }

  const url = new URL(
    `/v2/last/trade/${encodeURIComponent(ticker)}`,
    MASSIVE_API_BASE_URL,
  );
  url.searchParams.set("apiKey", apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
  } catch {
    throw new MassiveLastTradeError("Massive market data is temporarily unavailable.", 502);
  }

  if (response.status === 401 || response.status === 403) {
    throw new MassiveLastTradeError("Massive rejected the API credentials or plan access.", 502);
  }
  if (response.status === 429) {
    throw new MassiveLastTradeError("Massive rate limit reached. Retry later.", 503);
  }
  if (response.status === 404 || response.status === 400) {
    throw new MassiveLastTradeError("Massive could not find data for the requested ticker.", 404);
  }
  if (!response.ok) {
    throw new MassiveLastTradeError("Massive returned an upstream error.", 502);
  }

  const rawBody = await response.text().catch(() => "");
  let payload: unknown;
  try {
    payload = JSON.parse(normalizeTimestampFields(rawBody));
  } catch {
    throw new MassiveLastTradeError("Massive returned an invalid response.", 502);
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new MassiveLastTradeError("Massive returned an invalid response.", 502);
  }

  const body = payload as Record<string, unknown>;
  return {
    ticker,
    trade: parseLastTrade(body.results, ticker),
    requestId: typeof body.request_id === "string" ? body.request_id : null,
    status: typeof body.status === "string" ? body.status : "OK",
  };
}
