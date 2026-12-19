# Massive US Stock Market Data Integration

Corleon exposes read-only Massive market data through server-side routes. The API key is never sent to the browser.

## Exchange reference directory

`GET /api/integrations/massive/exchanges`

Optional query parameters (matching Massive's documented endpoint):

- `asset_class`: `stocks`, `options`, `crypto`, `fx`, or `futures`.
- `locale`: `us` or `global`.

Example:

```http
GET /api/integrations/massive/exchanges?asset_class=stocks&locale=us
```

The normalized response preserves the provider's exchange ID, acronym, asset class, locale, MIC, operating MIC, participant ID, exchange type, and optional website URL. It also includes the provider count, request ID, status, and Corleon retrieval timestamp.

The endpoint validates every returned record and rejects malformed or unsafe non-HTTP(S) website URLs. Exchange IDs and MIC values are identifiers, not proof that a security is currently tradable or that a particular data entitlement is active.

The upstream reference request is cached for one hour and the API response advertises shared-cache freshness. The source describes exchange metadata as updated as needed; refresh frequency is therefore an operational cache policy, not a claim of real-time exchange status. This route currently serves provider reference data and does not write a durable local exchange registry.

## US equity trades

`GET /api/integrations/massive/trades?ticker=AAPL&order=desc&limit=100`

Optional query parameters:

- `timestamp`: `YYYY-MM-DD` or a nanosecond timestamp.
- `order`: `asc` or `desc` (default `desc`).
- `limit`: integer from 1 to 1,000 (default 100).
- `cursor`: opaque pagination cursor returned as `data.nextCursor`.

Trade timestamps are nanoseconds since the Unix epoch; preserve them as integers and do not convert them through JavaScript `Date` if nanosecond precision matters.

## Configuration

Set these server-side in Vercel or the deployment environment:

- `MASSIVE_STOCKS_ENABLED=true` to enable the Massive routes.
- `MASSIVE_API_KEY` to the API key from Massive.

Add the same names to local `.env` as needed. Never expose the API key through a `NEXT_PUBLIC_` variable or commit a populated environment file. The integration fails closed if disabled or unconfigured.

## Access and data scope

The exchanges endpoint covers Massive's exchange reference directory across supported asset classes and locales. The trades endpoint is for US-listed equity trade prints. Neither endpoint provides NSE/BSE data, account balances, orders, or order execution. Availability, real-time versus delayed delivery, and historical depth depend on the Massive subscription.

## Operational behavior

- Server-side API key handling; no browser exposure.
- 8-second upstream timeout.
- Strict validation of exchange filters and provider records.
- Exchange reference response cache: one hour.
- Trade-print response: private, no-store.
- Upstream rate limits map to HTTP 503.
- Malformed upstream responses fail closed.
- Exchange website URLs are accepted only with HTTP or HTTPS schemes.

## Verification

Run from the repository root:

```bash
pnpm --filter @corleon/web test -- lib/massive/exchanges.test.ts
pnpm --filter @corleon/web test -- lib/massive/trades.test.ts
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web lint
pnpm build
```

Massive endpoint reference: https://massive.com/docs/rest/stocks/market-operations/exchanges.md
