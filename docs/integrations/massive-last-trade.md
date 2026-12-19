# Massive Last Trade integration

Corleon exposes Massive's latest US-equity trade endpoint through a server-side Next.js route.

## Endpoint

`GET /api/integrations/massive/last-trade?ticker=AAPL`

The route calls Massive:

`GET https://api.massive.com/v2/last/trade/{stocksTicker}?apiKey=…`

The Massive API key is read only from `MASSIVE_API_KEY`; it is never returned to the caller. The route is read-only and returns private, non-cacheable responses.

## Configuration

Set these variables in the server environment:

- `MASSIVE_STOCKS_ENABLED=true` to enable the integration.
- `MASSIVE_API_KEY` to the Massive API key.

Both values are already represented in the root `.env.example`. The feature flag remains `false` by default. Do not enable it in production until the account's plan and data entitlement have been confirmed.

## Response and timestamp precision

The response contains the normalized ticker, latest trade (or `null` when Massive has no result), request ID, and provider status. Trade fields include price, size, fractional size, exchange ID, conditions, correction indicator, trade ID, sequence number, tape, and available participant/SIP/TRF timestamps.

Massive supplies timestamps as nanosecond Unix integers. JavaScript numbers cannot exactly represent all 64-bit nanosecond values, so Corleon converts timestamp fields to decimal strings before JSON parsing and returns them as strings. This avoids silently rounding the original timestamp.

## Access and limitations

According to Massive's endpoint documentation, Stocks Basic and Stocks Starter do not include this endpoint; Stocks Developer provides 15-minute delayed data and Stocks Advanced provides real-time data. The route does not attempt to bypass plan restrictions. A 401/403 response is mapped to a safe upstream credential/entitlement error.

This endpoint covers US equities; it is not an NSE/BSE feed.

## Verification

Run the web workspace tests:

`pnpm --filter @corleon/web test`

The unit tests cover ticker validation, missing credentials, request URL construction, secret redaction, no-result responses, upstream throttling, malformed payloads, and exact timestamp preservation.
