import type { AccountRiskState, OrderRequest, RiskLimits, TradeSignal } from "./types.js";
export type RiskDecision = { allowed: true; notional: number } | { allowed: false; reason: string };
export function evaluateOrder(input: { signal: TradeSignal; order: OrderRequest; limits: RiskLimits; account: AccountRiskState; now?: number }): RiskDecision {
  const { signal, order, limits, account } = input; const now = input.now ?? Date.now();
  if (account.tradingHalted) return { allowed: false, reason: "Trading is halted for this account." };
  if (order.symbol !== signal.symbol || order.side !== signal.side) return { allowed: false, reason: "Order symbol and side must match the originating signal." };
  if (!Number.isInteger(account.openPositions) || account.openPositions < 0 || !Number.isFinite(account.realizedPnlToday) || !Number.isFinite(account.currentPositionNotional) || account.currentPositionNotional < 0 || !Number.isFinite(account.reservedOrderNotional ?? 0) || (account.reservedOrderNotional ?? 0) < 0 || !Number.isInteger(account.reservedOpenOrders ?? 0) || (account.reservedOpenOrders ?? 0) < 0) return { allowed: false, reason: "Account exposure state is invalid." };
  if (!Number.isFinite(order.quantity) || order.quantity <= 0) return { allowed: false, reason: "Order quantity must be positive and finite." };
  if (!Number.isFinite(order.referencePrice) || order.referencePrice <= 0) return { allowed: false, reason: "Reference price must be positive and finite." };
  if (!Number.isFinite(signal.confidence) || signal.confidence < 0 || signal.confidence > 1) return { allowed: false, reason: "Signal confidence must be between 0 and 1." };
  if (!Number.isFinite(limits.maxOrderNotional) || limits.maxOrderNotional <= 0 || !Number.isFinite(limits.maxPositionNotional) || limits.maxPositionNotional <= 0 || !Number.isFinite(limits.maxDailyLoss) || limits.maxDailyLoss <= 0) return { allowed: false, reason: "Positive order, position and daily-loss limits must be configured." };
  if (!Number.isFinite(limits.maxSignalAgeMs) || limits.maxSignalAgeMs <= 0) return { allowed: false, reason: "maxSignalAgeMs must be positive and finite." };
  if (!Number.isFinite(limits.maxOpenPositions) || limits.maxOpenPositions < 1) return { allowed: false, reason: "maxOpenPositions must be at least 1." };
  const signalTime = Date.parse(signal.generatedAt);
  if (!Number.isFinite(signalTime) || now - signalTime > limits.maxSignalAgeMs || signalTime > now + 5000) return { allowed: false, reason: "Signal is stale or has an invalid timestamp." };
  if (account.realizedPnlToday <= -limits.maxDailyLoss) return { allowed: false, reason: "Daily loss limit reached." };
  if (account.openPositions + (account.reservedOpenOrders ?? 0) >= limits.maxOpenPositions) return { allowed: false, reason: "Maximum open-position count reached." };
  const notional = order.quantity * order.referencePrice;
  if (!Number.isFinite(notional) || notional > limits.maxOrderNotional) return { allowed: false, reason: "Order exceeds maxOrderNotional." };
  if (account.currentPositionNotional + (account.reservedOrderNotional ?? 0) + notional > limits.maxPositionNotional) return { allowed: false, reason: "Order would exceed maxPositionNotional." };
  if (limits.requireStopLoss && (order.stopLossPrice === undefined || !Number.isFinite(order.stopLossPrice) || order.stopLossPrice <= 0)) return { allowed: false, reason: "A valid protective stop-loss is required." };
  if (order.side === "buy" && order.stopLossPrice !== undefined && order.stopLossPrice >= order.referencePrice) return { allowed: false, reason: "A buy-side stop-loss must be below reference price." };
  if (order.side === "sell" && order.stopLossPrice !== undefined && order.stopLossPrice <= order.referencePrice) return { allowed: false, reason: "A sell-side stop-loss must be above reference price." };
  return { allowed: true, notional };
}
