import { describe, expect, it } from 'vitest';
import { isValidTradeDate, MASSIVE_DATASETS } from './massive-flat-files';

describe('Massive flat-file metadata', () => {
  it('exposes the four documented US stock datasets', () => {
    expect(Object.keys(MASSIVE_DATASETS)).toEqual(['day_aggs', 'minute_aggs', 'trades', 'quotes']);
  });

  it('accepts real ISO trade dates', () => {
    expect(isValidTradeDate('2026-12-15')).toBe(true);
  });

  it('rejects malformed and impossible dates', () => {
    expect(isValidTradeDate('15-12-2026')).toBe(false);
    expect(isValidTradeDate('2026-02-30')).toBe(false);
    expect(isValidTradeDate('')).toBe(false);
  });
});
