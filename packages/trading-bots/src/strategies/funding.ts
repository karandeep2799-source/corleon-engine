import type { MarketSnapshot, TradeSignal } from "../types.js";
import type { TradingStrategy } from "../engine.js";
export class FundingExtremeStrategy implements TradingStrategy {
  readonly id = "funding-extreme-v1";
  constructor(private readonly positiveFundingThreshold: number, private readonly negativeFundingThreshold: number, private readonly confidence = 0.7) {
    if (positiveFundingThreshold <= 0 || negativeFundingThreshold >= 0) throw new Error("Funding thresholds must be positive and negative respectively.");
  }
  generate(snapshot: MarketSnapshot): TradeSignal | null {
    const funding = snapshot.fundingRate; if (funding === undefined || !Number.isFinite(funding)) return null;
    if (funding >= this.positiveFundingThreshold) return { strategyId: this.id, symbol: snapshot.symbol, side: "sell", confidence: this.confidence, referencePrice: snapshot.markPrice, rationale: [`Funding rate ${funding} exceeded positive threshold.`, "Candidate short signal; validate trend, liquidity and venue constraints."], generatedAt: new Date().toISOString() };
    if (funding <= this.negativeFundingThreshold) return { strategyId: this.id, symbol: snapshot.symbol, side: "buy", confidence: this.confidence, referencePrice: snapshot.markPrice, rationale: [`Funding rate ${funding} crossed negative threshold.`, "Candidate long signal; validate trend, liquidity and venue constraints."], generatedAt: new Date().toISOString() };
    return null;
  }
}
