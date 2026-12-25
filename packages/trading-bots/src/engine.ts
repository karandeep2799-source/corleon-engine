import { randomUUID } from "node:crypto";
import { evaluateOrder } from "./risk.js";
import type { AccountRiskState, ExecutionAdapter, MarketDataProvider, OrderRequest, RiskLimits, TradeSignal, TradingMode } from "./types.js";
export interface TradingStrategy { readonly id: string; generate(snapshot: Awaited<ReturnType<MarketDataProvider["getSnapshot"]>>): TradeSignal | null; }
export interface BotRuntime { botId: string; mode: TradingMode; risk: RiskLimits; strategy: TradingStrategy; marketData: MarketDataProvider; execution: ExecutionAdapter; getAccountRiskState(): Promise<AccountRiskState>; riskStore?: TradingRiskStore; accountKey?: string; sizeOrder(signal: TradeSignal): Promise<{ quantity: number; stopLossPrice?: number }>; }
export interface BotRunResult { botId: string; symbol: string; signal: TradeSignal | null; order: Awaited<ReturnType<ExecutionAdapter["submitOrder"]>> | null; riskRejection?: string; }
export async function runBotOnce(runtime: BotRuntime, symbol: string): Promise<BotRunResult> {
  const snapshot = await runtime.marketData.getSnapshot(symbol); const signal = runtime.strategy.generate(snapshot);
  if (!signal) return { botId: runtime.botId, symbol, signal: null, order: null };
  const size = await runtime.sizeOrder(signal);
  const order: OrderRequest = { clientOrderId: `corleon-${runtime.botId}-${randomUUID()}`, symbol, side: signal.side, quantity: size.quantity, referencePrice: snapshot.markPrice, stopLossPrice: size.stopLossPrice, mode: runtime.mode };
  const decision = runtime.riskStore && runtime.accountKey\n    ? await runtime.riskStore.reserveOrder({ accountKey: runtime.accountKey, order, signal, limits: runtime.risk })\n    : evaluateOrder({ signal, order, limits: runtime.risk, account: await runtime.getAccountRiskState() });
  if (!decision.allowed) return { botId: runtime.botId, symbol, signal, order: null, riskRejection: decision.reason };
  try {\n    const result = await runtime.execution.submitOrder(order);\n    if (runtime.riskStore) await runtime.riskStore.recordOrderResult({ clientOrderId: order.clientOrderId, accepted: result.accepted, orderId: result.orderId, status: result.status, message: result.message });\n    return { botId: runtime.botId, symbol, signal, order: result };\n  } catch (error) {\n    if (runtime.riskStore) {\n      const message = error instanceof Error ? error.message : "Unknown exchange submission error";\n      await runtime.riskStore.recordUnknownSubmission(order.clientOrderId, message).catch(() => undefined);\n    }\n    throw error;\n  }
}
