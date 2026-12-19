const MASSIVE_API_BASE_URL = "https://api.massive.com";

export const MASSIVE_ASSET_CLASSES = ["stocks", "options", "crypto", "fx", "futures"] as const;
export const MASSIVE_LOCALES = ["us", "global"] as const;

export type MassiveAssetClass = (typeof MASSIVE_ASSET_CLASSES)[number];
export type MassiveLocale = (typeof MASSIVE_LOCALES)[number];

export type MassiveExchange = {
  id: number;
  acronym?: string;
  asset_class: MassiveAssetClass;
  locale: MassiveLocale;
  mic?: string;
  name: string;
  operating_mic?: string;
  participant_id?: string;
  type: "exchange" | "TRF" | "SIP";
  url?: string;
};

export type MassiveExchangesQuery = {
  assetClass?: MassiveAssetClass;
  locale?: MassiveLocale;
};

export type MassiveExchangesResponse = {
  count: number;
  requestId: string | null;
  results: MassiveExchange[];
  status: string;
};

export class MassiveExchangesError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "MassiveExchangesError";
  }
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function isExchange(value: unknown): value is MassiveExchange {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const exchange = value as Record<string, unknown>;
  return (
    Number.isSafeInteger(exchange.id) &&
    typeof exchange.name === "string" &&
    exchange.name.length > 0 &&
    typeof exchange.asset_class === "string" &&
    (MASSIVE_ASSET_CLASSES as readonly string[]).includes(exchange.asset_class) &&
    typeof exchange.locale === "string" &&
    (MASSIVE_LOCALES as readonly string[]).includes(exchange.locale) &&
    ["exchange", "TRF", "SIP"].includes(String(exchange.type)) &&
    isOptionalString(exchange.acronym) &&
    isOptionalString(exchange.mic) &&
    isOptionalString(exchange.operating_mic) &&
    isOptionalString(exchange.participant_id) &&
    (exchange.url === undefined ||
      (typeof exchange.url === "string" && isSafeHttpUrl(exchange.url)))
  );
}

function isSafeHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function validateMassiveExchangesQuery(input: {
  assetClass?: string | null;
  locale?: string | null;
}): MassiveExchangesQuery {
  const assetClass = input.assetClass?.trim().toLowerCase() || undefined;
  if (assetClass && !(MASSIVE_ASSET_CLASSES as readonly string[]).includes(assetClass)) {
    throw new MassiveExchangesError("asset_class must be stocks, options, crypto, fx or futures.", 400);
  }

  const locale = input.locale?.trim().toLowerCase() || undefined;
  if (locale && !(MASSIVE_LOCALES as readonly string[]).includes(locale)) {
    throw new MassiveExchangesError("locale must be us or global.", 400);
  }

  return {
    assetClass: assetClass as MassiveAssetClass | undefined,
    locale: locale as MassiveLocale | undefined,
  };
}

/** Retrieves exchange reference data. Credentials and provider URLs never leave the server. */
export async function getMassiveExchanges(
  query: MassiveExchangesQuery = {},
): Promise<MassiveExchangesResponse> {
  const apiKey = process.env.MASSIVE_API_KEY;
  if (!apiKey) {
    throw new MassiveExchangesError("Massive market data is not configured.", 503);
  }

  const url = new URL("/v3/reference/exchanges", MASSIVE_API_BASE_URL);
  if (query.assetClass) url.searchParams.set("asset_class", query.assetClass);
  if (query.locale) url.searchParams.set("locale", query.locale);
  url.searchParams.set("apiKey", apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
      next: { revalidate: 3_600 },
    });
  } catch {
    throw new MassiveExchangesError("Massive exchange reference data is temporarily unavailable.", 502);
  }

  if (response.status === 401 || response.status === 403) {
    throw new MassiveExchangesError("Massive rejected the API credentials or plan access.", 502);
  }
  if (response.status === 429) {
    throw new MassiveExchangesError("Massive rate limit reached. Retry later.", 503);
  }
  if (response.status === 400) {
    throw new MassiveExchangesError("Massive rejected the exchange reference query.", 400);
  }
  if (!response.ok) {
    throw new MassiveExchangesError("Massive returned an upstream error.", 502);
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new MassiveExchangesError("Massive returned an invalid response.", 502);
  }

  const body = payload as Record<string, unknown>;
  const rawResults = body.results === undefined ? [] : body.results;
  if (!Array.isArray(rawResults) || !rawResults.every(isExchange)) {
    throw new MassiveExchangesError("Massive returned an unexpected exchanges response.", 502);
  }

  const count =
    typeof body.count === "number" && Number.isSafeInteger(body.count) && body.count >= 0
      ? body.count
      : rawResults.length;

  return {
    count,
    requestId: typeof body.request_id === "string" ? body.request_id : null,
    results: rawResults,
    status: typeof body.status === "string" ? body.status : "OK",
  };
}
