CREATE TABLE "TradingOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "surface" TEXT NOT NULL,
    "clientOrderId" TEXT NOT NULL,
    "exchangeOrderId" TEXT,
    "symbol" TEXT NOT NULL,
    "side" TEXT NOT NULL,
    "orderType" TEXT NOT NULL,
    "quantity" TEXT NOT NULL,
    "price" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "requestPayload" JSONB NOT NULL,
    "responsePayload" JSONB,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TradingOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TradingOrder_clientOrderId_key" ON "TradingOrder"("clientOrderId");
CREATE INDEX "TradingOrder_userId_createdAt_idx" ON "TradingOrder"("userId", "createdAt");
CREATE INDEX "TradingOrder_surface_status_idx" ON "TradingOrder"("surface", "status");
