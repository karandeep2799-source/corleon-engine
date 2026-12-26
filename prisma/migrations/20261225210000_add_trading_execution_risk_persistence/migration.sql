CREATE TABLE "TradingRiskAccount" (
    "id" TEXT NOT NULL,
    "accountKey" TEXT NOT NULL,
    "openPositions" INTEGER NOT NULL DEFAULT 0,
    "currentPositionNotional" DECIMAL(30,10) NOT NULL DEFAULT 0,
    "reservedOrderNotional" DECIMAL(30,10) NOT NULL DEFAULT 0,
    "reservedOpenOrders" INTEGER NOT NULL DEFAULT 0,
    "realizedPnlToday" DECIMAL(30,10) NOT NULL DEFAULT 0,
    "tradingHalted" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TradingRiskAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TradingOrder" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "clientOrderId" TEXT NOT NULL,
    "exchangeOrderId" TEXT,
    "protectiveOrderId" TEXT,
    "symbol" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "quantity" DECIMAL(30,12) NOT NULL,
    "referencePrice" DECIMAL(30,12) NOT NULL,
    "notional" DECIMAL(30,10) NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTING',
    "resultMessage" TEXT,
    "signal" JSONB NOT NULL,
    "response" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TradingOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TradingOrder_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "TradingRiskAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "TradingRiskAccount_accountKey_key" ON "TradingRiskAccount"("accountKey");
CREATE INDEX "TradingRiskAccount_tradingHalted_updatedAt_idx" ON "TradingRiskAccount"("tradingHalted", "updatedAt");
CREATE UNIQUE INDEX "TradingOrder_clientOrderId_key" ON "TradingOrder"("clientOrderId");
CREATE INDEX "TradingOrder_accountId_status_createdAt_idx" ON "TradingOrder"("accountId", "status", "createdAt");
CREATE INDEX "TradingOrder_exchangeOrderId_idx" ON "TradingOrder"("exchangeOrderId");
CREATE INDEX "TradingOrder_symbol_createdAt_idx" ON "TradingOrder"("symbol", "createdAt");
