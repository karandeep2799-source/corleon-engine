/**
 * Licensed market-data boundary.
 *
 * No provider is bundled or silently selected. A concrete adapter must only be
 * enabled after commercial licensing, attribution, caching and redistribution
 * rights have been reviewed.
 */
export type MarketQuote = {
  symbol: string;
  price: string;
  currency: 'INR' | 'USD';
  source: string;
  observedAt: string;
  receivedAt: string;
};

export interface MarketDataProvider {
  readonly name: string;
  getQuote(symbol: string, quoteCurrency: 'INR' | 'USD'): Promise<MarketQuote>;
}

export class MarketDataUnavailableError extends Error {
  constructor(message = 'No licensed market-data provider is configured.') {
    super(message);
    this.name = 'MarketDataUnavailableError';
  }
}

export const unconfiguredMarketDataProvider: MarketDataProvider = {
  name: 'unconfigured',
  async getQuote(): Promise<MarketQuote> {
    throw new MarketDataUnavailableError();
  },
};

const SYMBOL_PATTERN = /^[A-Z0-9]{2,20}$/;
const PRICE_PATTERN = /^(0|[1-9]\d*)(\.\d{1,12})?$/;

export function validateMarketQuote(input: MarketQuote): MarketQuote {
  if (!SYMBOL_PATTERN.test(input.symbol)) {
    throw new TypeError('Invalid market symbol.');
  }
  if (!PRICE_PATTERN.test(input.price) || Number(input.price) <= 0 || !Number.isFinite(Number(input.price))) {
    throw new TypeError('Quote price must be a positive decimal string.');
  }
  if (input.currency !== 'INR' && input.currency !== 'USD') {
    throw new TypeError('Unsupported quote currency.');
  }
  if (!input.source.trim()) {
    throw new TypeError('Quote source is required.');
  }
  for (const timestamp of [input.observedAt, input.receivedAt]) {
    if (!Number.isFinite(Date.parse(timestamp))) {
      throw new TypeError('Quote timestamps must be valid ISO-compatible dates.');
    }
  }
  return input;
}

export function isQuoteStale(quote: MarketQuote, now = Date.now(), maxAgeMs = 60_000): boolean {
  if (!Number.isFinite(maxAgeMs) || maxAgeMs < 0) {
    throw new RangeError('maxAgeMs must be a non-negative finite number.');
  }
  const observedAt = Date.parse(quote.observedAt);
  return !Number.isFinite(observedAt) || now - observedAt > maxAgeMs || observedAt > now + 30_000;
}
