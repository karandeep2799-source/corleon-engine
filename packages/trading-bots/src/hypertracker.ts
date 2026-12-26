import type { MarketDataProvider, MarketSnapshot } from "./types.js";
export interface HyperTrackerClientOptions { baseUrl: string; apiKey: string; authHeader?: string; authPrefix?: string; timeoutMs?: number; fetchImpl?: typeof fetch; snapshotPath?: (symbol: string) => string; }
export class HyperTrackerClient implements MarketDataProvider {
  private readonly fetchImpl: typeof fetch;
  constructor(private readonly options: HyperTrackerClientOptions) { this.fetchImpl = options.fetchImpl ?? fetch; if (!options.baseUrl || !options.apiKey) throw new Error("HyperTracker base URL and API key are required."); }
  async getSnapshot(symbol: string): Promise<MarketSnapshot> {
    const path = this.options.snapshotPath?.(symbol) ?? `/market-data/${encodeURIComponent(symbol)}`;
    const url = new URL(path, this.options.baseUrl); const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 8000);
    try {
      const response = await this.fetchImpl(url, { method: "GET", headers: { accept: "application/json", [this.options.authHeader ?? "Authorization"]: `${this.options.authPrefix ?? "Bearer "}${this.options.apiKey}` }, signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`HyperTracker request failed with HTTP ${response.status}.`);
      return normalizeSnapshot(symbol, await response.json());
    } finally { clearTimeout(timeout); }
  }
}
function normalizeSnapshot(symbol: string, payload: unknown): MarketSnapshot {
  if (!payload || typeof payload !== "object") throw new Error("Invalid HyperTracker response.");
  const data = payload as Record<string, unknown>; const nested = data.data && typeof data.data === "object" ? data.data as Record<string, unknown> : data;
  const markPrice = Number(nested.markPrice ?? nested.mark_price ?? nested.price);
  if (!Number.isFinite(markPrice) || markPrice <= 0) throw new Error("HyperTracker response did not contain a valid mark price.");
  const n = (v: unknown) => v == null ? undefined : Number(v);
  return { symbol, markPrice, indexPrice: n(nested.indexPrice ?? nested.index_price), fundingRate: n(nested.fundingRate ?? nested.funding_rate), openInterest: n(nested.openInterest ?? nested.open_interest), longShortRatio: n(nested.longShortRatio ?? nested.long_short_ratio), observedAt: new Date().toISOString(), source: "hypertracker", raw: payload };
}
