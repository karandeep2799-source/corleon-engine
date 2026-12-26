import test from "node:test";
import assert from "node:assert/strict";
import { TradingBotSupervisor } from "./worker.ts";
import type { BotRuntime } from "./engine.ts";
import type { TradingRiskStore } from "./types.ts";

function fixture(reconcile: () => Promise<any>) {
  let marketReads = 0;
  const store: TradingRiskStore = {
    reserveOrder: async () => ({ allowed: false, reason: "unused" }),
    recordOrderResult: async () => {},
    recordUnknownSubmission: async () => {},
    reconcileOrder: async () => {},
    updateAccountExposure: async () => {},
  };
  const runtime: BotRuntime = {
    botId: "test-bot",
    mode: "paper",
    risk: { maxOrderNotional: 100, maxPositionNotional: 100, maxOpenPositions: 1, maxDailyLoss: 10, maxSignalAgeMs: 30_000, requireStopLoss: true },
    strategy: { id: "no-op", generate: () => null },
    marketData: { getSnapshot: async (symbol) => { marketReads += 1; return { symbol, markPrice: 10, observedAt: new Date().toISOString(), source: "hypertracker" }; } },
    execution: { submitOrder: async () => ({ accepted: false, status: "rejected", message: "unused" }) },
    getAccountRiskState: async () => ({ openPositions: 0, currentPositionNotional: 0, realizedPnlToday: 0, tradingHalted: false }),
    riskStore: store,
    accountKey: "account-1",
    sizeOrder: async () => ({ quantity: 1, stopLossPrice: 9 }),
  };
  const supervisor = new TradingBotSupervisor({
    enabled: true,
    mode: "paper",
    intervalMs: 5_000,
    bots: [{ runtime, symbols: ["BTC"], reconciler: { reconcile } }],
  });
  return { supervisor, getMarketReads: () => marketReads };
}

test("automated worker reconciles account before evaluating a symbol", async () => {
  let reconciled = 0;
  const f = fixture(async () => {
    reconciled += 1;
    return { account: { openPositions: 0, currentPositionNotional: 0, realizedPnlToday: 0, tradingHalted: false }, terminalOrders: [] };
  });
  const cycle = await f.supervisor.runCycle();
  assert.equal(reconciled, 1);
  assert.equal(f.getMarketReads(), 1);
  assert.equal(cycle.results.length, 1);
  assert.equal(cycle.skipped.length, 0);
});

test("automated worker fails closed when venue reconciliation fails", async () => {
  const f = fixture(async () => { throw new Error("venue timeout"); });
  const cycle = await f.supervisor.runCycle();
  assert.equal(f.getMarketReads(), 0);
  assert.equal(cycle.results.length, 0);
  assert.match(cycle.skipped[0]?.reason ?? "", /reconciliation failed/);
});

test("concurrent cycle calls share one active cycle", async () => {
  let reconciled = 0;
  const f = fixture(async () => {
    reconciled += 1;
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { account: { openPositions: 0, currentPositionNotional: 0, realizedPnlToday: 0, tradingHalted: false }, terminalOrders: [] };
  });
  const [a, b] = await Promise.all([f.supervisor.runCycle(), f.supervisor.runCycle()]);
  assert.equal(reconciled, 1);
  assert.equal(a.startedAt, b.startedAt);
});
