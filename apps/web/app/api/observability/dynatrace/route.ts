import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type MetricResponse = {
  result?: Array<{ data?: Array<{ values?: Array<number | null> }> }>;
};

type Entity = {
  entityId?: string;
  displayName?: string;
  firstSeenTms?: number;
  lastSeenTms?: number;
};

type EntityResponse = {
  totalCount?: number;
  entities?: Entity[];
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

function summarizeEntities(payload: EntityResponse) {
  return {
    count: typeof payload.totalCount === 'number' ? payload.totalCount : null,
    items: (payload.entities ?? []).slice(0, 20).map((entity) => ({
      id: entity.entityId ?? null,
      name: entity.displayName ?? entity.entityId ?? 'Unnamed entity',
      lastSeen: typeof entity.lastSeenTms === 'number' ? new Date(entity.lastSeenTms).toISOString() : null,
    })),
  };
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

  const apiUrl = (path: string) => new URL(`${baseUrl.pathname.replace(/\/$/, '')}${path}`, baseUrl.origin);
  const headers = { Authorization: `Api-Token ${token}`, Accept: 'application/json' };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const entityUrl = (type: string) => {
      const query = new URLSearchParams({
        entitySelector: `type(${type})`,
        pageSize: '100',
        from: 'now-15m',
      });
      return apiUrl(`/api/v2/entities?${query.toString()}`);
    };
    const metricUrl = (selector: string) => {
      const query = new URLSearchParams({
        metricSelector: selector,
        from: 'now-15m',
        resolution: 'Inf',
      });
      return apiUrl(`/api/v2/metrics/query?${query.toString()}`);
    };

    const requests = await Promise.all([
      fetch(entityUrl('HOST'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(metricUrl('builtin:host.cpu.usage:splitBy():avg'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(metricUrl('builtin:host.mem.usage:splitBy():avg'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(entityUrl('KUBERNETES_CLUSTER'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(entityUrl('KUBERNETES_NODE'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(entityUrl('KUBERNETES_NAMESPACE'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(entityUrl('KUBERNETES_SERVICE'), { headers, signal: controller.signal, cache: 'no-store' }),
      fetch(entityUrl('CLOUD_APPLICATION'), { headers, signal: controller.signal, cache: 'no-store' }),
    ]);

    const [hostsResponse, cpuResponse, memoryResponse, clustersResponse, nodesResponse, namespacesResponse, servicesResponse, workloadsResponse] = requests;

    if (requests.some((response) => response.status === 401 || response.status === 403)) {
      return NextResponse.json({
        status: 'authorization_error',
        provider: 'dynatrace',
        message: 'Dynatrace rejected the token. Verify its environment and read scopes.',
        requiredScopes: ['entities.read', 'metrics.read'],
        checkedAt: new Date().toISOString(),
      }, { status: 502 });
    }

    if (!hostsResponse.ok || !cpuResponse.ok || !memoryResponse.ok) {
      return NextResponse.json({
        status: 'provider_error',
        provider: 'dynatrace',
        message: 'Dynatrace could not return the requested host and metric data.',
        providerStatus: [hostsResponse.status, cpuResponse.status, memoryResponse.status],
        checkedAt: new Date().toISOString(),
      }, { status: 502 });
    }

    const [hosts, cpu, memory] = await Promise.all([
      hostsResponse.json() as Promise<EntityResponse>,
      cpuResponse.json() as Promise<MetricResponse>,
      memoryResponse.json() as Promise<MetricResponse>,
    ]);

    const inventoryResponses = [
      clustersResponse, nodesResponse, namespacesResponse, servicesResponse, workloadsResponse,
    ];
    const inventoryPayloads = await Promise.all(inventoryResponses.map(async (response) => {
      if (!response.ok) return null;
      return response.json() as Promise<EntityResponse>;
    }));

    const [clusters, nodes, namespaces, services, workloads] = inventoryPayloads;
    const inventory = {
      status: inventoryPayloads.every(Boolean) ? 'available' : 'partial',
      clusters: clusters ? summarizeEntities(clusters) : { count: null, items: [] },
      nodes: nodes ? summarizeEntities(nodes) : { count: null, items: [] },
      namespaces: namespaces ? summarizeEntities(namespaces) : { count: null, items: [] },
      services: services ? summarizeEntities(services) : { count: null, items: [] },
      workloads: workloads ? summarizeEntities(workloads) : { count: null, items: [] },
    };

    return NextResponse.json({
      status: 'connected',
      provider: 'dynatrace',
      hostCount: typeof hosts.totalCount === 'number' ? hosts.totalCount : null,
      metrics: {
        hostCpuUsage: latestValue(cpu),
        hostMemoryUsage: latestValue(memory),
      },
      kubernetes: inventory,
      window: 'last 15 minutes',
      checkedAt: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    return NextResponse.json({
      status: timedOut ? 'timeout' : 'connection_error',
      provider: 'dynatrace',
      message: timedOut ? 'Dynatrace did not respond within 12 seconds.' : 'Unable to connect to Dynatrace.',
      checkedAt: new Date().toISOString(),
    }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
