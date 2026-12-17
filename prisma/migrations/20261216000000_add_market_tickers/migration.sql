CREATE TABLE "MarketTicker" (
  "id" TEXT NOT NULL,
  "ticker" TEXT NOT NULL,
  "market" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "locale" TEXT,
  "type" TEXT,
  "primaryExchange" TEXT,
  "currencyName" TEXT,
  "currencySymbol" TEXT,
  "baseCurrencyName" TEXT,
  "baseCurrencySymbol" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "cik" TEXT,
  "compositeFigi" TEXT,
  "shareClassFigi" TEXT,
  "lastUpdatedUtc" TIMESTAMP(3),
  "delistedUtc" TIMESTAMP(3),
  "raw" JSONB,
  "source" TEXT NOT NULL DEFAULT 'massive',
  "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarketTicker_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MarketTicker_market_ticker_key" ON "MarketTicker"("market", "ticker");
CREATE INDEX "MarketTicker_ticker_idx" ON "MarketTicker"("ticker");
CREATE INDEX "MarketTicker_name_idx" ON "MarketTicker"("name");
CREATE INDEX "MarketTicker_market_active_idx" ON "MarketTicker"("market", "active");
CREATE INDEX "MarketTicker_primaryExchange_idx" ON "MarketTicker"("primaryExchange");
CREATE INDEX "MarketTicker_type_idx" ON "MarketTicker"("type");
