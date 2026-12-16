'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import './dynatrace.css';

type Group = { count: number | null; items: Array<{ name: string; lastSeen: string | null }> };
type Snapshot = {
  status: string; message?: string; hostCount?: number | null;
  metrics?: { hostCpuUsage: number | null; hostMemoryUsage: number | null };
  kubernetes?: { status: string; clusters: Group; nodes: Group; namespaces: Group; services: Group; workloads: Group };
  window?: string; checkedAt?: string;
};
function metric(value: number | null | undefined) { return value == null ? '—' : value.toFixed(1) + '%'; }
function Card({ label, group }: { label: string; group?: Group }) {
  return <article className="dynatrace-card"><span>{label}</span><strong>{group?.count ?? '—'}</strong><small>{group ? 'Entities reported by Dynatrace' : 'Awaiting Kubernetes telemetry'}</small></article>;
}

export default function DynatraceObservabilityPage() {
  const [token, setToken] = useState('');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    if (!token.trim()) { setError('Enter your Corleon workspace access token.'); return; }
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/observability/dynatrace', { headers: { 'x-corleon-access-token': token.trim() }, cache: 'no-store' });
      const payload = await response.json() as Snapshot;
      setSnapshot(payload);
      if (!response.ok) setError(payload.message ?? 'Provider request failed.');
    } catch { setError('Could not load the Dynatrace connection status.'); }
    finally { setLoading(false); }
  }, [token]);
  const connected = snapshot?.status === 'connected';
  const inventory = snapshot?.kubernetes;
  return (
    <main className="dynatrace-shell">
      <header className="dynatrace-nav"><Link href="/" className="dynatrace-brand">← Corleon Engine</Link><span className="dynatrace-product">OBSERVABILITY INTELLIGENCE</span></header>
      <section className="dynatrace-hero">
        <div><p className="dynatrace-eyebrow">INTEGRATIONS / KUBERNETES</p><h1>Infrastructure, in focus.</h1><p className="dynatrace-lede">A governed observability surface for Dynatrace host telemetry and Kubernetes cluster inventory, nodes, namespaces, services and workloads.</p></div>
        <button className="dynatrace-refresh" onClick={() => void refresh()} disabled={loading}>{loading ? 'Checking…' : 'Refresh data ↻'}</button>
      </section>
      <section className="dynatrace-connection">
        <div className="dynatrace-connection-copy"><span className={connected ? 'dynatrace-dot connected' : 'dynatrace-dot'} /><div><strong>{connected ? 'Dynatrace connected' : snapshot?.status === 'not_configured' ? 'Connection not configured' : loading ? 'Checking connection' : 'Connection needs attention'}</strong><p>{snapshot?.message ?? (connected ? 'Live read-only telemetry is available.' : 'Authenticate to inspect the configured Dynatrace environment.')}</p></div></div>
        <span className="dynatrace-status">{snapshot?.status?.replaceAll('_', ' ').toUpperCase() ?? 'NOT CHECKED'}</span>
      </section>
      <section className="dynatrace-auth"><label htmlFor="corleon-token">CORLEON WORKSPACE ACCESS TOKEN</label><div className="dynatrace-token-row"><input id="corleon-token" type="password" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Enter your private workspace token" autoComplete="off" /><button onClick={() => void refresh()} disabled={loading || !token.trim()}>{loading ? 'Checking…' : 'Connect securely'}</button></div><small>Held in this page&apos;s memory only. Sent to Corleon&apos;s server, never saved to browser storage.</small></section>
      {error && <p className="dynatrace-error" role="alert">{error}</p>}
      <p className="dynatrace-eyebrow dynatrace-section-label">INFRASTRUCTURE TELEMETRY</p>
      <section className="dynatrace-metrics">
        <article className="dynatrace-card"><span>HOSTS DETECTED</span><strong>{snapshot?.hostCount ?? '—'}</strong><small>Dynatrace entity inventory</small></article>
        <article className="dynatrace-card"><span>HOST CPU USAGE</span><strong>{metric(snapshot?.metrics?.hostCpuUsage)}</strong><small>Latest aggregate · {snapshot?.window ?? '15-minute window'}</small></article>
        <article className="dynatrace-card"><span>HOST MEMORY USAGE</span><strong>{metric(snapshot?.metrics?.hostMemoryUsage)}</strong><small>Latest aggregate · {snapshot?.window ?? '15-minute window'}</small></article>
      </section>
      <div className="dynatrace-inventory-heading"><div><p className="dynatrace-eyebrow">KUBERNETES INVENTORY</p><h2>Cluster topology</h2></div><span className="dynatrace-status">{inventory?.status?.toUpperCase() ?? 'AWAITING TELEMETRY'}</span></div>
      <section className="dynatrace-metrics dynatrace-inventory"><Card label="CLUSTERS" group={inventory?.clusters} /><Card label="NODES" group={inventory?.nodes} /><Card label="NAMESPACES" group={inventory?.namespaces} /><Card label="SERVICES" group={inventory?.services} /><Card label="WORKLOADS" group={inventory?.workloads} /></section>
      <section className="dynatrace-lower">
        <article className="dynatrace-panel"><p className="dynatrace-eyebrow">ENTITY DISCOVERY</p><h2>Recently reported clusters</h2>{inventory?.clusters.items.length ? <ul>{inventory.clusters.items.map((item) => <li key={item.name}><b>{item.name}</b><span>{item.lastSeen ? 'Last seen ' + new Date(item.lastSeen).toLocaleString() : 'No last-seen timestamp supplied'}</span></li>)}</ul> : <p className="dynatrace-empty">No cluster entities returned yet. Install the Dynatrace Operator and enable Kubernetes monitoring to populate this inventory.</p>}</article>
        <article className="dynatrace-panel dynatrace-setup"><p className="dynatrace-eyebrow">SECURE SETUP</p><h2>Connect your environment</h2><p>Configure these variables in Vercel Preview first. Never expose the Dynatrace API token to browser code or source control.</p><code>DYNATRACE_ENVIRONMENT_URL</code><code>DYNATRACE_API_TOKEN</code><p className="dynatrace-hint">Use a dedicated read-only token with <b>entities.read</b> and <b>metrics.read</b> scopes.</p><p className="dynatrace-updated">{snapshot?.checkedAt ? 'Last checked ' + new Date(snapshot.checkedAt).toLocaleString() : 'Waiting for first connection check'}</p></article>
      </section>
      <footer className="dynatrace-footer">Read-only integration · No cluster changes · No automated remediation</footer>
    </main>
  );
}
