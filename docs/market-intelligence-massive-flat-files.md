# Corleon Market Intelligence — Massive Flat Files

## Scope

The Market Intelligence workspace at `/market-intelligence` provides a read-only file explorer for Massive U.S. stock historical flat files. It supports daily aggregates, minute aggregates, trades, and quotes. It does not execute trades, download full datasets into application memory, or redistribute provider data.

## Configuration

Set these encrypted server-side environment variables in Vercel:

| Variable | Required | Default |
| --- | --- | --- |
| `MASSIVE_S3_ACCESS_KEY_ID` | Yes | — |
| `MASSIVE_S3_SECRET_ACCESS_KEY` | Yes | — |
| `MASSIVE_S3_ENDPOINT` | No | `https://files.massive.com` |
| `MASSIVE_S3_BUCKET` | No | `flatfiles` |
| `MASSIVE_S3_REGION` | No | `us-east-1` |
| `CORLEON_AI_ACCESS_TOKEN` | Yes for file listing | Existing Corleon protected-workspace token |

Obtain the S3 access key and secret from the Massive dashboard. Never place them in browser storage, client-side variables, source control, or logs. The UI reuses the existing Corleon access token from the current browser session; it is not a Massive credential.

## Endpoints

- `GET /api/market-data/status`: public, non-secret configuration and capability status.
- `GET /api/market-data/files?dataset=day_aggs&date=YYYY-MM-DD`: protected S3 ListObjectsV2 request for one dataset and trade date.

Allowed dataset IDs: `day_aggs`, `minute_aggs`, `trades`, `quotes`.

The API lists metadata only (key, byte size, last modified). It deliberately does not proxy large CSV downloads through a serverless function. A separate durable ingestion worker and object-storage destination should be added before bulk ingestion.

## Data semantics and controls

- Massive stock flat files are unadjusted for splits, dividends, and other corporate actions. Adjust data before calculating total returns or running adjusted-price backtests.
- Timestamps are Unix UTC. Convert to America/New_York explicitly for market-session analysis.
- Flat files are generated after the full market session and are generally finalized around 11:00 AM Eastern Time the following day.
- Subscription entitlements and exchange-data licensing apply. Verify rights before customer display or redistribution.
- Historical analytics only. This integration does not enable order routing or live trading.

## Validation checklist

1. Set the four required access variables in a non-production preview environment.
2. Confirm `/api/market-data/status` reports `configured: true`.
3. Open `/market-intelligence`, enter the existing Corleon workspace token, and inspect a known trade date.
4. Verify a permitted dataset returns object metadata and an unauthorized request returns HTTP 401.
5. Run repository CI (lint, typecheck, tests, build) before merging or promoting.
