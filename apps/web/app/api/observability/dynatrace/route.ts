import { NextRequest, NextResponse } from 'next/server';
import {
  dynatraceApiUrl,
  isValidDynatraceAccessToken,
  latestMetricValue,
  parseDynatraceEnvironmentUrl,
  summarizeDynatraceEntities,
  type DynatraceEntityPayload,
  type DynatraceMetricPayload,
} from '../../../../src/lib/dynatrace-observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

const REQUIRED_SCOPES = ['entities.read', 'metrics.read'];
const INVENTORY_TYPES = ['KUBERNETES_CLUSTER', 'KUBERNETES_NODE', 'KUBERNETES_NAMESPACE', 'KUBERNETES_SERVICE', 'CLOUD_APPLICATION'] as const;

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'x-corleon-access-token' },
  });
}
function entityUrl(base: URL, type: string) {
  const query = new URLSearchParams({ entitySelector: 'type(' + type + ')', pageSize: '100', from: 'now-15m' });
  return dynatraceApiUrl(base, '/api/v2/entities?' + query.toString());
}
function metricUrl(base: URL, selector: string) {
  const query = new URLSearchParams({ metricSelector: selector, from: 'now-15m', resolution: 'Inf' });
  return dynatraceApiUrl(base, '/api/v2/metrics/query?' + query.toString());
}
async function json<T>(response: Response) {
  return response.json() as Promise<T>;
}

export async function GET(request: NextRequest) {
  if (!isValidDynatraceAccessToken(process.env.CORLEON_AI_ACCESS_TOKEN, request.headers.get('x-corleon-access-token'))) {
    return respond({ status: 'unauthorized', message: 'A valid Corleon workspace access token is required.' }, 401);
  }

  const rawUrl = process.env.DYNATRACE_ENVIRONMENT_URL;
  const apiToken = process.env.DYNATRACE_API_TOKEN;
  if (!rawUrl || !apiToken) {
    return respond({
      status: 'not_configured',
      provider: 'dynatrace',
      message: 'Configure DYNATRACE_ENVIRONMENT_URL and DYNATRACE_API_TOKEN in the server environment.',
      requiredScopes: REQUIRED_SCOPES,
      checkedAt: new Date().toISOString(),
    }, 503);
  }

  let base: URL;
  try {
    base = parseDynatraceEnvironmentUrl(rawUrl);
  } catch {
    return respond({ status: 'configuration_error', provider: 'dynatrace', message: 'DYNATRACE_ENVIRONMENT_URL must be a valid HTTPS environment URL.', checkedAt: new Date().toISOString() }, 500);
  }

  const headers = { Authorization: 'Api-Token ' + apiToken, Accept: 'application/json' };
  const signal = AbortSignal.timeout(15_000);
  try {
    const responses = await Promise.all([
      fetch(entityUrl(base, 'HOST'), { headers, signal, cache: 'no-store', redirect: 'error' }),
      fetch(metricUrl(base, 'builtin:host.cpu.usage:splitBy():avg'), { headers, signal, cache: 'no-store', redirect: 'error' }),
      fetch(metricUrl(base, 'builtin:host.mem.usage:splitBy():avg'), { headers, signal, cache: 'no-store', redirect: 'error' }),
      ...INVENTORY_TYPES.map((type) => fetch(entityUrl(base, type), { headers, signal, cache: 'no-store', redirect: 'error' })),
    ]);
    const [hostRes, cpuRes, memoryRes, ...inventoryRes] = responses;
    const critical = [hostRes, cpuRes, memoryRes];
    if (critical.some((r) => r.status === 401 || r.status === 403)) {
      return respond({ status: 'authorization_error', provider: 'dynatrace', message: 'Dynatrace rejected the API token. Verify its environment and read scopes.', requiredScopes: REQUIRED_SCOPES, checkedAt: new Date().toISOString() }, 502);
    }
    if (critical.some((r) => !r.ok)) {
      return respond({ status: 'provider_error', provider: 'dynatrace', message: 'Dynatrace could not return the required host and metric data.', providerStatus: critical.map((r) => r.status), checkedAt: new Date().toISOString() }, 502);
    }

    const [hosts, cpu, memory] = await Promise.all([
      json<DynatraceEntityPayload>(hostRes),
      json<DynatraceMetricPayload>(cpuRes),
      json<DynatraceMetricPayload>(memoryRes),
    ]);
    const inventoryPayloads = await Promise.all(inventoryRes.map(async (response) => {
      if (!response.ok) return null;
      try { return await json<DynatraceEntityPayload>(response); } catch { return null; }
    }));
    const groups = inventoryPayloads.map((payload) => payload ? summarizeDynatraceEntities(payload) : { count: null, items: [] });
    return respond({
      status: 'connected',
      provider: 'dynatrace',
      hostCount: typeof hosts.totalCount === 'number' ? hosts.totalCount : null,
      metrics: { hostCpuUsage: latestMetricValue(cpu), hostMemoryUsage: latestMetricValue(memory) },
      kubernetes: {
        status: inventoryPayloads.every(Boolean) ? 'available' : inventoryPayloads.some(Boolean) ? 'partial' : 'unavailable',
        clusters: groups[0], nodes: groups[1], namespaces: groups[2], services: groups[3], workloads: groups[4],
      },
      window: 'last 15 minutes',
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    const timeout = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return respond({ status: timeout ? 'timeout' : 'connection_error', provider: 'dynatrace', message: timeout ? 'Dynatrace did not respond within 15 seconds.' : 'Unable to connect to Dynatrace.', checkedAt: new Date().toISOString() }, 502);
  }
}
