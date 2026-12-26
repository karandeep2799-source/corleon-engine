export type TradingMode = "live" | "testnet" | "paper";
export type Side = "buy" | "sell";
export interface MarketSnapshot { symbol: string; markPrice: number; indexPrice?: number; fundingRate?: number; openInterest?: number; longShortRatio?: number; observedAt: string; source: "hypertracker"; raw?: unknown; }
export interface TradeSignal { strategyId: string; symbol: string; side: Side; confidence: number; referencePrice: number; rationale: string[]; generatedAt: string; }
export interface RiskLimits { maxOrderNotional: number; maxPositionNotional: number; maxOpenPositions: number; maxDailyLoss: number; maxSignalAgeMs: number; requireStopLoss: boolean; }
export interface AccountRiskState { openPositions: number; currentPositionNotional: number; reservedOrderNotional?: number; reservedOpenOrders?: number; realizedPnlToday: number; tradingHalted: boolean; }
export interface OrderRequest { clientOrderId: string; symbol: string; side: Side; quantity: number; referencePrice: number; stopLossPrice?: number; reduceOnly?: boolean; mode: TradingMode; }
export interface OrderResult { accepted: boolean; orderId?: string; protectiveOrderId?: string; status: "accepted" | "rejected" | "simulated"; message: string; }
export interface MarketDataProvider { getSnapshot(symbol: string): Promise<MarketSnapshot>; }
export interface ExecutionAdapter { submitOrder(order: OrderRequest): Promise<OrderResult>; }
export interface TradingBotConfig { id: string; enabled: boolean; mode: TradingMode; symbols: string[]; quoteCurrency: string; risk: RiskLimits; }
export interface TradingRiskStore {
  reserveOrder(input: { accountKey: string; order: OrderRequest; signal: TradeSignal; limits: RiskLimits }): Promise<{ allowed: true; notional: number } | { allowed: false; reason: string }>;
  recordOrderResult(input: { clientOrderId: string; accepted: boolean; orderId?: string; protectiveOrderId?: string; status: string; message: string; response?: unknown }): Promise<void>;
  recordUnknownSubmission(clientOrderId: string, message: string): Promise<void>;
  reconcileOrder(input: { clientOrderId: string; status: "FILLED" | "CANCELED" | "REJECTED"; exchangeOrderId?: string; releaseReservation?: boolean }): Promise<void>;
  updateAccountExposure(input: { accountKey: string; openPositions: number; currentPositionNotional: number; realizedPnlToday: number; tradingHalted?: boolean }): Promise<void>;
}
