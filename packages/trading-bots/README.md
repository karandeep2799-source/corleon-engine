# Corleon Trading Bots

Server-side, exchange-agnostic trading runtime. HyperTracker remains the market-intelligence source; Hyperliquid is the first supported execution venue.

## Components

- HyperTracker authenticated market-data client with configurable endpoint/auth contract.
- Funding-extreme candidate strategy.
- Hyperliquid execution adapter using the community-maintained, typed `@nktkas/hyperliquid` SDK and `viem` local account signer.
- IOC limit execution with configurable maximum slippage; instrument metadata is fetched from Hyperliquid and size/price are rounded to venue precision. Filled entries with a stop-loss request immediately receive a reduce-only market-trigger stop order. If stop registration fails, the adapter attempts a reduce-only emergency IOC close and surfaces an unknown state if that close cannot be confirmed.
- PostgreSQL-backed account risk state, durable order reservations, idempotent client order IDs, order submission outcomes and a persistent account kill switch.
- Atomic risk reservations under PostgreSQL serializable transactions, including in-flight order notional and pending position slots so concurrent workers cannot independently consume the same position capacity.
- Tests for risk boundaries and kill-switch behavior.

## Environment

Copy `.env.example` into the server's secret-management configuration. Keep the agent wallet private key server-side; never send it to a browser, logs, Git, or a client response.

The adapter defaults to Hyperliquid testnet. Use `mode: "testnet"` to send test orders. Use `mode: "live"` only with both `HYPERLIQUID_TESTNET=false` and `CORLEON_ENABLE_LIVE_TRADING=true`. Paper mode must use `PaperExecutionAdapter`; the exchange adapter refuses paper orders. A Hyperliquid agent wallet must first be approved by the master account. The configured account address identifies the master account for operator reconciliation; the agent wallet signs the orders.

## Runtime wiring

Create a Prisma client and a `PrismaTradingRiskStore`, then pass `riskStore` and a stable `accountKey` to `runBotOnce`. Continue to supply the account's current exposure through `updateAccountExposure` from a trusted exchange reconciliation job. A reserved order remains reserved after an accepted or ambiguous submission; release it only after exchange reconciliation confirms a terminal outcome with `reconcileOrder`. The persistent kill switch is controlled through `setTradingHalted`.

## Operational safeguards

- The adapter uses IOC limit orders bounded by a slippage ceiling; it does not blindly retry exchange submissions.
- A timeout or uncertain response is persisted as `UNKNOWN` and retains its notional reservation. Reconcile by client order ID before any retry.
- The durable risk store serializes concurrent reservations and blocks duplicate client order IDs.
- Account exposure and realized daily PnL must be refreshed from venue state; do not treat a local estimate as exchange truth.
- Keep API-wallet permissions minimal and separate from the master wallet. Never grant withdrawal permissions to a trading agent.
- Start with testnet, validate symbol/size/price behavior and order reconciliation, then explicitly approve any mainnet activation. Creating this integration does not place an order or enable live execution by itself.
