'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';

type CrawlResult = {
  requestedUrl: string;
  pages: Array<{ url: string; title: string | null; description: string | null; headings: string[]; wordCount: number }>;
  skipped: Array<{ url: string; reason: string }>;
};

export default function WebsiteIntelligencePage() {
  const [url, setUrl] = useState('https://www.intellgus.com/');
  const [token, setToken] = useState('');
  const [maxPages, setMaxPages] = useState(20);
  const [result, setResult] = useState<CrawlResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(''); setResult(null);
    try {
      const response = await fetch('/api/website-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ url, maxPages, maxDepth: 3 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Crawl failed.');
      setResult(data as CrawlResult);
    } catch (e) { setError(e instanceof Error ? e.message : 'Crawl failed.'); }
    finally { setBusy(false); }
  }

  return <main className="shell">
    <nav className="nav"><Link href="/">Corleon Engine</Link><span>Website Intelligence</span></nav>
    <section className="hero">
      <p className="eyebrow">DISCOVERY · EXTRACTION · KNOWLEDGE</p>
      <h1>Website Intelligence</h1>
      <p className="lede">Discover public pages and extract structured content from any permitted website. Intellgus is preloaded as the first source.</p>
    </section>
    <section className="status">
      <form onSubmit={submit} className="crawl-form">
        <label>Website URL<input type="url" required value={url} onChange={(e) => setUrl(e.target.value)} /></label>
        <label>Server access token<input type="password" required value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" /></label>
        <label>Maximum pages<input type="number" min={1} max={100} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} /></label>
        <button type="submit" disabled={busy}>{busy ? 'Fetching website…' : 'Start crawl'}</button>
        <p>Read-only public pages. Same-host crawling only. robots.txt is respected. The token is sent only with this request and is not saved by this page.</p>
      </form>
    </section>
    {error && <section className="status" role="alert"><h2>Crawl failed</h2><p>{error}</p></section>}
    {result && <section className="status" aria-live="polite">
      <p className="eyebrow">CRAWL RESULTS</p><h2>{result.pages.length} pages extracted</h2><p>{result.requestedUrl}</p>
      <div className="grid">{result.pages.map((page) => <article className="card" key={page.url}>
        <h3>{page.title || page.url}</h3><p>{page.description || 'No description found.'}</p>
        <p>{page.wordCount} words · {page.headings.length} headings</p><a href={page.url} target="_blank" rel="noreferrer">Open source page</a>
      </article>)}</div>
      {result.skipped.length > 0 && <details><summary>{result.skipped.length} skipped URLs</summary><ul>{result.skipped.map((item) => <li key={item.url}>{item.url}: {item.reason}</li>)}</ul></details>}
    </section>}
  </main>;
}
