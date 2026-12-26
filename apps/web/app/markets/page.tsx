'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from './markets.module.css';

type Region = 'US' | 'IN';
type Stock = {
  symbol: string; name: string; sector: string; exchange: string; price: number;
  change: number; changePercent: number; high: number; low: number; open: number;
  previousClose: number; currency: 'USD' | 'INR'; quoteTime: string;
};
type MarketStatus = { configured: boolean; provider: string | null; mode: string };
type ApiResult = { rows?: Stock[]; matched?: number; asOf?: string; source?: string; error?: string };
const sectors = ['Technology', 'Semiconductors', 'Financials', 'Consumer', 'Communication', 'Energy', 'Healthcare', 'Automotive', 'Industrials', 'Materials', 'Utilities'];

export default function MarketsPage() {
  const [region, setRegion] = useState<Region>('US');
  const [query, setQuery] = useState('');
  const [sector, setSector] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minChange, setMinChange] = useState('');
  const [maxChange, setMaxChange] = useState('');
  const [sort, setSort] = useState('change_desc');
  const [rows, setRows] = useState<Stock[]>([]);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [onlyWatchlist, setOnlyWatchlist] = useState(false);
  const [status, setStatus] = useState<MarketStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [asOf, setAsOf] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ region, sort });
    if (query.trim()) params.set('q', query.trim());
    if (sector) params.set('sector', sector);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minChange) params.set('minChange', minChange);
    if (maxChange) params.set('maxChange', maxChange);
    try {
      const response = await fetch('/api/markets/screener?' + params.toString(), { cache: 'no-store' });
      const data = await response.json() as ApiResult;
      if (!response.ok) throw new Error(data.error || 'Market data request failed.');
      setRows(Array.isArray(data.rows) ? data.rows : []);
      setAsOf(data.asOf || '');
    } catch (cause) {
      setRows([]);
      setError(cause instanceof Error ? cause.message : 'Market data request failed.');
    } finally {
      setLoading(false);
    }
  }, [region, query, sector, minPrice, maxPrice, minChange, maxChange, sort]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('corleon-market-watchlist');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setWatchlist(parsed.filter((item): item is string => typeof item === 'string').slice(0, 200));
      }
    } catch {
      // Storage can be unavailable in private or restricted browser contexts.
    }
    void fetch('/api/markets/status', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data: MarketStatus) => setStatus(data))
      .catch(() => setStatus({ configured: false, provider: null, mode: 'unavailable' }));
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 60_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const visibleRows = useMemo(
    () => onlyWatchlist ? rows.filter((row) => watchlist.includes(region + ':' + row.symbol)) : rows,
    [onlyWatchlist, region, rows, watchlist],
  );

  function toggleWatchlist(symbol: string) {
    const key = region + ':' + symbol;
    const next = watchlist.includes(key) ? watchlist.filter((item) => item !== key) : [...watchlist, key].slice(-200);
    setWatchlist(next);
    window.localStorage.setItem('corleon-market-watchlist', JSON.stringify(next));
  }

  function currency(value: number, code: 'USD' | 'INR') {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency', currency: code, maximumFractionDigits: 2,
    }).format(value);
  }

  function resetFilters() {
    setQuery(''); setSector(''); setMinPrice(''); setMaxPrice('');
    setMinChange(''); setMaxChange(''); setSort('change_desc'); setOnlyWatchlist(false);
  }

  return (
    <main className={styles.shell}>
      <header className={styles.topbar}>
        <a className={styles.brand} href="/"><span className={styles.brandMark}>C</span> CORLEON <span>INTELLIGENCE</span></a>
        <div className={styles.topActions}>
          <span className={styles.liveBadge}><i /> {status?.configured ? 'PROVIDER CONNECTED' : 'DATA SOURCE SETUP'}</span>
          <a href="/" className={styles.backLink}>← Command center</a>
        </div>
      </header>
      <section className={styles.content}>
        <div className={styles.heading}>
          <div>
            <p className={styles.eyebrow}>GLOBAL EQUITY DISCOVERY / SCREENER</p>
            <h1>Market intelligence<span>.</span></h1>
            <p className={styles.subtitle}>Find, compare and monitor listed companies across major US and Indian markets.</p>
          </div>
          <div className={styles.marketSwitch} role="group" aria-label="Market region">
            <button type="button" className={region === 'US' ? styles.selected : ''} onClick={() => setRegion('US')}>US Markets</button>
            <button type="button" className={region === 'IN' ? styles.selected : ''} onClick={() => setRegion('IN')}>India</button>
          </div>
        </div>
        <div className={styles.metrics}>
          <article><span>MARKET UNIVERSE</span><b>{region === 'US' ? 'NASDAQ / NYSE' : 'NSE'}</b><small>Curated large-cap starting universe</small></article>
          <article><span>LIVE QUOTES</span><b>{status?.configured ? 'Connected' : 'Not configured'}</b><small>{status?.provider || 'Finnhub provider'}</small></article>
          <article><span>RESULTS</span><b>{visibleRows.length.toLocaleString()}</b><small>{onlyWatchlist ? 'Saved watchlist matches' : 'Matching securities'}</small></article>
          <article><span>WATCHLIST</span><b>{watchlist.length}</b><small>Saved in this browser</small></article>
        </div>
        <section className={styles.filterPanel} aria-label="Stock screener filters">
          <div className={styles.filterTitle}>
            <div><p className={styles.eyebrow}>CUSTOM SCREENER</p><h2>Build your stock universe</h2></div>
            <button type="button" className={styles.textButton} onClick={resetFilters}>Reset filters</button>
          </div>
          <div className={styles.filters}>
            <label className={styles.searchField}>Search company or ticker<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. NVDA, Reliance" /></label>
            <label>Sector<select value={sector} onChange={(event) => setSector(event.target.value)}><option value="">All sectors</option>{sectors.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Min price<input inputMode="decimal" type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="0" /></label>
            <label>Max price<input inputMode="decimal" type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="No limit" /></label>
            <label>Min change %<input inputMode="decimal" type="number" min="-100" max="1000" value={minChange} onChange={(event) => setMinChange(event.target.value)} placeholder="-100" /></label>
            <label>Max change %<input inputMode="decimal" type="number" min="-100" max="1000" value={maxChange} onChange={(event) => setMaxChange(event.target.value)} placeholder="1000" /></label>
            <label>Sort by<select value={sort} onChange={(event) => setSort(event.target.value)}><option value="change_desc">Top gainers</option><option value="change_asc">Top losers</option><option value="price_desc">Highest price</option><option value="price_asc">Lowest price</option></select></label>
            <label className={styles.watchToggle}><input type="checkbox" checked={onlyWatchlist} onChange={(event) => setOnlyWatchlist(event.target.checked)} /> Watchlist only</label>
          </div>
          <div className={styles.filterFooter}>
            <span>Filters apply to the selected market. Quotes refresh every 60 seconds.</span>
            <button type="button" onClick={() => void load()} disabled={loading}>{loading ? 'Refreshing…' : 'Run screener ↗'}</button>
          </div>
        </section>
        <section className={styles.resultsPanel}>
          <div className={styles.resultsHeader}>
            <div><p className={styles.eyebrow}>SCREENER OUTPUT</p><h2>Stocks matching your criteria</h2></div>
            <div className={styles.sourceMeta}><span>{status?.provider || 'Finnhub'} · {status?.configured ? 'Live provider feed' : 'Awaiting API key'}</span>{asOf && <small>As of {new Date(asOf).toLocaleTimeString()}</small>}</div>
          </div>
          {error && <div className={styles.error} role="alert"><b>Market data unavailable</b><span>{error}</span>{!status?.configured && <small>Set FINNHUB_API_KEY on the server and redeploy. Provider credentials never enter the browser.</small>}</div>}
          {!error && rows.length === 0 && !loading && <div className={styles.empty}>No quotes are available for this market yet. Confirm your provider plan supports these symbols.</div>}
          <div className={styles.tableWrap}>
            <table>
              <thead><tr><th>Company</th><th>Exchange</th><th>Price</th><th>Change</th><th>Day range</th><th>Sector</th><th>Watch</th></tr></thead>
              <tbody>{visibleRows.map((row) => {
                const saved = watchlist.includes(region + ':' + row.symbol);
                return <tr key={row.symbol}>
                  <td><div className={styles.company}><b>{row.symbol.replace('.NS', '')}</b><span>{row.name}</span><small>{new Date(row.quoteTime).toLocaleTimeString()}</small></div></td>
                  <td>{row.exchange}</td>
                  <td className={styles.price}>{currency(row.price, row.currency)}</td>
                  <td><span className={row.changePercent >= 0 ? styles.positive : styles.negative}>{row.changePercent >= 0 ? '+' : ''}{row.changePercent.toFixed(2)}%</span><small className={styles.changeValue}>{row.change >= 0 ? '+' : ''}{currency(row.change, row.currency)}</small></td>
                  <td><span>{currency(row.low, row.currency)}</span><small className={styles.changeValue}>– {currency(row.high, row.currency)}</small></td>
                  <td><span className={styles.sector}>{row.sector}</span></td>
                  <td><button type="button" className={saved ? styles.saved : styles.saveButton} onClick={() => toggleWatchlist(row.symbol)} aria-label={(saved ? 'Remove ' : 'Add ') + row.symbol + (saved ? ' from watchlist' : ' to watchlist')}>{saved ? '★' : '☆'}</button></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className={styles.resultsFooter}><span>{visibleRows.length} displayed · {rows.length} returned by provider filters</span><span>Source: {status?.provider || 'Finnhub'} · Quote timestamps shown by provider</span></div>
        </section>
        <p className={styles.disclaimer}>Research and screening only. Market data availability, exchange coverage and delay depend on your provider subscription. This page does not place orders or provide investment advice.</p>
      </section>
    </main>
  );
}
