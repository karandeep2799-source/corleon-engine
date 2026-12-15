# Massive US Stock Trades Integration

Corleon exposes Massive's read-only US equity trade prints through:

`GET /api/integrations/massive/trades?ticker=AAPL&order=desc&limit=100`

Optional query parameters:

- `timestamp`: `YYYY-MM-DD` or a nanosecond timestamp.
- `order`: `asc` or `desc` (default `desc`).
- `limit`: integer from 1 to 1,000 (default 100). Corleon intentionally caps each request below Massive's upstream maximum.
- `cursor`: opaque pagination cursor returned as `data.nextCursor`.

The response includes the provider, asset class, retrieval time, trade records, request ID, and a safe next-page cursor. Trade timestamps are nanoseconds since the Unix epoch; preserve them as integers and do not convert them through JavaScript `Date` if nanosecond precision matters.

## Configuration

Set these server-side in Vercel or the deployment environment:

- `MASSIVE_STOCKS_ENABLED=true` to enable the route.
- `MASSIVE_API_KEY` to the API key from Massive.

Add the same names to local `.env` as needed. Never expose the API key through a `NEXT_PUBLIC_` variable or commit a populated environment file. The integration fails closed if disabled or unconfigured.

## Access and data scope

This endpoint is for US-listed equity trades. It does not provide NSE/BSE data, account balances, orders, or order execution. Availability, real-time versus delayed delivery, and historical depth depend on the Massive subscription. The route is read-only and does not submit trades.

## Operational behavior

- 8-second upstream timeout.
- Input validation for ticker, timestamp, sort direction, limit, and cursor.
- Upstream API credentials remain server-side.
- No-store response caching because trade prints are time-sensitive and plan access can differ.
- Upstream rate limits map to HTTP 503; malformed upstream responses fail closed.
- Pagination exposes only the opaque cursor, never the upstream URL or API key.

## Verification

Run from the repository root:

```bash
pnpm --filter @corleon/web test -- lib/massive/trades.test.ts
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web lint
pnpm build
```
