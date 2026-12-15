'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import styles from './wealth.module.css';

type Asset = { symbol: string; name: string; allocation: number; color: string };
type Quote = { usd: number; inr: number; change24h: number };
type Market = { prices: Record<string, Quote>; usdInr: number; source: string; asOf: string; error?: string };
type Holding = { quantity: string; averageCost: string };

const assets: Asset[] = [
  { symbol: 'BTC', name: 'Bitcoin', allocation: 40, color: '#f59e0b' },
  { symbol: 'ETH', name: 'Ethereum', allocation: 25, color: '#8b9cff' },
  { symbol: 'SOL', name: 'Solana', allocation: 15, color: '#a78bfa' },
  { symbol: 'BNB', name: 'BNB', allocation: 10, color: '#eab308' },
  { symbol: 'LINK', name: 'Chainlink', allocation: 5, color: '#60a5fa' },
  { symbol: 'USDT', name: 'Tether', allocation: 5, color: '#34d399' },
];

const emptyHoldings = Object.fromEntries(assets.map((asset) => [asset.symbol, { quantity: '', averageCost: '' }])) as Record<string, Holding>;
const money = (value: number, digits = 2) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: digits, minimumFractionDigits: digits,
}).format(Number.isFinite(value) ? value : 0);

export default function WealthPage() {
  const [market, setMarket] = useState<Market | null>(null);
  const [marketError, setMarketError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [holdings, setHoldings] = useState<Record<string, Holding>>(emptyHoldings);
  const [capital, setCapital] = useState('50000');
  const [hydrated, setHydrated] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/wealth/market', { cache: 'no-store' });
      const data = await response.json() as Market;
      if (!response.ok) throw new Error(data.error || 'Market data unavailable');
      setMarket(data);
      setMarketError('');
      setLastUpdated(new Date(data.asOf).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (error) {
      setMarketError(error instanceof Error ? error.message : 'Market data unavailable');
    }
  }, []);

  useEffect(() => {
    let frame = 0;
    try {
      const saved = localStorage.getItem('corleon-wealth-v1');
      if (saved) {
        const parsed = JSON.parse(saved) as { holdings?: Record<string, Holding>; capital?: string };
        frame = window.requestAnimationFrame(() => {
          if (parsed.holdings) setHoldings({ ...emptyHoldings, ...parsed.holdings });
          if (parsed.capital) setCapital(parsed.capital);
          setHydrated(true);
        });
      } else {
        frame = window.requestAnimationFrame(() => setHydrated(true));
      }
    } catch {
      // Ignore invalid local browser data and start with an empty ledger.
      frame = window.requestAnimationFrame(() => setHydrated(true));
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (hydrated) localStorage.setItem('corleon-wealth-v1', JSON.stringify({ holdings, capital }));
  }, [holdings, capital, hydrated]);

  const investedCapital = Math.max(0, Number(capital) || 0);
  const portfolio = useMemo(() => assets.reduce((total, asset) => {
    const holding = holdings[asset.symbol] || { quantity: '', averageCost: '' };
    const quantity = Math.max(0, Number(holding.quantity) || 0);
    const averageCost = Math.max(0, Number(holding.averageCost) || 0);
    const price = market?.prices?.[asset.symbol]?.inr || 0;
    const value = quantity * price;
    const cost = quantity * averageCost;
    return { value: total.value + value, cost: total.cost + cost, pnl: total.pnl + value - cost };
  }, { value: 0, cost: 0, pnl: 0 }), [holdings, market]);

  const hasHoldings = portfolio.cost > 0 || portfolio.value > 0;
  const allocationStyle = { background: 'conic-gradient(' + assets.map((asset, index) => {
    const start = assets.slice(0, index).reduce((sum, item) => sum + item.allocation, 0);
    return asset.color + ' ' + start + '% ' + (start + asset.allocation) + '%';
  }).join(', ') + ')' };

  const updateHolding = (symbol: string, field: keyof Holding, value: string) => {
    setHoldings((current) => ({ ...current, [symbol]: { ...current[symbol], [field]: value } }));
  };

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link className={styles.brand} href="/">CORLEON<span> / WEALTH</span></Link>
        <div className={styles.topActions}>
          <span className={styles.readonly}><i /> READ-ONLY MODE</span>
          <Link href="/api/health" className={styles.health}>System health ↗</Link>
        </div>
      </header>

      <section className={styles.intro}>
        <div>
          <p className={styles.kicker}>PERSONAL WEALTH INTELLIGENCE</p>
          <h1>Your wealth, <em>in focus.</em></h1>
          <p className={styles.subhead}>One view across your digital assets, portfolio exposure and performance.</p>
        </div>
        <div className={styles.introMeta}>
          <span className={styles.liveDot} /> MARKET DATA
          <strong>{lastUpdated ? 'Updated ' + lastUpdated : 'Connecting…'}</strong>
          <button onClick={() => void refresh()} className={styles.refresh}>↻ Refresh</button>
        </div>
      </section>

      {marketError && <div className={styles.notice} role="status">Live quotes are temporarily unavailable. {marketError} Your saved holdings remain available.</div>}

      <section className={styles.summaryGrid}>
        <article className={styles.heroCard}>
          <div className={styles.cardLabel}>CURRENT HOLDINGS VALUE <span>INR</span></div>
          <div className={styles.bigValue}>{hasHoldings ? money(portfolio.value, 0) : '—'}</div>
          <div className={styles.heroFoot}>
            <span>{hasHoldings ? 'Based on quantities entered below' : 'Add actual quantities to calculate value'}</span>
            <span className={styles.neutralPill}>LIVE PRICES</span>
          </div>
        </article>
        <article className={styles.metricCard}>
          <div className={styles.cardLabel}>UNREALISED P&L</div>
          <div className={styles.metricValue}>{hasHoldings ? money(portfolio.pnl, 0) : '—'}</div>
          <p className={hasHoldings ? (portfolio.pnl >= 0 ? styles.positive : styles.negative) : styles.muted}>{hasHoldings ? (portfolio.pnl >= 0 ? '▲ ' : '▼ ') + (portfolio.cost ? (Math.abs(portfolio.pnl / portfolio.cost) * 100).toFixed(2) + '% against cost' : 'No cost basis') : 'Requires cost basis and quantities'}</p>
        </article>
        <article className={styles.metricCard}>
          <div className={styles.cardLabel}>INVESTED COST</div>
          <div className={styles.metricValue}>{hasHoldings ? money(portfolio.cost, 0) : '—'}</div>
          <p className={styles.muted}>Calculated from your entries</p>
        </article>
        <article className={styles.metricCard}>
          <div className={styles.cardLabel}>PLANNED CAPITAL</div>
          <div className={styles.metricValue}>{money(investedCapital, 0)}</div>
          <p className={styles.muted}>Editable planning amount</p>
        </article>
      </section>

      <section className={styles.contentGrid}>
        <article className={styles.panel}>
          <div className={styles.panelHead}><div><p className={styles.kicker}>TARGET STRATEGY</p><h2>Model allocation</h2></div><span className={styles.tag}>100% TARGET</span></div>
          <div className={styles.allocationWrap}>
            <div className={styles.donut} style={allocationStyle}><div><strong>₹50K</strong><span>MODEL</span></div></div>
            <div className={styles.legend}>
              {assets.map((asset) => <div className={styles.legendRow} key={asset.symbol}><span className={styles.legendName}><i style={{ background: asset.color }} />{asset.name}</span><strong>{asset.allocation}%</strong><span>{money(50000 * asset.allocation / 100, 0)}</span></div>)}
            </div>
          </div>
          <p className={styles.disclaimer}>Illustrative allocation only. It is not evidence of executed trades or actual holdings.</p>
        </article>

        <article className={styles.panel}>
          <div className={styles.panelHead}><div><p className={styles.kicker}>MARKET WATCH</p><h2>Live asset prices</h2></div><span className={styles.tag}>{market ? 'LIVE' : 'CONNECTING'}</span></div>
          <div className={styles.quoteList}>
            {assets.map((asset) => {
              const quote = market?.prices?.[asset.symbol];
              return <div className={styles.quoteRow} key={asset.symbol}>
                <div className={styles.coinIcon}>{asset.symbol.slice(0, 1)}</div>
                <div className={styles.coinName}><strong>{asset.name}</strong><span>{asset.symbol}</span></div>
                <div className={styles.quotePrice}><strong>{quote ? money(quote.inr, asset.symbol === 'USDT' ? 2 : 0) : '—'}</strong><span>{quote ? '$' + quote.usd.toLocaleString('en-US', { maximumFractionDigits: 2 }) : 'Waiting for quote'}</span></div>
                <span className={quote && quote.change24h >= 0 ? styles.positive : styles.negative}>{quote ? (quote.change24h > 0 ? '+' : '') + quote.change24h.toFixed(2) + '%' : '—'}</span>
              </div>;
            })}
          </div>
          <p className={styles.disclaimer}>{market?.source || 'Prices supplied by public market-data endpoints'} · USD/INR conversion applied · 30-second refresh.</p>
        </article>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}><div><p className={styles.kicker}>YOUR LEDGER</p><h2>Holdings & cost basis</h2><p className={styles.panelSub}>Enter quantities and average purchase prices to calculate live valuation and unrealised P&L.</p></div><span className={styles.tag}>SAVED ON THIS DEVICE</span></div>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead><tr><th>ASSET</th><th>QUANTITY</th><th>AVG. BUY PRICE (₹)</th><th>LIVE PRICE (₹)</th><th>VALUE (₹)</th><th>UNREALISED P&L</th></tr></thead>
            <tbody>{assets.map((asset) => {
              const holding = holdings[asset.symbol];
              const qty = Math.max(0, Number(holding.quantity) || 0);
              const cost = Math.max(0, Number(holding.averageCost) || 0);
              const price = market?.prices?.[asset.symbol]?.inr || 0;
              const pnl = qty * (price - cost);
              return <tr key={asset.symbol}>
                <td><strong>{asset.name}</strong><span className={styles.symbol}>{asset.symbol}</span></td>
                <td><input aria-label={asset.symbol + ' quantity'} inputMode="decimal" type="number" min="0" step="any" value={holding.quantity} onChange={(event) => updateHolding(asset.symbol, 'quantity', event.target.value)} placeholder="0" /></td>
                <td><input aria-label={asset.symbol + ' average buy price'} inputMode="decimal" type="number" min="0" step="any" value={holding.averageCost} onChange={(event) => updateHolding(asset.symbol, 'averageCost', event.target.value)} placeholder="0.00" /></td>
                <td>{price ? money(price, 2) : '—'}</td><td>{price && qty ? money(price * qty, 2) : '—'}</td>
                <td className={qty && cost && price ? (pnl >= 0 ? styles.positive : styles.negative) : styles.muted}>{qty && cost && price ? money(pnl, 2) : '—'}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
        <div className={styles.ledgerFoot}><label>Planning capital <span>₹</span><input type="number" min="0" value={capital} onChange={(event) => setCapital(event.target.value)} /></label><span>Ledger data stays in this browser. No exchange credentials are requested or stored.</span></div>
      </section>

      <section className={styles.bottomGrid}>
        <article className={styles.panel}>
          <div className={styles.panelHead}><div><p className={styles.kicker}>PERFORMANCE</p><h2>Portfolio history</h2></div><span className={styles.tag}>AWAITING DATA</span></div>
          <div className={styles.emptyChart}><div className={styles.chartLine}>⌁</div><strong>Performance starts with your first recorded transaction.</strong><span>Historical P&L will appear here once dated buys, sells and deposits are recorded.</span></div>
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHead}><div><p className={styles.kicker}>RISK MONITOR</p><h2>Portfolio guardrails</h2></div><span className={styles.tag}>MONITORING</span></div>
          <div className={styles.riskRows}>
            <div><span>Largest target exposure</span><strong>BTC · 40%</strong></div>
            <div><span>Altcoin target exposure</span><strong>55%</strong></div>
            <div><span>Stablecoin target reserve</span><strong>5%</strong></div>
            <div><span>Automatic trading</span><strong className={styles.disabled}>Disabled</strong></div>
            <div><span>Broker sync</span><strong>Not connected</strong></div>
          </div>
        </article>
      </section>

      <footer className={styles.footer}>
        <div><strong>CORLEON WEALTH</strong><span>Financial intelligence, with control in your hands.</span></div>
        <p>Market data can be delayed or unavailable. Values are indicative, not execution prices. This dashboard does not place orders or provide guaranteed returns.</p>
      </footer>
    </main>
  );
}
