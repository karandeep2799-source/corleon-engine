import { describe, expect, it } from 'vitest';
import { calculatePaperFill } from './paper-engine';
import { isQuoteStale, validateMarketQuote } from './market-data';

describe('calculatePaperFill', () => {
  it('calculates a one-token INR buy using integer paise and an exact fee', () => {
    expect(calculatePaperFill({
      side: 'BUY',
      pricePaise: '100000',
      quantityAtoms: '100000000',
      feeBps: 25,
    })).toMatchObject({
      notionalPaise: '100000',
      feePaise: '250',
      cashDeltaPaise: '-100250',
      currency: 'INR',
      simulated: true,
    });
  });

  it('calculates sell proceeds after fees', () => {
    expect(calculatePaperFill({
      side: 'SELL',
      pricePaise: '100000',
      quantityAtoms: '100000000',
      feeBps: 25,
    }).cashDeltaPaise).toBe('99750');
  });

  it('rounds fractional paise half up without floating point arithmetic', () => {
    expect(calculatePaperFill({
      side: 'BUY',
      pricePaise: '1',
      quantityAtoms: '50000000',
      feeBps: 0,
    }).notionalPaise).toBe('1');
  });

  it('rejects invalid amounts and fee rates', () => {
    expect(() => calculatePaperFill({
      side: 'BUY', pricePaise: '0', quantityAtoms: '100000000', feeBps: 0,
    })).toThrow();
    expect(() => calculatePaperFill({
      side: 'BUY', pricePaise: '100', quantityAtoms: '1.5', feeBps: 0,
    })).toThrow();
    expect(() => calculatePaperFill({
      side: 'BUY', pricePaise: '100', quantityAtoms: '100000000', feeBps: 10001,
    })).toThrow();
  });
});

describe('market data validation', () => {
  const quote = {
    symbol: 'BTC',
    price: '9500000.25',
    currency: 'INR' as const,
    source: 'licensed-provider',
    observedAt: '2026-12-26T10:00:00.000Z',
    receivedAt: '2026-12-26T10:00:01.000Z',
  };

  it('accepts a valid quote and rejects invalid prices', () => {
    expect(validateMarketQuote(quote)).toEqual(quote);
    expect(() => validateMarketQuote({ ...quote, price: 'NaN' })).toThrow();
  });

  it('marks quotes stale based on provider observation time', () => {
    expect(isQuoteStale(quote, Date.parse('2026-12-26T10:02:00.000Z'))).toBe(true);
    expect(isQuoteStale(quote, Date.parse('2026-12-26T10:00:30.000Z'))).toBe(false);
  });
});
