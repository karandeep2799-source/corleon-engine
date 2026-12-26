# CoinSwitch Trading Integration

This integration connects CoinSwitch PRO Spot v2, Futures v2, and HFT to Corleon Engine.

## Required server environment

Set these only in the server-side Vercel project environment. Never expose them with a `NEXT_PUBLIC_` prefix.

- `COINSWITCH_API_KEY`: 64-character hex Ed25519 public key.
- `COINSWITCH_SECRET_KEY`: 64-character hex Ed25519 private seed.
- `COINSWITCH_LIVE_TRADING_ENABLED`: keep `false` until the owner has completed credential, account, risk-limit, and reconciliation checks.
- `COINSWITCH_TRADING_OWNER_USER_ID`: exact authenticated Corleon user ID allowed to place orders.
- `COINSWITCH_MAX_ORDER_NOTIONAL_INR`: positive numeric cap for INR-quoted Spot orders.
- `COINSWITCH_MAX_ORDER_NOTIONAL_USDT`: positive numeric cap for USDT Spot, Futures, and HFT orders.

## API

All endpoints require a signed-in Corleon session.

- `GET /api/integrations/coinswitch?action=status`
- `GET /api/integrations/coinswitch?action=spot-portfolio`
- `GET /api/integrations/coinswitch?action=spot-open-orders`
- `GET /api/integrations/coinswitch?action=futures-wallet`
- `GET /api/integrations/coinswitch?action=futures-positions&symbol=BTCUSDT`
- `GET /api/integrations/coinswitch?action=hft-positions&symbol=BTCUSDT`

Order placement is a signed-in owner-only operation and requires live trading to be explicitly enabled. The API accepts limit orders only. Each request must carry a unique UUID `clientOrderId`; the same ID and same payload replay the stored result rather than placing a second order.

Example request:

```json
{
  "surface": "spot",
  "clientOrderId": "8a6a7e62-7a64-4a1c-aad2-7a5d6c4f9d11",
  "symbol": "BTC/INR",
  "exchange": "coinswitchx",
  "side": "buy",
  "quantity": 0.0001,
  "price": 5000000
}
```

For HFT, include `positionIdx` (0 one-way, 1 long hedge, 2 short hedge). HFT is a futures surface, not a Spot API. CoinSwitch Options remains out of scope because it is a private beta.

## Operational safety

- Never automatically retry a timed-out order with a new client order ID. The order may have reached the exchange.
- Treat `UNKNOWN` as requiring reconciliation against CoinSwitch order history before further action.
- The configured notional cap is a hard gate, not a recommendation.
- Spot only accepts limit orders in this integration. Futures/HFT limit orders are used to make pre-trade notional checks possible.
- HFT account settlement currency is locked by the first successful funds transfer. This integration does not move funds automatically.
- Validate instrument precision, minimum order quantity, and tick size against CoinSwitch Trade Info / Instrument Info before enabling live trading.
- Use CoinSwitch private order-update streams or reconciliation polling to advance submitted orders to terminal fill/cancel states.

## Deployment checklist

1. Apply the Prisma migration with `pnpm prisma:deploy`.
2. Set the environment variables above in Vercel Preview first.
3. Verify credentials with read-only portfolio, balance, and position endpoints.
4. Set conservative INR and USDT notional caps.
5. Confirm the owner user ID.
6. Enable live trading only after manual verification and a small, owner-approved order.
7. Monitor the exchange order state and Corleon audit records continuously.
