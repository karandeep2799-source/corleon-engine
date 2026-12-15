'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import './dynatrace.css';

type InventoryEntity = { id: string | null; name: string; lastSeen: string | null };
type InventoryGroup = { count: number | null; items: InventoryEntity[] };
type Snapshot = {
  status: string;
  provider: string;
  message?: string;
  requiredScopes?: string[];
  hostCount?: number | null;
  metrics?: { hostCpuUsage: number | null; hostMemoryUsage: number | null };
  kubernetes?: {
    status: string;
    clusters: InventoryGroup;
    nodes: InventoryGroup;
    namespaces: InventoryGroup;
    services: InventoryGroup;
    workloads: InventoryGroup;
  };
  window?: string;
  checkedAt?: string;
};

function formatMetric(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : `${value.toFixed(1)}%`;
}

function InventoryCard({ label, group }: { label: string; group?: InventoryGroup }) {
  return (
    <article className="dynatrace-card">
      <span>{label}</span>
      <strong>{group?.count ?? '—'}</strong>
      <small>{group ? 'Entities reported by Dynatrace' : 'Waiting for Kubernetes telemetry'}</small>
    </article>
  );
}

export default function DynatraceObservabilityPage() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/observability/dynatrace', { cache: 'no-store' });
      const payload = (await response.json()) as Snapshot;
      setSnapshot(payload);
      if (!response.ok) setError(payload.message ?? 'Provider request failed.');
    } catch {
      setError('Could not load the Dynatrace connection status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const connected = snapshot?.status === 'connected';
  const inventory = snapshot?.kubernetes;

  return (
    <main className="dynatrace-shell">
      <header className="dynatrace-nav">
        <Link href="/" className="dynatrace-brand">← Corleon Engine</Link>
        <span className="dynatrace-product">OBSERVABILITY INTELLIGENCE</span>
      </header>

      <section className="dynatrace-hero">
        <div>
          <p className="dynatrace-eyebrow">INTEGRATIONS / KUBERNETES</p>
          <h1>Infrastructure, in focus.</h1>
          <p className="dynatrace-lede">A governed observability surface for Dynatrace host telemetry and Kubernetes cluster inventory, nodes, namespaces, services and workloads.</p>
        </div>
        <button className="dynatrace-refresh" onClick={() => void refresh()} disabled={loading}>{loading ? 'Checking…' : 'Refresh data ↻'}</button>
      </section>

      <section className="dynatrace-connection">
        <div className="dynatrace-connection-copy">
          <span className={connected ? 'dynatrace-dot connected' : 'dynatrace-dot'} />
          <div><strong>{connected ? 'Dynatrace connected' : snapshot?.status === 'not_configured' ? 'Connection not configured' : loading ? 'Checking connection' : 'Connection needs attention'}</strong><p>{snapshot?.message ?? (connected ? 'Live read-only telemetry is available.' : 'Configure a server-side token to begin collecting telemetry.')}</p></div>
        </div>
        <span className="dynatrace-status">{snapshot?.status?.replaceAll('_', ' ').toUpperCase() ?? 'LOADING'}</span>
      </section>

      {error && <p className="dynatrace-error" role="alert">{error}</p>}

      <p className="dynatrace-eyebrow dynatrace-section-label">INFRASTRUCTURE TELEMETRY</p>
      <section className="dynatrace-metrics">
        <article className="dynatrace-card"><span>HOSTS DETECTED</span><strong>{snapshot?.hostCount ?? '—'}</strong><small>Dynatrace entity inventory</small></article>
        <article className="dynatrace-card"><span>HOST CPU USAGE</span><strong>{formatMetric(snapshot?.metrics?.hostCpuUsage)}</strong><small>Latest available aggregate · {snapshot?.window ?? '15-minute window'}</small></article>
        <article className="dynatrace-card"><span>HOST MEMORY USAGE</span><strong>{formatMetric(snapshot?.metrics?.hostMemoryUsage)}</strong><small>Latest available aggregate · {snapshot?.window ?? '15-minute window'}</small></article>
      </section>

      <div className="dynatrace-inventory-heading">
        <div><p className="dynatrace-eyebrow">KUBERNETES INVENTORY</p><h2>Cluster topology</h2></div>
        <span className="dynatrace-status">{inventory?.status?.toUpperCase() ?? 'AWAITING TELEMETRY'}</span>
      </div>
      <section className="dynatrace-metrics dynatrace-inventory">
        <InventoryCard label="CLUSTERS" group={inventory?.clusters} />
        <InventoryCard label="NODES" group={inventory?.nodes} />
        <InventoryCard label="NAMESPACES" group={inventory?.namespaces} />
        <InventoryCard label="SERVICES" group={inventory?.services} />
        <InventoryCard label="WORKLOADS" group={inventory?.workloads} />
      </section>

      <section className="dynatrace-lower">
        <article className="dynatrace-panel">
          <p className="dynatrace-eyebrow">ENTITY DISCOVERY</p>
          <h2>Recently reported clusters</h2>
          {inventory?.clusters.items.length ? (
            <ul>{inventory.clusters.items.slice(0, 10).map((entity) => <li key={entity.id ?? entity.name}><b>{entity.name}</b><span>{entity.lastSeen ? `Last seen ${new Date(entity.lastSeen).toLocaleString()}` : 'No last-seen timestamp supplied'}</span></li>)}</ul>
          ) : <p className="dynatrace-empty">No cluster entities returned yet. Install the Dynatrace Operator and enable Kubernetes monitoring to populate this inventory.</p>}
        </article>
        <article className="dynatrace-panel dynatrace-setup">
          <p className="dynatrace-eyebrow">SECURE SETUP</p>
          <h2>Connect your environment</h2>
          <p>Set these variables in the Vercel Preview environment. Never expose the API token to browser code or commit it to Git.</p>
          <code>DYNATRACE_ENVIRONMENT_URL</code>
          <code>DYNATRACE_API_TOKEN</code>
          <p className="dynatrace-hint">Use a dedicated read-only token with <b>entities.read</b> and <b>metrics.read</b> scopes.</p>
          <p className="dynatrace-updated">{snapshot?.checkedAt ? `Last checked ${new Date(snapshot.checkedAt).toLocaleString()}` : 'Waiting for first connection check'}</p>
        </article>
      </section>
      <footer className="dynatrace-footer">Read-only integration · No cluster changes · No automated remediation</footer>
    </main>
  );
}
