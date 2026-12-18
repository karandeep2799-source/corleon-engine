"use client";

import { useEffect, useState } from "react";

type ActivityEvent = {
  id: string;
  capability: string;
  model: string | null;
  status: string;
  latencyMs: number | null;
  createdAt: string;
  conversationId: string | null;
};
type ActivityData = {
  summary: { total: number; successful: number; failed: number };
  events: ActivityEvent[];
};

export default function ActivityPanel({ authenticated }: { authenticated: boolean }) {
  const [data, setData] = useState<ActivityData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authenticated) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetch("/api/ai/activity", { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || "Activity could not be loaded.");
          setData(payload as ActivityData);
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Activity could not be loaded.");
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [authenticated]);

  if (!authenticated) return <section className="activity-page"><p className="eyebrow">WORKSPACE OBSERVABILITY</p><h1>Activity<span className="accent">.</span></h1><p className="intro">Sign in to review your private AI request history.</p><a className="text-action" href="/login">Sign in to Corleon →</a></section>;

  return <section className="activity-page">
    <p className="eyebrow">WORKSPACE OBSERVABILITY</p>
    <h1>Your activity<span className="accent">.</span></h1>
    <p className="intro">A private record of AI requests made from your account.</p>
    {error && <div className="error-banner" role="alert">{error}</div>}
    <div className="activity-summary">
      <article className="panel"><small>Total requests</small><strong>{data?.summary.total ?? "—"}</strong></article>
      <article className="panel"><small>Successful</small><strong>{data?.summary.successful ?? "—"}</strong></article>
      <article className="panel"><small>Failed</small><strong>{data?.summary.failed ?? "—"}</strong></article>
    </div>
    <div className="panel activity-table">
      <div className="panel-heading"><div><p className="eyebrow">LATEST EVENTS</p><h3>Request history</h3></div><button className="subtle-button" onClick={()=>{setData(null);setError("");setLoading(true);fetch("/api/ai/activity",{cache:"no-store"}).then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Activity could not be loaded.");setData(payload as ActivityData)}).catch(cause=>setError(cause instanceof Error?cause.message:"Activity could not be loaded.")).finally(()=>setLoading(false))}}>Refresh ↻</button></div>
      {loading&&!data?<p className="muted-copy">Loading activity…</p>:data?.events.length?<div className="activity-list">{data.events.map(event=><article className="activity-row" key={event.id}><span className={"activity-status "+(event.status==="success"?"success":"failed")}/><div><b>{event.capability}</b><small>{event.model || "Model unavailable"} · {event.latencyMs===null?"Latency unavailable":event.latencyMs+" ms"}</small></div><time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time><span className={"state-label "+(event.status==="success"?"ready":"")}>{event.status==="success"?"Success":"Failed"}</span></article>)}</div>:<p className="muted-copy">No AI requests have been recorded yet.</p>}
    </div>
  </section>;
}
