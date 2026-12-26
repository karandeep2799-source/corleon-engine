# Corleon Binance Spot Execution Worker

Standalone Node.js 22+ worker for authenticated Binance Spot orders. It is separate from Vercel serverless functions because continuous trading requires a persistent worker and durable storage.

## Safety defaults

- Live trading is **OFF** unless `BINANCE_LIVE_TRADING_ENABLED=true`.
- Live mode also requires the exact acknowledgement value in `TRADING_ACKNOWLEDGEMENT`.
- Spot only. The implementation has no Futures, margin, leverage, transfer, or withdrawal methods.
- ₹100,000 maximum capital, ₹500 risk budget per trade, ₹2,000 daily realized-loss circuit breaker, ₹100 USDT per-order ceiling, one position by default.
- Market entries are guarded by spread, stale-data, exchange symbol status, lot-size and notional checks.
- Credentials are read only from environment variables. Never place them in source control, logs, chat, or browser code.
- Worker state is append-only JSONL and MUST live on persistent encrypted storage. The worker currently manages its own single-process position state; do not run multiple replicas.

## Required production setup

1. Deploy this directory as a persistent Node.js worker with a durable encrypted volume mounted at `STATE_DIR`.
2. Set `BINANCE_API_KEY` and `BINANCE_API_SECRET` in the host's secret manager. Use a dedicated API key with Spot trading only, withdrawals disabled, and IP allowlisting for the worker's static egress IP.
3. Set `INR_PER_USDT` to a verified current conversion rate. Refresh it before starting a session; it is intentionally not guessed or fetched from an untrusted source.
4. Set `MAX_ORDER_QUOTE_USDT` to a deliberately small amount and review symbol selection. Configure `SYMBOLS` as USDT-quoted Spot pairs only.
5. Verify the Binance account is dedicated to this bot. The capital cap is enforced against configured INR conversion and free USDT balance, not against unrelated holdings in other quote assets.
6. Start with `BINANCE_LIVE_TRADING_ENABLED=false`, validate health and logs, then explicitly enable live mode in the host secret manager and restart the worker only after independent review.
7. Test emergency stop by stopping the worker and disabling Spot trading permission at Binance. Reconcile open balances and orders manually before restart.

## Run

```sh
cp .env.example .env
# Fill values in your secret manager; do not commit .env
node src/server.js
node src/worker.js
```

`npm test` / `node --test` runs deterministic risk-control tests. `GET /health` reports readiness only; it does not expose balances or secrets.

## Important limitations requiring operator controls

This initial execution engine uses market orders and software-managed stop/target monitoring. It does not place exchange-native OCO protective orders. If the worker, network, or exchange is unavailable, local stop/target monitoring cannot run. Do not treat this as unattended, fully protected production trading. Use a dedicated low-balance sub-account, keep live trading disabled until exchange-native protective orders, restart reconciliation, durable position recovery, and operational alerting have been independently tested.

The worker does not infer actual INR capital from the whole Binance account. It uses the configured INR/USDT rate and free USDT balance as conservative order-sizing inputs. Daily realized-loss accounting covers only trades recorded by this worker; it cannot account for manual trades or other bots.

## Corleon integration

Host as a separate persistent service and route internal authenticated status/commands through a private network. Do not run the worker inside a Vercel request handler or expose Binance credentials to the Next.js application.
