import { describe, expect, it } from 'vitest';
import { dynatraceApiUrl, isValidDynatraceAccessToken, latestMetricValue, parseDynatraceEnvironmentUrl, summarizeDynatraceEntities } from '../src/lib/dynatrace-observability';

describe('Dynatrace observability helpers', () => {
  it('accepts HTTPS SaaS and Managed URLs', () => {
    expect(parseDynatraceEnvironmentUrl('https://abc.live.dynatrace.com').hostname).toBe('abc.live.dynatrace.com');
    expect(parseDynatraceEnvironmentUrl('https://managed.example.com/e/tenant').pathname).toBe('/e/tenant');
  });
  it('normalizes a trailing API path', () => {
    const base = parseDynatraceEnvironmentUrl('https://abc.live.dynatrace.com/api');
    expect(dynatraceApiUrl(base, '/api/v2/entities').toString()).toBe('https://abc.live.dynatrace.com/api/v2/entities');
  });
  it('rejects insecure and credential-bearing URLs', () => {
    expect(() => parseDynatraceEnvironmentUrl('http://abc.live.dynatrace.com')).toThrow();
    expect(() => parseDynatraceEnvironmentUrl('https://user:pass@example.com')).toThrow();
    expect(() => parseDynatraceEnvironmentUrl('https://example.com?token=secret')).toThrow();
  });
  it('checks workspace tokens safely', () => {
    expect(isValidDynatraceAccessToken('secret-token', 'secret-token')).toBe(true);
    expect(isValidDynatraceAccessToken('secret-token', 'wrong-token')).toBe(false);
    expect(isValidDynatraceAccessToken(undefined, 'secret-token')).toBe(false);
  });
  it('returns the latest finite metric value', () => {
    expect(latestMetricValue({ result: [{ data: [{ values: [2, null, 7] }, { values: [3] }] }] })).toBe(3);
    expect(latestMetricValue({ result: [{ data: [{ values: [null, Number.NaN] }] }] })).toBe(null);
  });
  it('summarizes entities without exposing provider IDs', () => {
    expect(summarizeDynatraceEntities({ totalCount: 1, entities: [{ displayName: 'cluster-a', lastSeenTms: 1700000000000 }] }))
      .toEqual({ count: 1, items: [{ name: 'cluster-a', lastSeen: '2023-11-14T22:13:20.000Z' }] });
  });
});
