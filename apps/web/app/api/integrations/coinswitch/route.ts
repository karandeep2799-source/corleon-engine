import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { auth } from "../../../../auth";
import { prisma } from "../../../../lib/prisma";
import {
  CoinSwitchApiError,
  coinSwitchRequest,
  type CoinSwitchSurface,
} from "../../../../lib/coinswitch/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: noStore });
}

function positiveNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function normalizeSymbol(value: unknown, surface: CoinSwitchSurface): string | null {
  if (typeof value !== "string") return null;
  const symbol = value.trim().toUpperCase();
  const valid = surface === "spot"
    ? /^[A-Z0-9]{2,15}\/[A-Z0-9]{2,10}$/.test(symbol)
    : /^[A-Z0-9]{5,24}$/.test(symbol);
  return valid ? symbol : null;
}

async function requireSession() {
  const session = await auth();
  return session?.user?.id ? session.user.id : null;
}

export async function GET(request: NextRequest) {
  const userId = await requireSession();
  if (!userId) return json({ error: "Sign in to access CoinSwitch." }, 401);

  const action = request.nextUrl.searchParams.get("action") ?? "status";
  const symbol = request.nextUrl.searchParams.get("symbol");
  try {
    if (action === "status") {
      return json({
        exchange: "coinswitch",
        configured: Boolean(process.env.COINSWITCH_API_KEY && process.env.COINSWITCH_SECRET_KEY),
        liveExecutionEnabled: process.env.COINSWITCH_LIVE_TRADING_ENABLED === "true",
        surfaces: {
          spot: true,
          futures: true,
          hft: true,
          options: false,
        },
        executionOwnerConfigured: Boolean(process.env.COINSWITCH_TRADING_OWNER_USER_ID),
      });
    }

    const routes: Record<string, { surface: CoinSwitchSurface; path: string; query?: Record<string, string> }> = {
      "spot-portfolio": { surface: "spot", path: "/trade/api/v2/user/portfolio" },
      "spot-open-orders": { surface: "spot", path: "/trade/api/v2/orders", query: { open: "true", count: "100" } },
      "futures-wallet": { surface: "futures", path: "/trade/api/v2/futures/wallet_balance" },
      "futures-positions": { surface: "futures", path: "/trade/api/v2/futures/positions" },
      "hft-positions": { surface: "hft", path: "/v5/position/list", query: { category: "linear" } },
    };
    const selected = routes[action];
    if (!selected) return json({ error: "Unsupported CoinSwitch read action." }, 400);

    const query: Record<string, string> = { ...(selected.query ?? {}) };
    if (action === "futures-positions" && !symbol) {
      return json({ error: "A futures symbol is required, for example BTCUSDT." }, 400);
    }
    if (selected.surface === "futures") query.exchange = "EXCHANGE_2";
    if (selected.surface === "hft") query.category = "linear";
    if (symbol) {
      const normalized = normalizeSymbol(symbol, selected.surface);
      if (!normalized) return json({ error: "Invalid market symbol." }, 400);
      query.symbol = normalized;
    }

    const data = await coinSwitchRequest(selected.surface, "GET", selected.path, query);
    return json({ exchange: "coinswitch", surface: selected.surface, action, retrievedAt: new Date().toISOString(), data });
  } catch (error) {
    if (error instanceof CoinSwitchApiError) return json({ error: error.message }, error.status);
    return json({ error: "CoinSwitch service is temporarily unavailable." }, 502);
  }
}

