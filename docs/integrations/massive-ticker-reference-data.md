# Massive ticker reference-data integration

Corleon stores Massive's reference ticker catalogue in PostgreSQL. It is security-master/reference data, not a quote or trade feed.

## Configuration

- `MASSIVE_API_KEY`: Massive API key; server-side only.
- `MASSIVE_SYNC_SECRET` (or existing `CRON_SECRET`): bearer secret required for catalogue ingestion.

Never expose either value to client-side code or commit populated environment files.

## Apply schema

Run the normal Prisma migration deployment after review:

```bash
pnpm prisma:deploy
pnpm prisma:generate
```

No production migration is run automatically by this integration.

## Ingest

Send an authenticated POST to `/api/market/tickers`:

```bash
curl -X POST "$APP_URL/api/market/tickers" \
  -H "Authorization: Bearer $MASSIVE_SYNC_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"market":"stocks","active":true,"maxPages":5}'
```

The response includes `hasMore` and `nextCursor`. Submit subsequent requests with that cursor until `hasMore` is false. Omit `market` to ingest all markets. Use `active:false` to ingest delisted securities separately.

## Search

`GET /api/market/tickers?q=apple&market=stocks&page=1&pageSize=50`

Optional filters: `market`, `type`, `exchange`, and `active`. Results are read from Corleon's database, not proxied from Massive.

## Operational notes

- Upserts are idempotent on (market, ticker).
- Each sync request is capped at 20 pages; use the returned cursor to resume.
- The API key is added only to server-side requests.
- Do not treat ticker presence as proof of current tradability; check `active` and source freshness.
- This integration does not place orders or execute trades.
