# Corleon Market Intelligence

Read-only equity research workspace inspired by common market-research workflows: watchlists, security lookup, quotes, company profiles, fundamentals and company news.

## Route and API

- UI: `/market-intelligence`
- API: `GET /api/market-intelligence?action=<quote|profile|metrics|news|search>`
- Provider adapter: `apps/web/lib/market-intelligence/finnhub.ts`
- Provider: Finnhub REST API

## Required environment variables

Configure these in the Vercel environment manager (Preview first):

- `FINNHUB_API_KEY`: Finnhub API token. Keep server-side; never expose it to a `NEXT_PUBLIC_*` variable.
- `MARKET_INTELLIGENCE_ACCESS_TOKEN`: long random bearer token used to authorize this private research API.

The API fails closed with HTTP 503 when either required integration setting is missing. Do not commit real credentials or populated environment files. The access token is entered in the UI, held only in React memory and sent over HTTPS in the Authorization header.

## Supported symbols and coverage

The provider's symbol format is passed through after conservative validation. Verify the provider's current exchange coverage and exact symbol identifier for each listing (for example, US tickers and NSE listings may use different formats). Currency is read from the provider's company profile; the UI must not assume that every quote is INR.

## Data and commercial licensing

MarketScreener is a product reference, not a data source in this implementation. No MarketScreener pages are scraped and no MarketScreener subscription data is copied. Finnhub data is requested through its documented API. Before enabling commercial redistribution, multi-user display, automated exports or customer-facing use, confirm the current Finnhub plan, exchange entitlements, attribution requirements and redistribution rights.

## Security and operational controls

- GET-only, read-only provider calls.
- No brokerage credentials, trading, order management, payments or money movement.
- Server-side provider secret.
- Private no-store API responses.
- 8-second upstream timeout and normalized error responses.
- Provider rate-limit errors are returned as 503.
- The watchlist is session-local UI state only. It is not a durable or shared portfolio record.
- No database migration is required for this initial integration.

## Validation and release

1. Configure both secrets in a Vercel Preview environment only.
2. Confirm the Finnhub plan supports the intended exchanges and endpoints.
3. Run `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
4. Test quote, profile, metrics, news, invalid symbol, missing token, missing provider key and provider rate-limit paths.
5. Review API access controls and provider redistribution rights before any production enablement.

This feature is not investment advice. Provider data can be delayed, incomplete or unavailable and must be independently verified.
