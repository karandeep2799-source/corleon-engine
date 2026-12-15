import { experimental_lock } from "workflow";
import {
  sendOrderConfirmation,
  type OrderConfirmationInput,
} from "./steps/send-order-confirmation";

export async function orderConfirmationWorkflow(
  order: OrderConfirmationInput,
): Promise<{ orderId: string; messageId: string }> {
  "use workflow";

  // Lock keys must be opaque identifiers, not customer data or email addresses.
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(order.orderId)) {
    throw new Error("Order ID must be an opaque identifier of 1–128 safe characters");
  }

  // Serialize confirmation sends for this order across concurrent workflow runs.
  // Provider-level idempotency below remains the final duplicate-send safeguard.
  const lock = await experimental_lock(
    `corleon:order-confirmation:${order.orderId}`,
    { concurrency: 1, lease: "10m" },
  );

  try {
    const result = await sendOrderConfirmation(order);
    return { orderId: order.orderId, messageId: result.messageId };
  } finally {
    await lock.release();
  }
}
