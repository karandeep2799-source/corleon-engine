import { timingSafeEqual } from 'node:crypto';

export type DynatraceMetricPayload = {
  result?: Array<{ data?: Array<{ values?: Array<number | null> }> }>;
};
export type DynatraceEntityPayload = {
  totalCount?: number;
  entities?: Array<{ displayName?: string; lastSeenTms?: number }>;
};

export function isValidDynatraceAccessToken(expected: string | undefined, supplied: string | null) {
  if (!expected || !supplied) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export function parseDynatraceEnvironmentUrl(value: string): URL {
  const parsed = new URL(value);
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('Dynatrace environment URL must be HTTPS and contain no credentials, query or fragment.');
  }
  parsed.pathname = parsed.pathname.replace(/\/+$/, '').replace(/\/api$/i, '') || '/';
  return parsed;
}

export function dynatraceApiUrl(baseUrl: URL, apiPath: string) {
  const basePath = baseUrl.pathname.replace(/\/+$/, '');
  const path = apiPath.startsWith('/') ? apiPath : '/' + apiPath;
  return new URL(basePath + path, baseUrl.origin);
}

export function latestMetricValue(payload: DynatraceMetricPayload): number | null {
  const values = payload.result?.flatMap((r) => r.data ?? []).flatMap((s) => s.values ?? []) ?? [];
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (typeof values[i] === 'number' && Number.isFinite(values[i])) return values[i] as number;
  }
  return null;
}

export function summarizeDynatraceEntities(payload: DynatraceEntityPayload) {
  return {
    count: typeof payload.totalCount === 'number' ? payload.totalCount : null,
    items: (payload.entities ?? []).slice(0, 20).map((entity) => ({
      name: entity.displayName ?? 'Unnamed entity',
      lastSeen: typeof entity.lastSeenTms === 'number' ? new Date(entity.lastSeenTms).toISOString() : null,
    })),
  };
}
