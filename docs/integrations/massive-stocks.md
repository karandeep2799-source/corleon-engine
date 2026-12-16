# Massive Stocks REST integration

Corleon exposes Massive as a server-side, read-only US equities market-data provider. The existing trades endpoint remains available at `/api/integrations/massive/trades`. The market-data facade is available at `/api/integrations/massive/market`.

## Configuration

Set these environment variables in the deployment environment:

- `MASSIVE_STOCKS_ENABLED=true` to explicitly enable the integration.
- `MASSIVE_API_KEY` to the API key from the Massive dashboard.

Keep the key in server-side secret storage. Do not expose it through a `NEXT_PUBLIC_` variable, client component, URL returned to the browser, logs, or error response. The client uses the Authorization bearer header.

The integration is disabled by default and fails closed when either the feature flag or API key is absent. API availability depends on the Massive subscription, endpoint entitlements, and market-data licensing.

## Market endpoint

All requests use GET:

```text
/api/integrations/massive/market?resource=market-status
/api/integrations/massive/market?resource=tickers&search=Apple&market=stocks&active=true&limit=25
/api/integrations/massive/market?resource=ticker&ticker=AAPL
/api/integrations/massive/market?resource=aggregates&ticker=AAPL&from=2026-12-01&to=2026-12-15&multiplier=1&timespan=day
/api/integrations/massive/market?resource=previous&ticker=AAPL
/api/integrations/massive/market?resource=snapshot&ticker=AAPL
/api/integrations/massive/market?resource=snapshot
/api/integrations/massive/market?resource=movers&direction=gainers
/api/integrations/massive/market?resource=movers&direction=losers
```

Supported resources: `tickers`, `ticker`, `aggregates`, `previous`, `snapshot`, `market-status`, and `movers`.

Responses are wrapped as `{ provider, resource, data }`. Provider errors are mapped to safe client-facing messages; upstream credentials and URLs are not returned. Requests use an eight-second timeout, bounded retry for transient network/5xx and rate-limit responses, and no-store caching. The API route does not persist or execute trades.

## Data semantics and limitations

- Massive's Stocks REST product covers US equities, not NSE/BSE. Do not label it as Indian exchange data.
- Do not assume every endpoint is included in every plan. Snapshot and movers endpoints can require specific entitlements.
- Label data as real-time, delayed, or historical according to the actual plan and response metadata. Never infer real-time entitlement from a successful API call alone.
- Aggregate date ranges are inclusive and interpreted by Massive in US Eastern Time. Store source timestamps in UTC and convert for display using an IANA timezone.
- A missing aggregate bar can mean no eligible trades occurred in that interval; it is not necessarily an ingestion failure.
- For continuous live updates use Massive WebSockets; for large historical backfills use Flat Files. REST is best for request/response workflows.
- This integration is market-data only. Trading execution, brokerage credentials, order placement, and financial recommendations are deliberately out of scope.

## API reference

See [Massive Stocks REST overview](https://massive.com/docs/rest/stocks/overview) and [REST quickstart](https://massive.com/docs/rest/quickstart).
