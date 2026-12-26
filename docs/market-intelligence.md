# Corleon Market Intelligence

The Market Intelligence module adds a global-equity screener to the Corleon web application at /markets.

## Current scope

- US large-cap starting universe: NASDAQ and NYSE symbols.
- India large-cap starting universe: NSE symbols.
- Server-side quote retrieval through Finnhub.
- Search by ticker, company, sector, or exchange.
- Sector, price, percentage-change, and sorting filters.
- Browser-local watchlists (no account or server persistence yet).
- Quote refresh every 60 seconds; the server caches provider responses for 30 seconds.
- Provider status endpoint at /api/markets/status.

The curated universe is a starting list, not a complete exchange directory. Exchange coverage and quote availability depend on the Finnhub subscription attached to the API key.

## Configure live market data

Set FINNHUB_API_KEY in the deployment platform's encrypted server-side environment settings. Do not add the key to a NEXT_PUBLIC_* variable or commit it to the repository. Redeploy after setting the variable.

The browser calls Corleon's own /api/markets/* routes. Provider credentials are used only by the server and are never returned to the client.

Without FINNHUB_API_KEY, the UI deliberately shows a setup state and the API returns 503 MARKET_PROVIDER_NOT_CONFIGURED; it does not invent, simulate, or label sample prices as live.

## API

- GET /api/markets/status — provider configuration status, without exposing credentials.
- GET /api/markets/screener?region=US|IN — quotes and screener results.

Supported screener query parameters:

- q — ticker, company, sector, or exchange substring.
- sector — exact sector match.
- minPrice, maxPrice — price bounds in the selected market's currency.
- minChange, maxChange — percentage-change bounds.
- sort — change_desc, change_asc, price_desc, or price_asc.

The API validates inputs, restricts symbols to the curated universe, limits concurrent provider calls, applies a per-instance request throttle, times out provider requests, and fails closed when live quotes are unavailable.

## Known limitations / next phase

- Fundamental metrics (P/E, EPS, revenue growth, dividend yield), analyst ratings, news, institutional ownership, and historical fundamentals are not included in this first implementation.
- Volume is not displayed because the quote endpoint used here does not provide reliable volume for every covered symbol.
- Watchlists are browser-local and do not sync between devices.
- The server-side throttle and quote cache are per server instance. Use a shared rate limiter/cache for multi-instance high-volume production traffic.
- Finnhub's exchange coverage and real-time/delayed entitlements must be confirmed against the selected subscription.
- No order placement, broker credentials, wallet signing, or automated execution is connected to this module.
