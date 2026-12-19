"use client";

import { useMemo, useState } from "react";

type Quote = {
  symbol: string; current: number; change: number; changePercent: number;
  high: number; low: number; open: number; previousClose: number; timestamp: number;
};
type Profile = {
  country: string; currency: string; exchange: string; ipo: string;
  marketCapitalization: number; name: string; ticker: string; weburl: string;
  logo: string; finnhubIndustry: string;
};
type Result = { ok: boolean; error?: string; data?: unknown; retrievedAt?: string; provider?: string };

const fmt = (value: number, currency = "USD") => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: currency || "USD", maximumFractionDigits: 2,
}).format(value);
const num = (value: unknown) => typeof value === "number" ? value : null;

export default function MarketIntelligencePage() {
  const [token, setToken] = useState("");
  const [symbol, setSymbol] = useState("AAPL");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(null);
  const [news, setNews] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState("");
  const [matches, setMatches] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>(["AAPL", "MSFT", "NVDA", "RELIANCE.NS"]);
  const [tab, setTab] = useState<"overview" | "fundamentals" | "news">("overview");
  const [updatedAt, setUpdatedAt] = useState("");

  const metricCards = useMemo(() => [
    ["P/E (TTM)", "peTTM"], ["P/B", "pbQuarterly"], ["P/S (TTM)", "psTTM"],
    ["ROE", "roeTTM"], ["ROA", "roaTTM"], ["Net margin", "netProfitMarginTTM"],
    ["Current ratio", "currentRatioQuarterly"], ["Dividend yield", "dividendYieldIndicatedAnnual"],
    ["52-week high", "52WeekHigh"], ["52-week low", "52WeekLow"], ["Beta", "beta"],
  ] as const, []);

  async function api(action: string, target = symbol, query?: string): Promise<unknown> {
    const params = new URLSearchParams({ action });
    if (action === "search") params.set("q", query ?? "");
    else params.set("symbol", target.trim().toUpperCase());
    const response = await fetch(`/api/market-intelligence?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
    });
    const body = await response.json() as Result;
    if (!response.ok) throw new Error(body.error ?? "Market data request failed.");
    return body.data;
  }

  async function loadCompany(target = symbol) {
    if (!token.trim()) { setError("Enter your Corleon market access token."); return; }
    setLoading(true); setError("");
    try {
      const [q, p, m, n] = await Promise.all([
        api("quote", target), api("profile", target), api("metrics", target), api("news", target),
      ]);
      setQuote(q as Quote); setProfile(p as Profile);
      setMetrics(m as Record<string, unknown>);
      setNews(Array.isArray(n) ? n as Record<string, unknown>[] : []);
      setSymbol(target.toUpperCase()); setUpdatedAt(new Date().toISOString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load company data.");
    } finally { setLoading(false); }
  }

  async function runSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    try {
      const data = await api("search", symbol, search);
      setMatches(Array.isArray(data) ? data as Record<string, unknown>[] : []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Search failed."); }
  }

  function toggleWatchlist(value: string) {
    const normalized = value.toUpperCase();
    setWatchlist((current) => current.includes(normalized)
      ? current.filter((item) => item !== normalized)
      : [...current, normalized].slice(-50));
  }

  const isWatched = quote ? watchlist.includes(quote.symbol) : false;

  return <main style={{ maxWidth: 1280, margin: "0 auto", padding: "32px 20px 72px", color: "#e9edf4" }}>
    <header style={{ display: "flex", justifyContent: "space-between", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
      <div><p style={{ color: "#9aa6b7", letterSpacing: 3, fontSize: 11, fontWeight: 700 }}>CORLEON ENGINE / WEALTH INTELLIGENCE</p>
        <h1 style={{ fontSize: "clamp(30px, 5vw, 48px)", margin: "8px 0" }}>Market Intelligence</h1>
        <p style={{ color: "#9aa6b7", margin: 0 }}>Research first. Evidence over noise. Read-only market data.</p></div>
      <span style={{ border: "1px solid #3b4657", borderRadius: 99, padding: "8px 12px", fontSize: 12, color: "#9bd6b2" }}>READ-ONLY MODE</span>
    </header>

    <section style={{ marginTop: 24, background: "#121a27", border: "1px solid #273447", borderRadius: 16, padding: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(220px, 1fr) minmax(180px, 2fr) auto", gap: 10 }}>
        <label style={{ display: "grid", gap: 6, fontSize: 12, color: "#9aa6b7" }}>Market access token
          <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Session only; never saved" style={inputStyle} /></label>
        <label style={{ display: "grid", gap: 6, fontSize: 12, color: "#9aa6b7" }}>Ticker / exchange symbol
          <input value={symbol} onChange={(e) => setSymbol(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void loadCompany(); }} placeholder="AAPL or NSE:RELIANCE" style={inputStyle} /></label>
        <button onClick={() => void loadCompany()} disabled={loading} style={buttonStyle}>{loading ? "Loading…" : "Research security"}</button>
      </div>
      {error && <p role="alert" style={{ color: "#ff9d9d", marginBottom: 0 }}>{error}</p>}
      <p style={{ color: "#728198", fontSize: 11, margin: "12px 0 0" }}>Provider credentials remain server-side. The access token is held in page memory only and is not persisted in browser storage.</p>
    </section>

    <section style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginTop: 16 }}>
      {watchlist.map((item) => <button key={item} onClick={() => void loadCompany(item)} style={{ ...tileStyle, textAlign: "left", cursor: "pointer" }}>
        <span style={{ color: "#8f9db0", fontSize: 11 }}>WATCHLIST</span><strong style={{ display: "block", marginTop: 5 }}>{item}</strong>
      </button>)}
    </section>

    {matches.length > 0 && <section style={panelStyle}><h2 style={headingStyle}>Search results</h2><div style={{ display: "grid", gap: 8 }}>
      {matches.map((item, index) => <button key={String(item.symbol ?? index)} onClick={() => { const next = String(item.symbol ?? ""); setMatches([]); void loadCompany(next); }} style={{ ...tileStyle, textAlign: "left", cursor: "pointer" }}>
        <strong>{String(item.symbol ?? "—")}</strong> — {String(item.description ?? "Security")}
      </button>)}
    </div></section>}

    {quote && profile && <>
      <section style={{ ...panelStyle, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            {profile.logo && <img src={profile.logo} alt="" width={44} height={44} style={{ objectFit: "contain", borderRadius: 8, background: "white" }} />}
            <div><p style={{ color: "#8f9db0", fontSize: 11, margin: 0 }}>{profile.exchange} · {profile.country} · {profile.finnhubIndustry}</p>
              <h2 style={{ margin: "5px 0", fontSize: 24 }}>{profile.name} <span style={{ color: "#8f9db0", fontSize: 14 }}>{profile.ticker}</span></h2></div>
          </div>
          <button onClick={() => toggleWatchlist(quote.symbol)} style={buttonSecondary}>{isWatched ? "Remove from watchlist" : "Add to watchlist"}</button>
        </div>
        <div style={{ display: "flex", gap: 18, alignItems: "baseline", flexWrap: "wrap", marginTop: 20 }}>
          <strong style={{ fontSize: 36 }}>{fmt(quote.current, profile.currency || "USD")}</strong>
          <strong style={{ color: quote.change >= 0 ? "#78d6a0" : "#ff8d8d" }}>{quote.change >= 0 ? "+" : ""}{quote.change.toFixed(2)} ({quote.changePercent.toFixed(2)}%)</strong>
          <span style={{ color: "#8f9db0", fontSize: 12 }}>Previous close {fmt(quote.previousClose, profile.currency || "USD")}</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginTop: 18 }}>
          {[["Open", quote.open], ["Day high", quote.high], ["Day low", quote.low], ["Market cap", profile.marketCapitalization]].map(([label, value]) =>
            <div key={String(label)} style={tileStyle}><span style={{ color: "#8f9db0", fontSize: 11 }}>{label}</span><strong style={{ display: "block", marginTop: 6 }}>{label === "Market cap" ? Number(value).toLocaleString("en-IN") : fmt(Number(value), profile.currency || "USD")}</strong></div>)}
        </div>
      </section>

      <nav style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap" }}>
        {(["overview", "fundamentals", "news"] as const).map((item) => <button key={item} onClick={() => setTab(item)} style={tab === item ? buttonStyle : buttonSecondary}>{item.toUpperCase()}</button>)}
      </nav>
      {tab === "overview" && <section style={panelStyle}><h2 style={headingStyle}>Research snapshot</h2><p style={{ color: "#aab5c5", lineHeight: 1.7 }}>Market data is supplied by Finnhub. This snapshot is descriptive, not a buy or sell recommendation. Confirm exchange, currency, trading session and data entitlement before using it in an investment decision.</p>
        <p style={{ color: "#8f9db0", fontSize: 12 }}>Quote timestamp: {quote.timestamp ? new Date(quote.timestamp * 1000).toLocaleString("en-IN") : "Unavailable"} · Retrieved: {new Date(updatedAt).toLocaleString("en-IN")}</p>
        {profile.weburl && <a href={profile.weburl} target="_blank" rel="noreferrer" style={{ color: "#a7c8ff" }}>Company website ↗</a>}
      </section>}
      {tab === "fundamentals" && <section style={panelStyle}><h2 style={headingStyle}>Fundamental metrics</h2><div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
        {metricCards.map(([label, key]) => { const value = num(metrics?.[key]); return <div key={key} style={tileStyle}><span style={{ color: "#8f9db0", fontSize: 11 }}>{label}</span><strong style={{ display: "block", marginTop: 6 }}>{value === null ? "—" : key.toLowerCase().includes("margin") || key.toLowerCase().includes("roe") || key.toLowerCase().includes("roa") || key.toLowerCase().includes("yield") ? `${value.toFixed(2)}%` : value.toFixed(2)}</strong></div>; })}
      </div><p style={{ color: "#728198", fontSize: 11 }}>Metric availability depends on provider coverage and exchange. Missing values are shown as em dashes, not estimated.</p></section>}
      {tab === "news" && <section style={panelStyle}><h2 style={headingStyle}>Company news · last 14 days</h2><div style={{ display: "grid", gap: 12 }}>
        {news.map((item, index) => <article key={String(item.id ?? index)} style={{ borderBottom: "1px solid #29364a", paddingBottom: 12 }}>
          <p style={{ color: "#8f9db0", fontSize: 11 }}>{String(item.source ?? "News")} · {typeof item.datetime === "number" ? new Date(item.datetime * 1000).toLocaleDateString("en-IN") : ""}</p>
          <a href={typeof item.url === "string" ? item.url : "#"} target="_blank" rel="noreferrer" style={{ color: "#e9edf4", fontWeight: 700 }}>{String(item.headline ?? "Untitled story")}</a>
          <p style={{ color: "#aab5c5", fontSize: 13, lineHeight: 1.6 }}>{String(item.summary ?? "")}</p>
        </article>)}
        {news.length === 0 && <p style={{ color: "#8f9db0" }}>No news items returned for this period.</p>}
      </div></section>}
    </>}

    <section style={{ ...panelStyle, marginTop: 16 }}><h2 style={headingStyle}>Security and data governance</h2>
      <ul style={{ color: "#aab5c5", lineHeight: 1.8, paddingLeft: 20 }}>
        <li>Read-only endpoints only: quotes, company profiles, fundamentals, news and symbol search.</li>
        <li>No brokerage credentials, order placement, trade execution or money movement.</li>
        <li>Provider API key is server-side; user access token is not persisted by the browser.</li>
        <li>Watchlist is a temporary page-session list in this first release; durable multi-user storage requires the Corleon identity and tenant model.</li>
        <li>Provider licensing, exchange entitlements and redistribution rights must be confirmed before external or commercial distribution.</li>
      </ul>
    </section>
  </main>;
}

const inputStyle: React.CSSProperties = { width: "100%", background: "#0b111b", color: "#e9edf4", border: "1px solid #35445a", borderRadius: 9, padding: "12px 13px" };
const buttonStyle: React.CSSProperties = { alignSelf: "end", background: "#e9edf4", color: "#101722", border: 0, borderRadius: 9, padding: "12px 18px", fontWeight: 800, cursor: "pointer" };
const buttonSecondary: React.CSSProperties = { background: "transparent", color: "#dce5f2", border: "1px solid #3b4a60", borderRadius: 9, padding: "10px 13px", cursor: "pointer" };
const panelStyle: React.CSSProperties = { marginTop: 16, padding: 20, background: "#121a27", border: "1px solid #273447", borderRadius: 16 };
const tileStyle: React.CSSProperties = { padding: 14, background: "#0e1622", border: "1px solid #273447", borderRadius: 11, color: "#e9edf4" };
const headingStyle: React.CSSProperties = { margin: "0 0 14px", fontSize: 19 };
