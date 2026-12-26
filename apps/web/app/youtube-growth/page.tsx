'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import './youtube-growth.css';

type Video = {
  id: string;
  title: string;
  description: string;
  thumbnail: string | null;
  publishedAt: string;
  views: number;
  likes: number | null;
  duration: string | null;
};
type ChannelData = {
  channel: {
    id: string;
    title: string;
    handle: string;
    description: string;
    url: string;
    thumbnail: string | null;
    publishedAt: string;
    country: string | null;
  };
  statistics: {
    subscribers: number | null;
    subscribersHidden: boolean;
    totalViews: number;
    videoCount: number;
  };
  recentVideos: Video[];
  source: 'youtube-data-api';
  fetchedAt: string;
};

const DEFAULT_HANDLE = '@RaghavMongaGaming';
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('en-IN');

function dateLabel(value: string) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}
function durationLabel(value: string | null) {
  if (!value) return '—';
  const match = value.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return value;
  const h = Number(match[1] || 0), m = Number(match[2] || 0), s = Number(match[3] || 0);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

export default function YouTubeGrowthPage() {
  const [handle, setHandle] = useState(DEFAULT_HANDLE);
  const [query, setQuery] = useState(DEFAULT_HANDLE);
  const [data, setData] = useState<ChannelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshed, setRefreshed] = useState('');

  const load = useCallback(async (value: string) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/youtube-growth?handle=${encodeURIComponent(value)}`, { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to load public channel data.');
      setData(payload as ChannelData);
      setHandle(value);
      setRefreshed(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      setData(null);
      setError(err instanceof Error ? err.message : 'Unable to load public channel data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(DEFAULT_HANDLE); }, [load]);

  const insights = useMemo(() => {
    if (!data) return [];
    const videos = data.recentVideos;
    const recentViews = videos.reduce((sum, video) => sum + video.views, 0);
    const averageViews = videos.length ? Math.round(recentViews / videos.length) : 0;
    const newest = videos[0];
    const oldest = videos[videos.length - 1];
    const daysBetween = newest && oldest ? Math.max(1, Math.round((Date.parse(newest.publishedAt) - Date.parse(oldest.publishedAt)) / 86400000)) : 0;
    const cadence = videos.length > 1 && daysBetween ? (daysBetween / (videos.length - 1)).toFixed(1) : null;
    return [
      { title: 'Recent upload reach', value: compact.format(recentViews), detail: `Views across the latest ${videos.length} public uploads` },
      { title: 'Average views', value: compact.format(averageViews), detail: 'Average per video in this sample' },
      { title: 'Upload rhythm', value: cadence ? `~${cadence} days` : 'Not enough data', detail: 'Average gap between sampled uploads' },
    ];
  }, [data]);

  return (
    <main className="yt-shell">
      <aside className="yt-sidebar">
        <Link href="/" className="yt-brand"><span className="yt-brand-mark">C</span><span>corleon<span className="yt-brand-dot">.</span><small>CREATOR INTELLIGENCE</small></span></Link>
        <div className="yt-workspace"><span className="yt-workspace-icon">▶</span><span><b>Creator workspace</b><small>Public channel intelligence</small></span></div>
        <p className="yt-nav-label">GROWTH STUDIO</p>
        <nav className="yt-nav"><a className="active" href="#overview">◫ <span>Overview</span></a><a href="#videos">▣ <span>Content library</span></a><a href="#insights">✳ <span>Growth insights</span></a><a href="#onboarding">◎ <span>Creator onboarding</span></a></nav>
        <div className="yt-sidebar-foot"><span className="yt-status-dot" /> Public data mode <small>Owner authorization not connected</small></div>
      </aside>

      <section className="yt-main">
        <header className="yt-topbar"><div><span>Corleon</span><b>/</b><strong>YouTube Growth Engine</strong></div><div className="yt-top-right"><span className="yt-mode">READ-ONLY MONITORING</span><Link href="/">← AI Command Center</Link></div></header>
        <div className="yt-content" id="overview">
          <section className="yt-hero">
            <div><p className="yt-eyebrow">CREATOR INTELLIGENCE · MULTI-CHANNEL</p><h1>Grow with <em>clarity.</em></h1><p className="yt-subtitle">Understand public channel performance, spot content patterns and turn observations into a smarter publishing plan.</p></div>
            <div className="yt-hero-orb"><span>▶</span><i /></div>
          </section>

          <form className="yt-search" onSubmit={event => { event.preventDefault(); void load(query.trim()); }}>
            <div className="yt-search-icon">⌕</div><label htmlFor="yt-handle">Monitor a public YouTube channel</label><input id="yt-handle" value={query} onChange={event => setQuery(event.target.value)} placeholder="@channelhandle" maxLength={100} /><button type="submit" disabled={loading || !query.trim()}>{loading ? 'Loading…' : 'Analyze channel ↗'}</button>
          </form>

          {error && <div className="yt-error" role="alert"><b>Channel data unavailable</b><span>{error}</span></div>}
          {loading && <div className="yt-loading"><span className="yt-spinner" /> Fetching public channel information…</div>}

          {data && !loading && <>
            <section className="yt-channel-card">
              <div className="yt-channel-identity">{data.channel.thumbnail ? <img src={data.channel.thumbnail} alt="" /> : <span className="yt-avatar-fallback">▶</span>}<div><p className="yt-eyebrow">MONITORED CHANNEL</p><h2>{data.channel.title}</h2><a href={data.channel.url} target="_blank" rel="noreferrer">{data.channel.handle} ↗</a></div></div>
              <div className="yt-channel-meta"><span><i /> Public channel</span><small>Updated {refreshed}</small></div>
              <p className="yt-description">{data.channel.description || 'No public channel description is available.'}</p>
            </section>

            <section className="yt-metrics">
              <article><span>Subscribers</span><strong>{data.statistics.subscribersHidden || data.statistics.subscribers === null ? 'Hidden' : compact.format(data.statistics.subscribers)}</strong><small>{data.statistics.subscribersHidden ? 'Not publicly displayed' : 'Public rounded figure'}</small></article>
              <article><span>Total channel views</span><strong>{compact.format(data.statistics.totalViews)}</strong><small>{number.format(data.statistics.totalViews)} public lifetime views</small></article>
              <article><span>Public videos</span><strong>{number.format(data.statistics.videoCount)}</strong><small>Videos visible to the public</small></article>
              <article><span>Latest uploads analyzed</span><strong>{data.recentVideos.length}</strong><small>Most recent public uploads</small></article>
            </section>

            <section className="yt-insight-section" id="insights">
              <div className="yt-section-heading"><div><p className="yt-eyebrow">SIGNALS, NOT GUESSES</p><h2>Channel snapshot</h2></div><span>Rules-based · Public sample</span></div>
              <div className="yt-insight-grid">{insights.map(item => <article key={item.title}><span>{item.title}</span><strong>{item.value}</strong><small>{item.detail}</small></article>)}</div>
              <div className="yt-note"><span>✳</span><p><b>What this means:</b> These are descriptive signals from public uploads, not predictions or private YouTube Analytics. Use them to decide what to investigate next—not as a guarantee of growth.</p></div>
            </section>

            <section className="yt-videos-section" id="videos">
              <div className="yt-section-heading"><div><p className="yt-eyebrow">CONTENT INTELLIGENCE</p><h2>Recent public uploads</h2></div><span>Newest first</span></div>
              {data.recentVideos.length ? <div className="yt-video-list">{data.recentVideos.map(video => <article className="yt-video" key={video.id}><a className="yt-thumbnail" href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">{video.thumbnail ? <img src={video.thumbnail} alt="" /> : <span>▶</span>}<small>{durationLabel(video.duration)}</small></a><div className="yt-video-info"><a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noreferrer">{video.title} ↗</a><p>{dateLabel(video.publishedAt)} · {compact.format(video.views)} views{video.likes !== null ? ` · ${compact.format(video.likes)} likes` : ''}</p><span>{video.description ? video.description.slice(0, 180) : 'No public description.'}{video.description.length > 180 ? '…' : ''}</span></div></article>)}</div> : <p className="yt-empty">No public uploads were returned for this channel.</p>}
            </section>
          </>}

          <section className="yt-onboarding" id="onboarding"><div><p className="yt-eyebrow">NEXT: CREATOR-OWNED WORKSPACE</p><h2>From monitoring to managed growth.</h2><p>Invite a creator to connect their own YouTube account. With their explicit authorization, Corleon can unlock private analytics and approved publishing workflows.</p></div><div className="yt-onboarding-points"><span>✓ Creator-controlled OAuth</span><span>✓ Private analytics with permission</span><span>✓ Approval-first scheduling</span><span>✓ No artificial engagement</span></div></section>
          <footer className="yt-footer"><span>Corleon YouTube Growth Engine</span><span>Public data only · No channel ownership implied</span><span>{data ? `Fetched ${dateLabel(data.fetchedAt)}` : 'Awaiting channel data'}</span></footer>
        </div>
      </section>
    </main>
  );
}
