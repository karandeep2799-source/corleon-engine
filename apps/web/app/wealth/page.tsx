'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from './wealth.module.css';

type Currency = 'INR' | 'USD';
type Quote = { symbol: string; name: string; price: number; change: number | null; changePercent: number | null; volume: number | null; currency: Currency; source: string; asOf: string | null };
type Holding = { id: string; symbol: string; shares: number; averageCost: number; currency: Currency };
type Tab = 'overview' | 'screener' | 'portfolio' | 'research' | 'risk';
const STORAGE_KEY = 'corleon.wealth.holdings.v1';
const starterUniverse = ['RELIANCE.NS', 'TCS.NS', 'HDFCBANK.NS', 'INFY.NS', 'AAPL', 'MSFT', 'NVDA', 'VOO'];

function currencyFor(symbol: string): Currency {
  return symbol.endsWith('.NS') || symbol.endsWith('.BO') ? 'INR' : 'USD';
}
function money(value: number, currency: Currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
}
function number(value: number | null | undefined) {
  return value == null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
}

export default function WealthIntelligencePage() {
  const [tab, setTab] = useState<Tab>('overview');
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [symbol, setSymbol] = useState('');
  const [shares, setShares] = useState('1');
  const [averageCost, setAverageCost] = useState('');
  const [query, setQuery] = useState('');
  const [screenSymbol, setScreenSymbol] = useState('RELIANCE.NS');
  const [notice, setNotice] = useState('');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setHoldings(parsed.filter((item) => item && typeof item.symbol === 'string' && Number.isFinite(item.shares) && Number.isFinite(item.averageCost)));
      }
    } catch { setNotice('Saved portfolio data could not be read. Your browser storage may be unavailable.'); }
    finally { setHydrated(true); }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(holdings)); }
    catch { setNotice('Browser storage is full. Export or remove positions before adding more.'); }
  }, [holdings, hydrated]);

  const loadQuote = useCallback(async (rawSymbol: string) => {
    const normalized = rawSymbol.trim().toUpperCase();
    if (!/^[A-Z0-9.^=_-]{1,24}$/.test(normalized)) {
      setErrors((current) => ({ ...current, [normalized || 'search']: 'Enter a valid ticker symbol.' }));
      return;
    }
    setLoading((current) => ({ ...current, [normalized]: true }));
    setErrors((current) => { const next = { ...current }; delete next[normalized]; return next; });
    try {
      const response = await fetch('/api/wealth/quote?symbol=' + encodeURIComponent(normalized), { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Quote could not be loaded.');
      const quote = data.quote as Quote;
      if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) throw new Error('The data provider returned an invalid quote.');
      setQuotes((current) => ({ ...current, [normalized]: quote }));
    } catch (error) {
      setErrors((current) => ({ ...current, [normalized]: error instanceof Error ? error.message : 'Quote request failed.' }));
    } finally {
      setLoading((current) => ({ ...current, [normalized]: false }));
    }
  }, []);

  const portfolioRows = useMemo(() => holdings.map((holding) => {
    const quote = quotes[holding.symbol];
    const marketValue = quote ? quote.price * holding.shares : null;
    const costValue = holding.averageCost * holding.shares;
    return { ...holding, quote, marketValue, costValue, pnl: marketValue == null ? null : marketValue - costValue, pnlPercent: marketValue == null || costValue === 0 ? null : ((marketValue - costValue) / costValue) * 100 };
  }), [holdings, quotes]);

  const currencyTotals = useMemo(() => (['INR', 'USD'] as Currency[]).map((code) => {
    const rows = portfolioRows.filter((row) => row.currency === code && row.marketValue != null);
    return { currency: code, marketValue: rows.reduce((sum, row) => sum + (row.marketValue || 0), 0), costValue: rows.reduce((sum, row) => sum + row.costValue, 0), count: holdings.filter((item) => item.currency === code).length };
  }), [portfolioRows, holdings]);

  const concentration = useMemo(() => {
    return (['INR', 'USD'] as Currency[]).flatMap((code) => {
      const rows = portfolioRows.filter((row) => row.currency === code && row.marketValue != null);
      const total = rows.reduce((sum, row) => sum + (row.marketValue || 0), 0);
      return rows.map((row) => ({ symbol: row.symbol, currency: code, weight: total > 0 ? ((row.marketValue || 0) / total) * 100 : 0 }));
    }).sort((a, b) => b.weight - a.weight);
  }, [portfolioRows]);

  function addHolding(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = symbol.trim().toUpperCase();
    const quantity = Number(shares);
    const cost = Number(averageCost);
    if (!/^[A-Z0-9.^=_-]{1,24}$/.test(normalized) || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(cost) || cost < 0) {
      setNotice('Check the ticker, quantity and average cost. Quantity must be positive; cost cannot be negative.');
      return;
    }
    if (holdings.some((item) => item.symbol === normalized)) {
      setNotice('That ticker is already in your portfolio. Remove it first if you want to replace its position.');
      return;
    }
    const inferredCurrency = currencyFor(normalized);
    setHoldings((current) => [...current, { id: crypto.randomUUID(), symbol: normalized, shares: quantity, averageCost: cost, currency: inferredCurrency }]);
    setSymbol('');
    setShares('1');
    setAverageCost('');
    setNotice('Position saved in this browser. Load its quote to calculate current value.');
    void loadQuote(normalized);
  }

  function removeHolding(id: string) {
    setHoldings((current) => current.filter((item) => item.id !== id));
  }

  const nav: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' }, { id: 'screener', label: 'Stock screener' },
    { id: 'portfolio', label: 'Portfolio' }, { id: 'research', label: 'Research' }, { id: 'risk', label: 'Risk' },
  ];

  return <main className={styles.shell}>
    <header className={styles.header}>
      <a className={styles.brand} href="/">CORLEON<span>.</span><small>WEALTH INTELLIGENCE</small></a>
      <div className={styles.headerRight}><span className={styles.mode}><i /> RESEARCH MODE</span><a href="/">← Command center</a></div>
    </header>
    <div className={styles.container}>
      <section className={styles.hero}>
        <div><p className={styles.eyebrow}>GLOBAL MARKETS · RESEARCH · PORTFOLIO</p><h1>Wealth intelligence<span>.</span></h1><p className={styles.lead}>Discover companies, inspect market data and understand portfolio exposure from one workspace.</p></div>
        <div className={styles.heroMeta}><b>₹1,00,000</b><small>Initial planning capital · reference only</small><span>Moderate risk · 3–5 year horizon</span></div>
      </section>
      <nav className={styles.tabs} aria-label="Wealth intelligence sections">{nav.map((item) => <button key={item.id} className={tab === item.id ? styles.activeTab : ''} onClick={() => setTab(item.id)}>{item.label}</button>)}</nav>
      {notice && <div className={styles.notice} role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notice">×</button></div>}
      {tab === 'overview' && <>
        <section className={styles.metrics}>
          <article><small>TRACKED POSITIONS</small><strong>{holdings.length}</strong><span>Saved in this browser</span></article>
          <article><small>LIVE QUOTES LOADED</small><strong>{Object.keys(quotes).length}</strong><span>Provider-backed snapshots</span></article>
          <article><small>MARKET COVERAGE</small><strong>IN · US</strong><span>NSE/BSE symbols and US tickers</span></article>
          <article><small>EXECUTION STATUS</small><strong className={styles.safe}>Approval required</strong><span>No orders are sent from this workspace</span></article>
        </section>
        <div className={styles.columns}>
          <section className={styles.panel}>
            <div className={styles.sectionHead}><div><p className={styles.eyebrow}>YOUR UNIVERSE</p><h2>Starter watchlist</h2></div><button className={styles.textButton} onClick={() => setTab('screener')}>Open screener →</button></div>
            <div className={styles.watchlist}>{starterUniverse.map((item) => <div className={styles.watchRow} key={item}><div><b>{item}</b><small>{currencyFor(item) === 'INR' ? 'India · NSE/BSE' : 'United States'}</small></div>{quotes[item] ? <div className={styles.quoteValue}><b>{money(quotes[item].price, quotes[item].currency)}</b><small className={quotes[item].change != null && quotes[item].change < 0 ? styles.negative : styles.positive}>{quotes[item].changePercent == null ? 'Quote loaded' : (quotes[item].changePercent > 0 ? '+' : '') + quotes[item].changePercent.toFixed(2) + '%'}</small></div> : <button className={styles.smallButton} disabled={!!loading[item]} onClick={() => void loadQuote(item)}>{loading[item] ? 'Loading…' : 'Load quote'}</button>}</div>)}</div>
          </section>
          <section className={styles.panel}>
            <p className={styles.eyebrow}>DATA INTEGRITY</p><h2>Verified inputs only</h2>
            <p className={styles.copy}>Live quotes are requested from the configured server-side provider. When a provider is missing or a symbol is unsupported, Corleon shows the error instead of filling the screen with sample prices.</p>
            <div className={styles.sourceStatus}><i /> <span><b>Financial Modeling Prep</b><small>Server key required: FMP_API_KEY</small></span></div>
            <div className={styles.disclaimer}>Market data may be delayed and may require a paid licence. Check the provider's exchange coverage and redistribution terms before enabling external users.</div>
          </section>
        </div>
      </>}
      {tab === 'screener' && <section className={styles.panel}>
        <div className={styles.sectionHead}><div><p className={styles.eyebrow}>DISCOVERY WORKBENCH</p><h2>Stock quote screener</h2></div><span className={styles.badge}>Live provider lookup</span></div>
        <form className={styles.searchForm} onSubmit={(event) => { event.preventDefault(); void loadQuote(screenSymbol); }}><label htmlFor="screen-symbol">Ticker symbol</label><input id="screen-symbol" value={screenSymbol} onChange={(event) => setScreenSymbol(event.target.value)} placeholder="AAPL or RELIANCE.NS" maxLength={24}/><button className={styles.primaryButton} disabled={!!loading[screenSymbol.toUpperCase()]}> {loading[screenSymbol.toUpperCase()] ? 'Loading…' : 'Fetch quote'}</button></form>
        {errors[screenSymbol.toUpperCase()] && <p className={styles.error}>{errors[screenSymbol.toUpperCase()]}</p>}
        {quotes[screenSymbol.toUpperCase()] && <QuoteCard quote={quotes[screenSymbol.toUpperCase()]}/>}
        <div className={styles.sectionHead}><div><p className={styles.eyebrow}>QUICK FILTER</p><h2>Find in your tracked universe</h2></div></div>
        <input className={styles.filterInput} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter symbols by ticker…"/>
        <div className={styles.chips}>{starterUniverse.filter((item) => item.toLowerCase().includes(query.toLowerCase())).map((item) => <button key={item} onClick={() => { setScreenSymbol(item); void loadQuote(item); }}>{item}</button>)}</div>
        <p className={styles.copy}>This first release provides symbol discovery and verified quote retrieval. Fundamental, technical and valuation filters are deliberately not populated until their data feeds are connected.</p>
      </section>}
      {tab === 'portfolio' && <div className={styles.stack}>
        <section className={styles.panel}><div className={styles.sectionHead}><div><p className={styles.eyebrow}>POSITION REGISTER</p><h2>Build your portfolio</h2></div><span className={styles.badge}>Local workspace</span></div>
          <form className={styles.holdingForm} onSubmit={addHolding}>
            <label>Ticker<input value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="RELIANCE.NS" maxLength={24}/></label>
            <label>Quantity<input value={shares} onChange={(event) => setShares(event.target.value)} type="number" min="0.000001" step="any"/></label>
            <label>Average cost<input value={averageCost} onChange={(event) => setAverageCost(event.target.value)} type="number" min="0" step="any" placeholder="Purchase price"/></label>
            <button className={styles.primaryButton}>Add position</button>
          </form>
          <p className={styles.hint}>NSE/BSE tickers ending in .NS or .BO are treated as INR; other symbols are treated as USD. Positions are saved only in this browser and are not synced to a server.</p>
        </section>
        <section className={styles.metrics}>{currencyTotals.map((item) => <article key={item.currency}><small>{item.currency} MARKET VALUE</small><strong>{item.marketValue ? money(item.marketValue, item.currency) : '—'}</strong><span>{item.count} positions · excludes unquoted holdings</span></article>)}</section>
        <section className={styles.panel}><div className={styles.sectionHead}><div><p className={styles.eyebrow}>HOLDINGS</p><h2>Positions and performance</h2></div><button className={styles.textButton} onClick={() => holdings.forEach((item) => void loadQuote(item.symbol))}>Refresh all quotes ↻</button></div>
          {portfolioRows.length === 0 ? <p className={styles.empty}>No holdings yet. Add a position above to start tracking.</p> : <div className={styles.tableWrap}><table><thead><tr><th>Symbol</th><th>Quantity</th><th>Average cost</th><th>Last price</th><th>Market value</th><th>Unrealized P/L</th><th /></tr></thead><tbody>{portfolioRows.map((row) => <tr key={row.id}><td><b>{row.symbol}</b><small>{row.currency}</small></td><td>{number(row.shares)}</td><td>{money(row.averageCost, row.currency)}</td><td>{row.quote ? money(row.quote.price, row.currency) : <button className={styles.textButton} onClick={() => void loadQuote(row.symbol)}>Load quote</button>}</td><td>{row.marketValue == null ? '—' : money(row.marketValue, row.currency)}</td><td className={row.pnl == null ? '' : row.pnl >= 0 ? styles.positive : styles.negative}>{row.pnl == null ? '—' : money(row.pnl, row.currency) + ' (' + (row.pnlPercent || 0).toFixed(2) + '%)'}</td><td><button className={styles.removeButton} onClick={() => removeHolding(row.id)} aria-label={'Remove ' + row.symbol}>Remove</button></td></tr>)}</tbody></table></div>}
          {Object.entries(errors).filter(([key]) => holdings.some((item) => item.symbol === key)).map(([key, message]) => <p className={styles.error} key={key}>{key}: {message}</p>)}
        </section>
      </div>}
      {tab === 'research' && <section className={styles.panel}><p className={styles.eyebrow}>COMPANY INTELLIGENCE</p><h2>Research workspace</h2><p className={styles.copy}>Start with a symbol to retrieve its current quote. This foundation does not yet claim to provide financial statements, analyst estimates, filings, insider ownership or intrinsic value. Those require separately licensed and validated feeds.</p><div className={styles.searchForm}><label htmlFor="research-symbol">Company ticker</label><input id="research-symbol" value={screenSymbol} onChange={(event) => setScreenSymbol(event.target.value)} placeholder="MSFT"/><button className={styles.primaryButton} onClick={() => void loadQuote(screenSymbol)}>Research symbol</button></div>{quotes[screenSymbol.toUpperCase()] && <QuoteCard quote={quotes[screenSymbol.toUpperCase()]}/>}<div className={styles.researchGrid}>{['Business profile & segment mix','Financial statements & quality','DCF and relative valuation','Earnings, filings & ownership','News and catalyst timeline','AI investment thesis'].map((item) => <article key={item}><b>{item}</b><small>Feed integration pending · no values fabricated</small></article>)}</div></section>}
      {tab === 'risk' && <div className={styles.stack}><section className={styles.panel}><p className={styles.eyebrow}>PORTFOLIO RISK</p><h2>Concentration monitor</h2><p className={styles.copy}>Weights are calculated only within each currency group. INR and USD exposures are not combined because no FX conversion feed is configured.</p>{concentration.length === 0 ? <p className={styles.empty}>Load quotes for portfolio holdings to calculate concentration.</p> : concentration.map((item) => <div className={styles.riskRow} key={item.symbol}><div><b>{item.symbol}</b><small>{item.currency}</small></div><div className={styles.bar}><i style={{ width: item.weight + '%' }}/></div><strong>{item.weight.toFixed(1)}%</strong></div>)}</section><section className={styles.panel}><p className={styles.eyebrow}>RISK CONTROLS</p><h2>Current guardrails</h2><ul className={styles.guardrails}><li>Separate currency exposure reporting</li><li>No automatic trade execution</li><li>No portfolio-wide VaR until a validated price history feed exists</li><li>No correlation or drawdown claims without historical data</li><li>Manual review required before any future broker order</li></ul></section></div>}
      <footer className={styles.footer}>Corleon Wealth Intelligence · Research tooling, not investment advice. Verify all market data and filings before making decisions.</footer>
    </div>
  </main>;
}

function QuoteCard({ quote }: { quote: Quote }) {
  return <article className={styles.quoteCard}><div><p className={styles.eyebrow}>LATEST PROVIDER QUOTE</p><h3>{quote.name || quote.symbol}</h3><small>{quote.symbol} · {quote.source} · {quote.asOf ? new Date(quote.asOf).toLocaleString() : 'provider timestamp unavailable'}</small></div><div className={styles.quotePrice}><strong>{money(quote.price, quote.currency)}</strong><span className={quote.change != null && quote.change < 0 ? styles.negative : styles.positive}>{quote.change == null ? 'Change unavailable' : money(quote.change, quote.currency) + (quote.changePercent == null ? '' : ' (' + quote.changePercent.toFixed(2) + '%)')}</span></div></article>;
}
