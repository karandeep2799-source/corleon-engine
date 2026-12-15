import {
  sendOrderConfirmation,
  type OrderConfirmationInput,
} from "./steps/send-order-confirmation";

export async function orderConfirmationWorkflow(
  order: OrderConfirmationInput,
): Promise<{ orderId: string; messageId: string }> {
  "use workflow";

  const result = await sendOrderConfirmation(order);
  return { orderId: order.orderId, messageId: result.messageId };
}
