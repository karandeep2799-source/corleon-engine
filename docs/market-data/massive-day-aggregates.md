# Massive Day Aggregates — Corleon Market Data Foundation

Status: architecture specification; implementation is intentionally staged behind review.

## Goal

Add Massive's daily U.S. equity aggregates as the historical-data layer of Corleon Wealth & Market Intelligence. Keep this inside the existing monorepo and Next.js application. Do not create a second app, enable brokerage execution, or change production deployment settings as part of this work.

## Existing repository conventions

- Web application: `apps/web` (Next.js App Router).
- Shared packages: `packages/*`.
- Prisma schema: `prisma/schema.prisma`.
- Package manager: pnpm workspaces + Turborepo.
- Database: PostgreSQL through Prisma.
- Preserve the existing AI Command Center, payment, ledger, and portfolio modules.

## Product placement

Add a **Markets** area to the existing Corleon workspace navigation, grouped under Wealth:

1. Market Overview — latest successfully ingested session, market-data freshness, major index/watchlist summary.
2. Equities — symbol search, instrument detail and daily OHLCV history.
3. Screener — deterministic filters for price change, traded volume and transaction count.
4. Watchlists — user-managed symbol groups.
5. Portfolio Analytics — historical valuation and benchmark comparisons, only when holdings and corporate-action treatment are available.
6. Data Operations — ingestion runs, file date, row counts, validation failures and backfill status.

The Markets area must show an explicit “historical end-of-day data” label. Do not imply that this flat-file feed is real-time.

## Proposed package boundaries

```text
packages/market-data/
  src/
    providers/massive/
      config.ts
      s3-client.ts
      day-aggregates-parser.ts
      day-aggregates-mapper.ts
    ingestion/
      run-ingestion.ts
      checkpoints.ts
      retry-policy.ts
    validation/
      aggregate-validation.ts
      quarantine.ts
    domain/
      aggregate.ts
      trading-session.ts
    analytics/
      returns.ts
      volume.ts
    index.ts
  tests/
  README.md

apps/web/app/api/market-data/
  status/route.ts
  aggregates/route.ts
  symbols/[ticker]/history/route.ts
  screener/route.ts
  ingestion/route.ts

apps/web/app/markets/
  page.tsx
  equities/[ticker]/page.tsx
  screener/page.tsx
  watchlists/page.tsx
  operations/page.tsx

docs/market-data/
  massive-day-aggregates.md
```

Keep provider-specific S3 access server-side. UI routes call domain services, not the provider SDK directly. The ingestion endpoint must be protected by the repository's established authorization/cron-secret pattern; never expose S3 credentials or provider secrets to browsers.

## Source contract

Massive documents the flat file as `S3 /stocks/day-aggregates`, with one daily aggregate per U.S. equity symbol. Fields:

- `ticker`: exchange symbol.
- `open`, `high`, `low`, `close`: numeric prices.
- `volume`: numeric trading volume.
- `transactions`: integer transaction count.
- `window_start`: Unix timestamp in **nanoseconds**.

The feed is end-of-day, updated at 11:00 a.m. ET with the previous day's data. Access is plan-dependent: Basic does not include it; Starter, Developer, Advanced and Business include it. Documented history is 5 years for Starter, 10 years for Developer, and all available history for Advanced and Business; the source says records date back to September 10, 2003.

Important timestamp rule: Massive states that, from 2026-12-07, `window_start` is 9:00 p.m. ET on the evening before the file's date, when the overnight session opens. Never derive the file's trading date by treating this timestamp as a UTC calendar date. Persist the source file date separately and implement a tested session-date resolver using the provider's published semantics. Retain the raw nanosecond value losslessly (e.g. as a decimal string / BigInt-compatible representation); JavaScript Date has millisecond precision only.

## Data model principles

Before adding Prisma models, inspect and extend the existing schema without renaming or changing unrelated financial models. Proposed entities:

- `MarketInstrument`: normalized ticker, exchange/asset metadata and active status.
- `DailyAggregate`: instrument, source, source file date, session date, raw `windowStartNs`, OHLC, volume, transaction count, ingest timestamp.
- `MarketIngestionRun`: provider, file date, status, started/finished times, row counts and error summary.
- `MarketIngestionCheckpoint`: provider + dataset + file date cursor and completion state.

