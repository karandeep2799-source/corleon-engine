# Corleon Wealth Intelligence

The Wealth Intelligence workspace is available at `/wealth` inside the existing Corleon web application.

## Included in this foundation

- Global symbol discovery shortcuts for common NSE and US tickers.
- Server-side Financial Modeling Prep quote adapter.
- Quote freshness/source labels and explicit provider errors.
- Browser-local portfolio positions with average cost, quantity, quote value and unrealized P/L.
- Currency-separated INR and USD totals; no implicit FX conversion.
- Basic within-currency position concentration view.
- Research and risk workspaces that explicitly identify data feeds that are not yet connected.
- No broker order submission or automated execution.

## Market data setup

Set `FMP_API_KEY` as a server-side environment variable in local development and the relevant Vercel Preview environment. Do not use a `NEXT_PUBLIC_` variable for the secret. Restart/redeploy the preview after changing environment variables.

The quote adapter calls the Financial Modeling Prep stable quote endpoint. Verify that the account plan supports each requested exchange and symbol, the quote delay, rate limits, redistribution rights, and commercial display rights. Provider coverage and licensing vary by plan. The adapter intentionally returns an unavailable/configuration error instead of substituting sample prices.

## Portfolio storage

Positions currently live in browser local storage under `corleon.wealth.holdings.v1`. They are not sent to the server and are not synchronized across devices. Do not use this local-only register as the authoritative ledger for a live brokerage account. A later persistence phase should add authenticated, tenant-scoped Prisma models, audit history, import/reconciliation, and explicit data retention controls.

## Currency handling

NSE/BSE symbols ending in `.NS` or `.BO` are labelled INR; other symbols are labelled USD. This is a display heuristic, not an exchange-master lookup. INR and USD totals are kept separate because no FX source is configured. Add an FX feed and instrument master before computing a combined INR portfolio value.

## Security and execution boundary

- The provider key is read only on the server.
- Quote requests are validated and use a bounded upstream timeout.
- Responses are not cached by the browser or route.
- This workspace is research-only. It does not connect a broker, create orders, or enable trading bots.
- Do not add production broker credentials or enable order execution without separate user approval, durable risk state, reconciliation, audit logging, and sandbox verification.

## Next implementation phases

1. Authenticated database-backed portfolios, transactions, watchlists and audit logs.
2. Instrument master, FX conversion and validated historical price series.
3. Fundamentals, SEC/NSE/BSE filings, earnings and corporate actions using licensed/official sources.
4. Screener filters, relative valuation, DCF assumptions and source citations.
5. Risk analytics (drawdown, volatility, correlations and scenario analysis).
6. Multi-agent research briefs with evidence links, conflicting-view review and human approval.
7. Broker read-only account sync, then separately approved paper trading and execution adapters.
