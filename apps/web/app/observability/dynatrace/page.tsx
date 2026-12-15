'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import './dynatrace.css';

type Snapshot = {
  status: string;
  provider: string;
  message?: string;
  requiredScopes?: string[];
  hostCount?: number | null;
  metrics?: { hostCpuUsage: number | null; hostMemoryUsage: number | null };
  window?: string;
  checkedAt?: string;
};

function formatMetric(value: number | null | undefined) {
  return value === null || value === undefined ? '—' : `${value.toFixed(1)}%`;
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
      if (!response.ok && payload.status === 'provider_error') setError(payload.message ?? 'Provider request failed.');
    } catch {
      setError('Could not load the Dynatrace connection status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const connected = snapshot?.status === 'connected';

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
          <p className="dynatrace-lede">A governed observability surface for Dynatrace host telemetry, ready to expand into Kubernetes workloads, services, traces and incident intelligence.</p>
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

      <section className="dynatrace-metrics">
        <article className="dynatrace-card"><span>HOSTS DETECTED</span><strong>{snapshot?.hostCount ?? '—'}</strong><small>Dynatrace entity inventory</small></article>
        <article className="dynatrace-card"><span>HOST CPU USAGE</span><strong>{formatMetric(snapshot?.metrics?.hostCpuUsage)}</strong><small>Latest available aggregate · {snapshot?.window ?? '15-minute window'}</small></article>
        <article className="dynatrace-card"><span>HOST MEMORY USAGE</span><strong>{formatMetric(snapshot?.metrics?.hostMemoryUsage)}</strong><small>Latest available aggregate · {snapshot?.window ?? '15-minute window'}</small></article>
      </section>

      <section className="dynatrace-lower">
        <article className="dynatrace-panel">
          <p className="dynatrace-eyebrow">KUBERNETES ROADMAP</p>
          <h2>From cluster signals to operational intelligence.</h2>
          <ul><li><b>Cluster inventory</b><span>Clusters, nodes, namespaces and workloads</span></li><li><b>Service health</b><span>Deployments, pods, restarts and resource pressure</span></li><li><b>Telemetry pipeline</b><span>Metrics, logs and distributed traces via OpenTelemetry</span></li><li><b>Incident intelligence</b><span>Correlated alerts, anomaly context and human-approved actions</span></li></ul>
        </article>
        <article className="dynatrace-panel dynatrace-setup">
          <p className="dynatrace-eyebrow">SECURE SETUP</p>
          <h2>Connect your environment</h2>
          <p>Set these variables in the Vercel project environment. Never expose the API token to browser code or commit it to Git.</p>
          <code>DYNATRACE_ENVIRONMENT_URL</code>
          <code>DYNATRACE_API_TOKEN</code>
          <p className="dynatrace-hint">Token scopes required: <b>entities.read</b> and <b>metrics.read</b>. Use a dedicated read-only token.</p>
          <p className="dynatrace-updated">{snapshot?.checkedAt ? `Last checked ${new Date(snapshot.checkedAt).toLocaleString()}` : 'Waiting for first connection check'}</p>
        </article>
      </section>
      <footer className="dynatrace-footer">Read-only integration · No cluster changes · No automated remediation</footer>
    </main>
  );
}
