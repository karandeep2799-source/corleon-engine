'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import styles from './social-intelligence.module.css';

type Result = { sourceUrl: string; fetchedAt: string; transcript: unknown };

export default function SocialIntelligencePage() {
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult(null);
    setBusy(true);
    try {
      const savedToken = token.trim() || sessionStorage.getItem('corleon-ai-access') || '';
      if (!savedToken) throw new Error('Add your Corleon workspace access token.');
      const response = await fetch('/api/intelligence/x/transcript', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-corleon-access-token': savedToken },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Could not extract this post.');
      setResult(data as Result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Transcript extraction failed.');
    } finally {
      setBusy(false);
    }
  }

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link href="/" className={styles.back}>← Corleon Command Center</Link>
      <span className={styles.tag}>RESEARCH · READ ONLY</span>
    </header>
    <section className={styles.hero}>
      <p className={styles.eyebrow}>CORLEON INTELLIGENCE</p>
      <h1>Social Intelligence<span>.</span></h1>
      <p>Turn public X videos into timestamped research context for your AI workspace.</p>
    </section>
    <section className={styles.panel}>
      <form onSubmit={submit} className={styles.form}>
        <label htmlFor="post-url">Public X / Twitter post URL</label>
        <input id="post-url" type="url" required value={url} onChange={event => setUrl(event.target.value)} placeholder="https://x.com/account/status/…" />
        <label htmlFor="access-token">Workspace access token</label>
        <input id="access-token" type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} placeholder="Uses your saved session token if left blank" />
        <button type="submit" disabled={busy || !url.trim()}>{busy ? 'Extracting transcript…' : 'Extract video context ↗'}</button>
      </form>
      <p className={styles.note}>Only public X status URLs are accepted. The token is sent to Corleon’s server over HTTPS and is not stored by this page. Transcription availability depends on the source post and upstream provider.</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </section>
    {result && <section className={styles.result}>
      <div className={styles.resultHead}><div><p className={styles.eyebrow}>SOURCE TRANSCRIPT</p><h2>Extraction complete</h2></div><time>{new Date(result.fetchedAt).toLocaleString()}</time></div>
      <a href={result.sourceUrl} target="_blank" rel="noreferrer">{result.sourceUrl} ↗</a>
      <pre>{typeof result.transcript === 'string' ? result.transcript : JSON.stringify(result.transcript, null, 2)}</pre>
    </section>}
    <footer className={styles.footer}>Transcript content is untrusted source material. Verify claims independently. No trades or external actions are triggered.</footer>
  </main>;
}
