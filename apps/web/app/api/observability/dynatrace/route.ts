import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type MetricResponse = {
  result?: Array<{ data?: Array<{ values?: Array<number | null> }> }>;
};

function latestValue(payload: MetricResponse): number | null {
  const values = payload.result?.flatMap((result) => result.data ?? [])
    .flatMap((series) => series.values ?? []) ?? [];
  for (let index = values.length - 1; index >= 0; index -= 1) {
    const value = values[index];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

export async function GET() {
  const rawBaseUrl = process.env.DYNATRACE_ENVIRONMENT_URL;
  const token = process.env.DYNATRACE_API_TOKEN;

  if (!rawBaseUrl || !token) {
    return NextResponse.json({
      status: 'not_configured',
      provider: 'dynatrace',
      message: 'Add DYNATRACE_ENVIRONMENT_URL and DYNATRACE_API_TOKEN to the server environment.',
      requiredScopes: ['entities.read', 'metrics.read'],
      checkedAt: new Date().toISOString(),
    }, { status: 503 });
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(rawBaseUrl);
    if (baseUrl.protocol !== 'https:' || baseUrl.username || baseUrl.password) {
      throw new Error('Invalid provider URL');
    }
  } catch {
    return NextResponse.json({
      status: 'configuration_error',
      provider: 'dynatrace',
      message: 'DYNATRACE_ENVIRONMENT_URL must be a valid HTTPS environment URL.',
      checkedAt: new Date().toISOString(),
    }, { status: 500 });
  }

  const apiUrl = (path: string) => new URL(`${baseUrl.pathname.replace(/\\/$/, '')}${path}`, baseUrl.origin);
  const headers = { Authorization: `Api-Token ${token}`, Accept: 'application/json' };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const [entitiesResponse, cpuResponse, memoryResponse] = await Promise.all([
      fetch(apiUrl('/api/v2/entities?entitySelector=type(HOST)&pageSize=1&from=now-15m'), {
        headers, signal: controller.signal, cache: 'no-store',
      }),
      fetch(apiUrl('/api/v2/metrics/query?metricSelector=builtin%3Ahost.cpu.usage%3AsplitBy()%3Aavg&from=now-15m&resolution=Inf'), {
        headers, signal: controller.signal, cache: 'no-store',
      }),
      fetch(apiUrl('/api/v2/metrics/query?metricSelector=builtin%3Ahost.mem.usage%3AsplitBy()%3Aavg&from=now-15m&resolution=Inf'), {
        headers, signal: controller.signal, cache: 'no-store',
      }),
    ]);

    if ([entitiesResponse, cpuResponse, memoryResponse].some((response) => response.status === 401 || response.status === 403)) {
      return NextResponse.json({
        status: 'authorization_error',
        provider: 'dynatrace',
        message: 'Dynatrace rejected the token. Verify its environment and read scopes.',
        requiredScopes: ['entities.read', 'metrics.read'],
        checkedAt: new Date().toISOString(),
      }, { status: 502 });
    }

    if (!entitiesResponse.ok || !cpuResponse.ok || !memoryResponse.ok) {
      return NextResponse.json({
        status: 'provider_error',
        provider: 'dynatrace',
        message: 'Dynatrace could not return the requested host and metric data.',
        providerStatus: [entitiesResponse.status, cpuResponse.status, memoryResponse.status],
        checkedAt: new Date().toISOString(),
      }, { status: 502 });
    }

    const [entities, cpu, memory] = await Promise.all([
      entitiesResponse.json() as Promise<{ totalCount?: number }>,
      cpuResponse.json() as Promise<MetricResponse>,
      memoryResponse.json() as Promise<MetricResponse>,
    ]);

    return NextResponse.json({
      status: 'connected',
      provider: 'dynatrace',
      hostCount: typeof entities.totalCount === 'number' ? entities.totalCount : null,
      metrics: {
        hostCpuUsage: latestValue(cpu),
        hostMemoryUsage: latestValue(memory),
      },
      window: 'last 15 minutes',
      checkedAt: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    return NextResponse.json({
      status: timedOut ? 'timeout' : 'connection_error',
      provider: 'dynatrace',
      message: timedOut ? 'Dynatrace did not respond within 8 seconds.' : 'Unable to connect to Dynatrace.',
      checkedAt: new Date().toISOString(),
    }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