export async function POST(request: NextRequest) {
  const userId = await requireSession();
  if (!userId) return json({ error: "Sign in to place a CoinSwitch order." }, 401);

  if (process.env.COINSWITCH_LIVE_TRADING_ENABLED !== "true") {
    return json({ error: "Live trading is not enabled for this deployment." }, 503);
  }
  if (!process.env.COINSWITCH_TRADING_OWNER_USER_ID || userId !== process.env.COINSWITCH_TRADING_OWNER_USER_ID) {
    return json({ error: "This account is not authorized to execute live trades." }, 403);
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "Invalid JSON request body." }, 400);
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) return json({ error: "Invalid order request." }, 400);

  const body = input as Record<string, unknown>;
  const surface = body.surface;
  if (surface !== "spot" && surface !== "futures" && surface !== "hft") return json({ error: "Unsupported trading surface." }, 400);
  const clientOrderId = body.clientOrderId;
  if (typeof clientOrderId !== "string" || !UUID.test(clientOrderId)) return json({ error: "A UUID clientOrderId is required for idempotent order placement." }, 400);

  const symbol = normalizeSymbol(body.symbol, surface);
  const quantity = positiveNumber(body.quantity);
  const price = positiveNumber(body.price);
  const side = typeof body.side === "string" ? body.side.toLowerCase() : "";
  if (!symbol || !quantity || !price || (side !== "buy" && side !== "sell")) {
    return json({ error: "Provide a valid symbol, positive quantity, positive limit price, and buy/sell side." }, 400);
  }

  const exchange = surface === "spot"
    ? body.exchange
    : surface === "futures" ? "EXCHANGE_2" : undefined;
  if (surface === "spot" && exchange !== "coinswitchx" && exchange !== "c2c1" && exchange !== "c2c2") {
    return json({ error: "Spot exchange must be coinswitchx, c2c1, or c2c2." }, 400);
  }

  const notional = quantity * price;
  if (!Number.isFinite(notional) || notional <= 0) return json({ error: "Invalid order notional." }, 400);
  const quoteCurrency = surface === "spot" ? symbol.split("/")[1] : "USDT";
  const maxNotional = Number(quoteCurrency === "INR"
    ? process.env.COINSWITCH_MAX_ORDER_NOTIONAL_INR
    : process.env.COINSWITCH_MAX_ORDER_NOTIONAL_USDT);
  if (!Number.isFinite(maxNotional) || maxNotional <= 0 || notional > maxNotional) {
    return json({ error: "Order exceeds the configured maximum notional or the required risk limit is missing." }, 422);
  }

  let exchangePayload: Record<string, unknown>;
  let path: string;
  if (surface === "spot") {
    exchangePayload = {
      side,
      symbol,
      type: "limit",
      price,
      quantity,
      exchange,
      client_order_id: clientOrderId,
    };
    path = "/trade/api/v2/order";
  } else if (surface === "futures") {
    exchangePayload = {
      exchange: "EXCHANGE_2",
      symbol,
      side: side.toUpperCase(),
      order_type: "LIMIT",
      price,
      quantity,
      client_order_id: clientOrderId,
      time_in_force: "GTC",
    };
    path = "/trade/api/v2/futures/order";
  } else {
    const positionIdx = body.positionIdx;
    if (positionIdx !== 0 && positionIdx !== 1 && positionIdx !== 2) {
      return json({ error: "HFT positionIdx must be 0 (one-way), 1 (long hedge), or 2 (short hedge)." }, 400);
    }
    exchangePayload = {
      category: "linear",
      symbol,
      side: side === "buy" ? "Buy" : "Sell",
      orderType: "Limit",
      qty: String(quantity),
      price: String(price),
      positionIdx,
      timeInForce: "GTC",
      orderLinkId: clientOrderId,
    };
    path = "/v5/order/create";
  }

  const requestHash = createHash("sha256").update(JSON.stringify({ surface, exchangePayload })).digest("hex");
  try {
    const existing = await prisma.tradingOrder.findUnique({ where: { clientOrderId } });
    if (existing) {
      if (existing.requestHash !== requestHash || existing.userId !== userId) {
        return json({ error: "This clientOrderId has already been used for a different order." }, 409);
      }
      return json({ order: existing, replayed: true }, 200);
    }

    const record = await prisma.tradingOrder.create({
      data: {
        userId,
        surface,
        clientOrderId,
        symbol,
        side: side.toUpperCase(),
        orderType: "LIMIT",
        quantity: String(quantity),
        price: String(price),
        requestHash,
        requestPayload: exchangePayload as unknown as Prisma.InputJsonObject,
        status: "SUBMITTING",
      },
    });

    try {
      const response = await coinSwitchRequest(surface, "POST", path, undefined, exchangePayload);
      const responseRecord = response as Record<string, unknown>;
      const exchangeOrderId = surface === "hft"
        ? String((responseRecord.result as Record<string, unknown> | undefined)?.orderId ?? "")
        : String(((responseRecord.data as Record<string, unknown> | undefined)?.order_id) ?? "");
      const updated = await prisma.tradingOrder.update({
        where: { id: record.id },
        data: {
          status: "SUBMITTED",
          exchangeOrderId: exchangeOrderId || null,
          responsePayload: response as unknown as Prisma.InputJsonObject,
        },
      });
      return json({ order: updated, exchangeResponse: response }, 201);
    } catch (error) {
      await prisma.tradingOrder.update({
        where: { id: record.id },
        data: { status: "UNKNOWN", errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Unknown exchange error." },
      }).catch(() => undefined);
      return json({
        error: "The exchange result is uncertain. Do not submit a new order; reconcile using the same clientOrderId.",
        clientOrderId,
        status: "UNKNOWN",
      }, 504);
    }
  } catch (error) {
    if (error instanceof CoinSwitchApiError) return json({ error: error.message }, error.status);
    return json({ error: "Order could not be safely recorded. No exchange request was sent." }, 503);
  }
}
