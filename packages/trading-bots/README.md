# Corleon Trading Bots

Exchange-agnostic trading runtime. HyperTracker supplies market intelligence; a separate venue adapter submits orders.

## Included
- Authenticated HyperTracker HTTP client with configurable authentication and endpoint path.
- Funding-extreme candidate strategy.
- Explicit strategy sizing boundary; no implicit account allocation.
- Per-order notional, aggregate exposure, open-position, daily-loss, signal-freshness and stop-loss checks.
- Client order identifiers and live/paper mode contract.

## Live integration requirements
The package does not guess HyperTracker's undocumented endpoint path, response schema, auth header, exchange, or signing protocol. The default market-data path is a placeholder; configure the exact documented endpoint before production use. Implement an exchange-specific ExecutionAdapter against the selected venue's official API, including precision rules, reduce-only semantics, order reconciliation, and safe retry handling. Never retry an ambiguous submission without reconciling by client order ID.

Store credentials only in server-side secret management. Use separate read-only and trade-enabled credentials where supported. Enforce durable account-level kill switch and loss limits in shared storage. Persist signals, risk decisions, orders, exchange responses and fills. Test venue integration against sandbox/testnet before granting live permissions.

Live mode is supported by the order contract; this package does not activate an account or place orders on installation.
