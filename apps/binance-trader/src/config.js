const num = (name, fallback) => {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive number`);
  return value;
};
const bool = (value) => value === "true";
export function loadConfig() {
  const symbols = (process.env.SYMBOLS || "BTCUSDT").split(",").map(s => s.trim().toUpperCase()).filter(Boolean);
  if (!symbols.length || symbols.some(s => !/^[A-Z0-9]{5,20}$/.test(s))) throw new Error("SYMBOLS contains an invalid symbol");
  const config = {
    port: Number(process.env.PORT || 8787), host: process.env.HOST || "0.0.0.0",
    apiKey: process.env.BINANCE_API_KEY || "", apiSecret: process.env.BINANCE_API_SECRET || "",
    baseUrl: (process.env.BINANCE_BASE_URL || "https://api.binance.com").replace(/\/$/, ""),
    liveEnabled: bool(process.env.BINANCE_LIVE_TRADING_ENABLED),
    acknowledgement: process.env.TRADING_ACKNOWLEDGEMENT || "",
    maxCapitalInr: num("MAX_CAPITAL_INR", 100000), inrPerUsdt: num("INR_PER_USDT", 0),
    maxDailyLossInr: num("MAX_DAILY_LOSS_INR", 2000), riskPerTradeInr: num("RISK_PER_TRADE_INR", 500),
    maxPositions: num("MAX_OPEN_POSITIONS", 1), maxOrderQuoteUsdt: num("MAX_ORDER_QUOTE_USDT", 100),
    symbols, pollMs: num("POLL_INTERVAL_MS", 60000), maxDataAgeMs: num("MAX_MARKET_DATA_AGE_MS", 120000),
    maxSlippageBps: num("MAX_SLIPPAGE_BPS", 30), stopLossPct: num("STOP_LOSS_PCT", 2),
    takeProfitPct: num("TAKE_PROFIT_PCT", 4), minNotional: num("MIN_NOTIONAL_USDT", 10),
    stateDir: process.env.STATE_DIR || "./data", healthToken: process.env.HEALTH_TOKEN || "",
  };
  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error("PORT is invalid");
  if (config.liveEnabled && (!config.apiKey || !config.apiSecret || config.acknowledgement !== "I_ACCEPT_REAL_MONEY_RISK")) {
    throw new Error("Live mode requires Binance credentials and the exact risk acknowledgement");
  }
  if (config.liveEnabled && config.inrPerUsdt <= 0) throw new Error("Live mode requires a fresh INR_PER_USDT conversion rate");
  if (config.riskPerTradeInr > config.maxDailyLossInr) throw new Error("Per-trade risk cannot exceed daily loss limit");
  return Object.freeze(config);
}