Use a unique key that prevents duplicate ingestion for the same provider, instrument and source/session date. Store price/volume values with appropriate PostgreSQL Decimal precision; do not use binary floating-point for persisted financial values. Keep raw source identifiers and provenance. Do not overwrite a previously accepted row silently: record corrections/revisions and make the policy explicit.

## Ingestion lifecycle

1. Determine eligible file date from the provider's documented availability window.
2. Acquire a distributed lock / unique run claim so concurrent cron invocations cannot process the same file twice.
3. Download the file using server-only credentials and stream it; do not load the entire dataset into memory.
4. Parse rows with strict schema checks.
5. Validate ticker, finite positive OHLC values, OHLC relationships, non-negative volume, integer non-negative transactions, and timestamp range. Quarantine invalid rows with reason codes.
6. Resolve the market session date using source file date and the post-2026-12-07 overnight-session rule.
7. Upsert in bounded transactions with idempotency keys; checkpoint only after durable batch commit.
8. Mark the run successful only after the complete file is processed and counts reconcile.
9. Expose freshness and failures in Data Operations; retry transient network failures with bounded exponential backoff and jitter.
10. Support controlled historical backfills with rate/concurrency limits and resumable checkpoints.

A partial file must never be reported as a successful complete ingestion. A failed run must be safely resumable.

## API contract

- `GET /api/market-data/status`: source configuration state (no secrets), latest complete file date, freshness, latest run and row counts.
- `GET /api/market-data/aggregates?ticker=...`: validated, paginated daily aggregates with date range and sort constraints.
- `GET /api/market-data/symbols/:ticker/history`: symbol history for charting.
- `GET /api/market-data/screener`: bounded, allowlisted filters and stable pagination.
- `POST /api/market-data/ingestion`: protected internal trigger; never publicly callable without authorization.

All endpoints validate inputs, cap page sizes/date ranges, return consistent error envelopes, and avoid leaking provider credentials or raw exception details.

## Dashboard layout

Desktop:
- Sidebar: existing Corleon navigation; Markets nested under Wealth.
- Page header: Markets / U.S. Equities with session date and “End-of-day” indicator.
- First row: latest session, symbols loaded, data freshness, ingestion health.
- Main panel: searchable ticker table with close, daily change, volume and transactions.
- Secondary panel: watchlist and ingestion status.
- Symbol detail: OHLC summary, daily candlestick/line chart, volume bars, date-range controls and provenance.

Mobile:
- Collapse sidebar using the existing responsive navigation pattern.
- Stack summary cards and charts vertically.
- Keep ticker search and date-range controls accessible.
- Use horizontally scrollable data tables only when a compact card view would lose essential columns.

UI must distinguish “no data”, “provider not configured”, “stale data”, “loading”, and “ingestion failed”; never display fabricated market values or sample prices as live data.

## Security, reliability and compliance

- Server-only secrets; no credentials in client bundles, logs, screenshots or committed files.
- Protect ingestion with authorization, replay protection and rate limiting.
- Apply tenant/user authorization to watchlists and portfolio views.
- Read-only market data only; no order placement, brokerage connectivity or payment execution.
- Audit ingestion triggers and administrative backfills.
- Use bounded retries, timeouts, file-size limits, parser limits and quarantine.
- Observe data freshness, ingestion duration, row counts, rejected rows and retry counts.
- Keep retention and provider licensing/redistribution terms under review before exposing data to end users.

## Test and release gates

Required automated tests:
- nanosecond timestamp parsing without precision loss;
- pre- and post-2026-12-07 session-date interpretation;
- malformed CSV/row handling and quarantine reason codes;
- OHLC and numeric validation;
- duplicate/retry idempotency;
- interrupted batch recovery and checkpoint correctness;
- concurrent run exclusion;
- pagination and invalid filter rejection;
- authorization on ingestion and tenant-scoped watchlists;
- stale/missing provider configuration UI states.

Release sequence:
1. Implement package and unit tests.
2. Add schema migration; review generated SQL and apply only through the approved migration process.
3. Add protected API routes.
4. Add Markets UI and responsive/accessibility checks.
5. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.
6. Verify in preview with provider credentials configured in the secret manager.
7. Obtain explicit approval before production migration, deployment, or enabling scheduled ingestion.

## Official source

https://massive.com/docs/flat-files/stocks/day-aggregates.md
