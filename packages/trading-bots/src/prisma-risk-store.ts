import { Prisma, PrismaClient } from "@prisma/client";
import { evaluateOrder } from "./risk.js";
import type { AccountRiskState, OrderRequest, RiskLimits, TradeSignal } from "./types.js";

export class PrismaTradingRiskStore {
  constructor(private readonly prisma: PrismaClient) {}

  async getAccountRiskState(accountKey: string): Promise<AccountRiskState> {
    const row = await this.prisma.tradingRiskAccount.upsert({
      where: { accountKey },
      create: { accountKey },
      update: {},
    });
    return {
      openPositions: row.openPositions,
      currentPositionNotional: Number(row.currentPositionNotional),
      reservedOrderNotional: Number(row.reservedOrderNotional),
      reservedOpenOrders: row.reservedOpenOrders,
      realizedPnlToday: Number(row.realizedPnlToday),
      tradingHalted: row.tradingHalted,
    };
  }

  async reserveOrder(input: {
    accountKey: string;
    order: OrderRequest;
    signal: TradeSignal;
    limits: RiskLimits;
  }): Promise<{ allowed: true; notional: number } | { allowed: false; reason: string }> {
    const notional = input.order.quantity * input.order.referencePrice;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const account = await tx.tradingRiskAccount.upsert({
            where: { accountKey: input.accountKey },
            create: { accountKey: input.accountKey },
            update: {},
          });
          const existing = await tx.tradingOrder.findUnique({ where: { clientOrderId: input.order.clientOrderId } });
          if (existing) return { allowed: false as const, reason: "clientOrderId has already been reserved; reconcile the existing order." };
          const decision = evaluateOrder({
            signal: input.signal,
            order: input.order,
            limits: input.limits,
            account: {
              openPositions: account.openPositions,
              currentPositionNotional: Number(account.currentPositionNotional),
              reservedOrderNotional: Number(account.reservedOrderNotional),
              reservedOpenOrders: account.reservedOpenOrders,
              realizedPnlToday: Number(account.realizedPnlToday),
              tradingHalted: account.tradingHalted,
            },
          });
          if (!decision.allowed) return decision;
          await tx.tradingOrder.create({
            data: {
              accountId: account.id,
              clientOrderId: input.order.clientOrderId,
              symbol: input.order.symbol,
              side: input.order.side,
              quantity: new Prisma.Decimal(input.order.quantity),
              referencePrice: new Prisma.Decimal(input.order.referencePrice),
              notional: new Prisma.Decimal(decision.notional),
              mode: input.order.mode,
              status: "SUBMITTING",
              signal: input.signal as unknown as Prisma.InputJsonValue,
            },
          });
          await tx.tradingRiskAccount.update({
            where: { id: account.id },
            data: { reservedOrderNotional: { increment: new Prisma.Decimal(decision.notional) }, reservedOpenOrders: { increment: 1 } },
          });
          return decision;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < 2) continue;
        throw error;
      }
    }
    return { allowed: false, reason: "Could not reserve risk capacity after serialization retries." };
  }

  async recordOrderResult(input: {
    clientOrderId: string;
    accepted: boolean;
    orderId?: string;
    protectiveOrderId?: string;
    status: string;
    message: string;
    response?: unknown;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const order = await tx.tradingOrder.findUnique({ where: { clientOrderId: input.clientOrderId } });
      if (!order) throw new Error("Cannot persist a result for an order that was not reserved.");
      await tx.tradingOrder.update({
        where: { id: order.id },
        data: {
          exchangeOrderId: input.orderId,
          protectiveOrderId: input.protectiveOrderId,
          status: input.accepted ? input.status.toUpperCase() : "REJECTED",
          resultMessage: input.message,
          response: input.response === undefined ? Prisma.JsonNull : input.response as Prisma.InputJsonValue,
        },
      });
      const releaseReservation = !input.accepted || input.status === "simulated";
      if (releaseReservation && order.status !== "REJECTED" && order.status !== "SIMULATED") {
        await tx.tradingRiskAccount.update({
          where: { id: order.accountId },
          data: { reservedOrderNotional: { decrement: order.notional }, reservedOpenOrders: { decrement: 1 } },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async recordUnknownSubmission(clientOrderId: string, message: string): Promise<void> {
    await this.prisma.tradingOrder.updateMany({
      where: { clientOrderId, status: "SUBMITTING" },
      data: { status: "UNKNOWN", resultMessage: message },
    });
    // Keep the reservation until venue reconciliation proves the order was not accepted.
  }

  async reconcileOrder(input: {
    clientOrderId: string;
    status: "FILLED" | "CANCELED" | "REJECTED";
    exchangeOrderId?: string;
    releaseReservation?: boolean;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const order = await tx.tradingOrder.findUnique({ where: { clientOrderId: input.clientOrderId } });
      if (!order) throw new Error("Trading order not found.");
      if (["FILLED", "CANCELED", "REJECTED"].includes(order.status)) return;
      await tx.tradingOrder.update({
        where: { id: order.id },
        data: { status: input.status, exchangeOrderId: input.exchangeOrderId ?? order.exchangeOrderId },
      });
      if (input.releaseReservation !== false) {
        await tx.tradingRiskAccount.update({
          where: { id: order.accountId },
          data: { reservedOrderNotional: { decrement: order.notional }, reservedOpenOrders: { decrement: 1 } },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async updateAccountExposure(input: {
    accountKey: string;
    openPositions: number;
    currentPositionNotional: number;
    realizedPnlToday: number;
    tradingHalted?: boolean;
  }): Promise<void> {
    if (!Number.isInteger(input.openPositions) || input.openPositions < 0) throw new Error("openPositions must be a non-negative integer.");
    if (input.currentPositionNotional < 0) throw new Error("currentPositionNotional cannot be negative.");
    for (const [name, value] of Object.entries(input)) {
      if (name !== "accountKey" && name !== "tradingHalted" && !Number.isFinite(value as number)) {
        throw new Error(`${name} must be finite.`);
      }
    }
    await this.prisma.tradingRiskAccount.upsert({
      where: { accountKey: input.accountKey },
      create: {
        accountKey: input.accountKey,
        openPositions: input.openPositions,
        currentPositionNotional: new Prisma.Decimal(input.currentPositionNotional),
        realizedPnlToday: new Prisma.Decimal(input.realizedPnlToday),
        tradingHalted: input.tradingHalted ?? false,
      },
      update: {
        openPositions: input.openPositions,
        currentPositionNotional: new Prisma.Decimal(input.currentPositionNotional),
        realizedPnlToday: new Prisma.Decimal(input.realizedPnlToday),
        ...(input.tradingHalted === undefined ? {} : { tradingHalted: input.tradingHalted }),
      },
    });
  }

  async setTradingHalted(accountKey: string, halted: boolean): Promise<void> {
    await this.prisma.tradingRiskAccount.upsert({
      where: { accountKey },
      create: { accountKey, tradingHalted: halted },
      update: { tradingHalted: halted },
    });
  }
}
