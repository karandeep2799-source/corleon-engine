import { randomUUID } from "node:crypto";
import { evaluateOrder } from "./risk.js";
import type { AccountRiskState, ExecutionAdapter, MarketDataProvider, OrderRequest, RiskLimits, TradeSignal, TradingMode, TradingRiskStore } from "./types.js";
export interface TradingStrategy { readonly id: string; generate(snapshot: Awaited<ReturnType<MarketDataProvider["getSnapshot"]>>): TradeSignal | null; }
export interface BotRuntime { botId: string; mode: TradingMode; risk: RiskLimits; strategy: TradingStrategy; marketData: MarketDataProvider; execution: ExecutionAdapter; getAccountRiskState(): Promise<AccountRiskState>; riskStore?: TradingRiskStore; accountKey?: string; sizeOrder(signal: TradeSignal): Promise<{ quantity: number; stopLossPrice?: number }>; }
export interface BotRunResult { botId: string; symbol: string; signal: TradeSignal | null; order: Awaited<ReturnType<ExecutionAdapter["submitOrder"]>> | null; riskRejection?: string; }
export async function runBotOnce(runtime: BotRuntime, symbol: string): Promise<BotRunResult> {
  const snapshot = await runtime.marketData.getSnapshot(symbol); const signal = runtime.strategy.generate(snapshot);
  if (!signal) return { botId: runtime.botId, symbol, signal: null, order: null };
  const size = await runtime.sizeOrder(signal);
  const order: OrderRequest = { clientOrderId: `corleon-${runtime.botId}-${randomUUID()}`, symbol, side: signal.side, quantity: size.quantity, referencePrice: snapshot.markPrice, stopLossPrice: size.stopLossPrice, mode: runtime.mode };
  if (runtime.riskStore && !runtime.accountKey) throw new Error("accountKey is required when durable risk storage is configured.");
  const decision = runtime.riskStore
    ? await runtime.riskStore.reserveOrder({ accountKey: runtime.accountKey!, order, signal, limits: runtime.risk })
    : evaluateOrder({ signal, order, limits: runtime.risk, account: await runtime.getAccountRiskState() });
  if (!decision.allowed) return { botId: runtime.botId, symbol, signal, order: null, riskRejection: decision.reason };
  try {
    const result = await runtime.execution.submitOrder(order);
    if (runtime.riskStore) await runtime.riskStore.recordOrderResult({ clientOrderId: order.clientOrderId, accepted: result.accepted, orderId: result.orderId, protectiveOrderId: result.protectiveOrderId, status: result.status, message: result.message });
    return { botId: runtime.botId, symbol, signal, order: result };
  } catch (error) {
    if (runtime.riskStore) {
      const message = error instanceof Error ? error.message : "Unknown exchange submission error";
      await runtime.riskStore.recordUnknownSubmission(order.clientOrderId, message).catch(() => undefined);
    }
    throw error;
  }
}
