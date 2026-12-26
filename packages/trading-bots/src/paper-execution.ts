import type { ExecutionAdapter, OrderRequest, OrderResult } from "./types.js";

/** Local simulation adapter. It never contacts an exchange or signs a transaction. */
export class PaperExecutionAdapter implements ExecutionAdapter {
  async submitOrder(order: OrderRequest): Promise<OrderResult> {
    if (order.mode !== "paper") throw new Error("PaperExecutionAdapter only accepts paper-mode orders.");
    if (!Number.isFinite(order.quantity) || order.quantity <= 0 || !Number.isFinite(order.referencePrice) || order.referencePrice <= 0) {
      return { accepted: false, status: "rejected", message: "Invalid paper order quantity or reference price." };
    }
    return {
      accepted: true,
      orderId: `paper-${order.clientOrderId}`,
      status: "simulated",
      message: `Simulated ${order.side} ${order.quantity} ${order.symbol} at reference price ${order.referencePrice}; no exchange request was sent.`,
    };
  }
}
