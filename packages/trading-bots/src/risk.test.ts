import test from "node:test";
import assert from "node:assert/strict";
import { evaluateOrder } from "./risk.ts";
import type { AccountRiskState, OrderRequest, RiskLimits, TradeSignal } from "./types.ts";

const now = Date.now();
const signal: TradeSignal = {
  strategyId: "test",
  symbol: "BTC",
  side: "buy",
  confidence: 0.9,
  referencePrice: 100,
  rationale: ["unit test"],
  generatedAt: new Date(now).toISOString(),
};
const order: OrderRequest = {
  clientOrderId: "test-order-1",
  symbol: "BTC",
  side: "buy",
  quantity: 1,
  referencePrice: 100,
  stopLossPrice: 95,
  mode: "paper",
};
const limits: RiskLimits = {
  maxOrderNotional: 500,
  maxPositionNotional: 1_000,
  maxOpenPositions: 3,
  maxDailyLoss: 100,
  maxSignalAgeMs: 30_000,
  requireStopLoss: true,
};
const account: AccountRiskState = {
  openPositions: 0,
  currentPositionNotional: 0,
  reservedOrderNotional: 0,
  realizedPnlToday: 0,
  tradingHalted: false,
};

test("allows an order inside configured risk limits", () => {
  assert.deepEqual(evaluateOrder({ signal, order, limits, account, now }), { allowed: true, notional: 100 });
});

test("rejects an order when persisted reservations exhaust position capacity", () => {
  const decision = evaluateOrder({
    signal,
    order,
    limits: { ...limits, maxPositionNotional: 150 },
    account: { ...account, reservedOrderNotional: 60 },
    now,
  });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) assert.match(decision.reason, /maxPositionNotional/);
});

test("rejects stale signals", () => {
  const decision = evaluateOrder({
    signal: { ...signal, generatedAt: new Date(now - 60_000).toISOString() },
    order,
    limits,
    account,
    now,
  });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) assert.match(decision.reason, /stale/);
});

test("rejects mismatched signal and order sides", () => {
  const decision = evaluateOrder({ signal, order: { ...order, side: "sell" }, limits, account, now });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) assert.match(decision.reason, /must match/);
});

test("rejects trading when the durable kill switch is enabled", () => {
  const decision = evaluateOrder({ signal, order, limits, account: { ...account, tradingHalted: true }, now });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) assert.match(decision.reason, /halted/);
});

test("reserves pending order slots against the open-position limit", () => {
  const decision = evaluateOrder({
    signal,
    order,
    limits: { ...limits, maxOpenPositions: 1 },
    account: { ...account, reservedOpenOrders: 1 },
    now,
  });
  assert.equal(decision.allowed, false);
  if (!decision.allowed) assert.match(decision.reason, /Maximum open-position count/);
});
