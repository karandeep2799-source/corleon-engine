import { createHash } from "node:crypto";
import { FatalError } from "workflow";

export type OrderConfirmationInput = {
  orderId: string;
  externalId: string;
  email: string;
  customerName: string;
  amount: string;
  currency: string;
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character] ?? character;
  });
}

export async function sendOrderConfirmation(
  order: OrderConfirmationInput,
): Promise<{ messageId: string }> {
  "use step";

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    throw new FatalError("Resend is not configured for order confirmations");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.email)) {
    throw new FatalError("Order confirmation recipient email is invalid");
  }

  const idempotencyDigest = createHash("sha256").update(order.orderId).digest("hex");
  const customerName = escapeHtml(order.customerName || "there");
  const orderReference = escapeHtml(order.externalId);
  const amount = escapeHtml(order.amount);
  const currency = escapeHtml(order.currency.toUpperCase());

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `order-confirmation:${idempotencyDigest}`,
    },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      from,
      to: [order.email],
      subject: `Payment confirmed — order ${order.externalId}`,
      text: [
        `Hi ${order.customerName || "there"},`,
        "",
        `We received your payment for order ${order.externalId}.`,
        `Amount: ${order.currency.toUpperCase()} ${order.amount}`,
        "",
        "Thank you for choosing Corleon.",
      ].join("\n"),
      html: `
        <div style="font-family:Arial,sans-serif;line-height:1.6;color:#171717">
          <h2>Payment confirmed</h2>
          <p>Hi ${customerName},</p>
          <p>We received your payment for order <strong>${orderReference}</strong>.</p>
          <p>Amount: <strong>${currency} ${amount}</strong></p>
          <p>Thank you for choosing Corleon.</p>
        </div>
      `,
    }),
  });

  const payload = await response.json().catch(() => ({})) as {
    id?: string;
    message?: string;
  };

  if (!response.ok) {
    const message = payload.message || `Resend request failed with HTTP ${response.status}`;
    if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) {
      throw new FatalError(message);
    }
    throw new Error(message);
  }

  if (!payload.id) {
    throw new Error("Resend returned a successful response without a message ID");
  }

  return { messageId: payload.id };
}
