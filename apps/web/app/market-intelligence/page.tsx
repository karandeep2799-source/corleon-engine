'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Dataset = 'day_aggs' | 'minute_aggs' | 'trades' | 'quotes';
type FileEntry = { key: string; size: number; lastModified: string };
type Status = { configured: boolean; endpoint: string; bucket: string; datasets: { id: Dataset; prefix: string }[] };

const labels: Record<Dataset, { title: string; detail: string; cadence: string }> = {
  day_aggs: { title: 'Daily aggregates', detail: 'Daily OHLCV bars across U.S. equities.', cadence: '1 file / trade date' },
  minute_aggs: { title: 'Minute aggregates', detail: 'One-minute OHLCV bars for quantitative research.', cadence: '1 file / trade date' },
  trades: { title: 'Trades', detail: 'Tick-level executions with high-resolution timestamps.', cadence: '1 file / trade date' },
  quotes: { title: 'Quotes', detail: 'Top-of-book bid/ask quotes and displayed sizes.', cadence: '1 file / trade date' },
};

function yesterdayUtc() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

export default function MarketIntelligencePage() {
  const [token, setToken] = useState('');
  const [dataset, setDataset] = useState<Dataset>('day_aggs');
  const [date, setDate] = useState(yesterdayUtc);
  const [status, setStatus] = useState<Status | null>(null);
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const savedToken = sessionStorage.getItem('corleon-ai-access');
      if (savedToken) setToken(savedToken);
    }, 0);
    fetch('/api/market-data/status', { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Unable to load integration status.')))
      .then(setStatus)
      .catch(() => setError('Could not load integration status.'));
    return () => window.clearTimeout(timeout);
  }, []);

  async function inspectFiles(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSearched(false);
    try {
      const response = await fetch(`/api/market-data/files?dataset=${dataset}&date=${date}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Unable to inspect files.');
      setFiles(result.files ?? []);
      setSearched(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unexpected error.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="mi-shell">
    <header className="mi-top"><Link href="/" className="mi-brand"><span>Ｃ</span> CORLEON ENGINE</Link><span className="mi-breadcrumb">DATA INTELLIGENCE / HISTORICAL MARKETS</span><span className="mi-mode">READ ONLY · PAPER RESEARCH</span></header>
    <section className="mi-hero">
      <p className="mi-eyebrow">MARKET INTELLIGENCE / DATA LAKE</p>
      <h1>Historical markets,<br/><em>without the noise.</em></h1>
      <p className="mi-lede">Explore Massive’s U.S. equity flat files for historical research, market microstructure analysis and reproducible backtests.</p>
      <div className="mi-stats"><div><small>DATA PROVIDER</small><b>Massive · S3</b></div><div><small>DATASETS</small><b>04 available types</b></div><div><small>EXECUTION</small><b>Disabled · read only</b></div></div>
    </section>

    <section className="mi-section">
      <div className="mi-section-title"><div><p className="mi-eyebrow">01 / COVERAGE</p><h2>Historical data catalog</h2></div><span className={status?.configured ? 'mi-pill mi-good' : 'mi-pill'}>{status?.configured ? 'S3 CONNECTED' : 'CREDENTIALS REQUIRED'}</span></div>
      <div className="mi-grid">{(Object.keys(labels) as Dataset[]).map((id, index) => <article className={dataset === id ? 'mi-card mi-selected' : 'mi-card'} key={id}>
        <div className="mi-card-top"><span className="mi-index">0{index + 1}</span><span className="mi-type">{id.replace('_', ' ').toUpperCase()}</span></div>
        <h3>{labels[id].title}</h3><p>{labels[id].detail}</p><div className="mi-card-foot"><span>{labels[id].cadence}</span><button type="button" onClick={() => setDataset(id)}>{dataset === id ? 'Selected ✓' : 'Inspect dataset →'}</button></div>
      </article>)}</div>
    </section>

    <section className="mi-section mi-explorer">
      <div className="mi-section-title"><div><p className="mi-eyebrow">02 / FILE EXPLORER</p><h2>Inspect a trade date</h2></div><span className="mi-subtle">CSV · GZIP · S3 COMPATIBLE</span></div>
      <form className="mi-form" onSubmit={inspectFiles}>
        <label>DATASET<select value={dataset} onChange={(event) => setDataset(event.target.value as Dataset)}>{Object.entries(labels).map(([id, item]) => <option key={id} value={id}>{item.title}</option>)}</select></label>
        <label>TRADE DATE<input type="date" value={date} onChange={(event) => setDate(event.target.value)} required/></label>
        <label className="mi-token">CORLEON ACCESS TOKEN<input type="password" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Uses the token saved in this browser session" autoComplete="off"/></label>
        <button className="mi-submit" type="submit" disabled={loading || !token}>{loading ? 'Checking…' : 'Inspect files ↗'}</button>
      </form>
      {error && <p className="mi-error" role="alert">{error}</p>}
      {searched && <div className="mi-results"><div className="mi-result-heading"><b>{files.length ? 'Files found' : 'No file found for this trade date'}</b><span>{files.length} OBJECTS</span></div>{files.map((file) => <div className="mi-file" key={file.key}><span className="mi-file-icon">CSV</span><span className="mi-file-name"><b>{file.key.split('/').pop()}</b><small>{file.key}</small></span><span>{formatBytes(file.size)}</span><span>{file.lastModified ? new Date(file.lastModified).toLocaleString() : '—'}</span></div>)}{!files.length && <p className="mi-empty">Files are usually finalized by approximately 11:00 AM Eastern Time on the following day. Check the trade date and your Massive plan access.</p>}</div>}
      <p className="mi-hint">The access token is kept in this tab only and sent to Corleon’s protected server route. Massive S3 credentials never reach the browser.</p>
    </section>

    <section className="mi-notes"><div><p className="mi-eyebrow">03 / RESEARCH GUARDRAILS</p><h2>Trust the data.<br/><em>Respect its limits.</em></h2></div><ul><li>Flat-file prices and volumes are unadjusted for splits and dividends.</li><li>All dataset timestamps are Unix UTC; convert explicitly to U.S. Eastern Time for session analysis.</li><li>Access depends on your Massive subscription and exchange-data licensing terms.</li><li>Historical ingestion and analytics only. Live execution and customer redistribution are not enabled.</li></ul></section>
    <footer className="mi-footer"><span>CORLEON ENGINE · MARKET INTELLIGENCE</span><span>POWERED BY MASSIVE FLAT FILES</span><a href="https://massive.com/docs/flat-files/stocks/overview" target="_blank" rel="noreferrer">Provider documentation ↗</a></footer>
    <style jsx global>{`
      .mi-shell{min-height:100vh;background:#080b12;color:#edf0f8;font-family:Arial,sans-serif;padding:0 max(22px,calc((100vw - 1240px)/2));}
      .mi-top{height:74px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #ffffff17;gap:18px}
      .mi-brand{font-size:12px;letter-spacing:1.5px;color:#f4f5fa;text-decoration:none;font-weight:700}.mi-brand span{display:inline-grid;place-items:center;width:31px;height:31px;margin-right:9px;border-radius:9px;background:#9276fa;color:#fff;font-size:17px}
      .mi-breadcrumb,.mi-mode,.mi-eyebrow,.mi-stats small,.mi-card-top,.mi-subtle,.mi-form label,.mi-result-heading span,.mi-file>span:nth-last-child(-n+2),.mi-footer{font-size:9px;letter-spacing:1.5px;color:#8290a8}
      .mi-mode{border:1px solid #47cda344;color:#64d7b6;padding:8px 11px;border-radius:30px}
      .mi-hero{padding:76px 0 58px;border-bottom:1px solid #ffffff17}.mi-eyebrow{color:#a78eff;font-weight:700;margin:0 0 15px}.mi-hero h1{font-size:clamp(42px,7vw,78px);letter-spacing:-4px;line-height:.98;margin:0;font-weight:600}.mi-hero h1 em,.mi-notes h2 em{font-family:Georgia,serif;font-weight:400;color:#a891ff}.mi-lede{max-width:600px;color:#a4aec1;font-size:14px;line-height:1.8;margin:22px 0 35px}.mi-stats{display:flex;gap:55px;flex-wrap:wrap}.mi-stats div{display:grid;gap:8px}.mi-stats b{font-size:13px;font-weight:500}
      .mi-section{padding:45px 0 12px}.mi-section-title{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:19px}.mi-section-title h2,.mi-notes h2{font-size:25px;letter-spacing:-.8px;margin:0}.mi-pill{border:1px solid #e6b16a55;color:#e6b16a;padding:8px 11px;border-radius:30px;font-size:9px;letter-spacing:1px}.mi-good{color:#55d5b1;border-color:#55d5b155}
      .mi-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.mi-card{background:linear-gradient(145deg,#131b2a,#0e1420);border:1px solid #ffffff17;border-radius:13px;padding:19px;min-height:190px;display:flex;flex-direction:column}.mi-selected{border-color:#9276fa99;box-shadow:0 0 25px #9276fa12}.mi-card-top{display:flex;justify-content:space-between}.mi-index{color:#a78eff}.mi-type{font-size:8px}.mi-card h3{font-size:16px;margin:25px 0 8px}.mi-card p{font-size:11px;line-height:1.7;color:#929fb5;margin:0}.mi-card-foot{margin-top:auto;padding-top:19px;display:flex;align-items:center;justify-content:space-between;gap:8px}.mi-card-foot span{font-size:9px;color:#78859b}.mi-card-foot button{border:0;background:none;color:#b5a4ff;font-size:10px;white-space:nowrap}
      .mi-explorer{margin-top:18px;border-top:1px solid #ffffff17}.mi-form{display:grid;grid-template-columns:1fr 1fr 1.4fr auto;gap:12px;align-items:end;padding:21px;background:#101725;border:1px solid #ffffff17;border-radius:13px}.mi-form label{display:grid;gap:9px}.mi-form input,.mi-form select{width:100%;height:42px;padding:0 11px;border:1px solid #ffffff20;border-radius:8px;background:#0b111d;color:#e9edf7;font-size:12px;min-width:0}.mi-submit{height:42px;border:0;border-radius:8px;background:#8669ef;color:white;padding:0 17px;font-size:11px;font-weight:700}.mi-submit:disabled{opacity:.45;cursor:not-allowed}.mi-error{color:#ffb4b4;font-size:12px;margin:14px 0}.mi-results{margin-top:17px;border:1px solid #ffffff17;border-radius:12px;overflow:hidden}.mi-result-heading{display:flex;justify-content:space-between;padding:15px 17px;background:#141d2d;font-size:12px}.mi-file{display:grid;grid-template-columns:42px minmax(0,1fr) 80px 160px;gap:12px;align-items:center;padding:13px 17px;border-top:1px solid #ffffff12;font-size:10px;color:#9aa6bb}.mi-file-icon{width:33px;height:30px;border-radius:6px;background:#4ac8a21a;color:#65d6b6;display:grid;place-items:center;font-size:8px}.mi-file-name{min-width:0;display:grid;gap:5px}.mi-file-name b{font-size:11px;color:#e5eaf4}.mi-file-name small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#75829a}.mi-empty,.mi-hint{font-size:11px;color:#8794aa;line-height:1.7;padding:0 17px 15px}.mi-hint{padding:13px 0}.mi-notes{display:grid;grid-template-columns:1fr 1fr;gap:60px;padding:55px 0;border-top:1px solid #ffffff17;margin-top:30px}.mi-notes ul{padding-left:18px;margin:0;color:#9ba7bb;font-size:12px;line-height:2}.mi-notes li{padding:4px 0}.mi-footer{border-top:1px solid #ffffff17;padding:22px 0 30px;display:flex;justify-content:space-between;gap:15px;flex-wrap:wrap}.mi-footer a{color:#b29fff;text-decoration:none}
      @media(max-width:900px){.mi-grid{grid-template-columns:repeat(2,1fr)}.mi-form{grid-template-columns:1fr 1fr}.mi-token{grid-column:1/-1}.mi-notes{gap:25px}}
      @media(max-width:600px){.mi-shell{padding:0 17px}.mi-top{height:62px;flex-wrap:wrap}.mi-breadcrumb{display:none}.mi-mode{font-size:7px}.mi-hero{padding:55px 0 40px}.mi-hero h1{letter-spacing:-2px}.mi-stats{gap:23px}.mi-grid{grid-template-columns:1fr}.mi-card{min-height:160px}.mi-section-title{align-items:flex-start;flex-direction:column}.mi-form{grid-template-columns:1fr}.mi-token{grid-column:auto}.mi-file{grid-template-columns:35px minmax(0,1fr);}.mi-file>span:nth-last-child(-n+2){grid-column:2}.mi-notes{grid-template-columns:1fr;gap:22px}.mi-footer{flex-direction:column}}
    `}</style>
  </main>;
}
