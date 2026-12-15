export interface StripeOrderConfirmation {
  orderId: string;
  externalId: string;
  email: string;
  customerName: string;
  amount: string;
  currency: string;
}

export interface StripeWebhookResult {
  eventId: string;
  result?: unknown;
  duplicate?: boolean;
  ignored?: boolean;
  orderConfirmation?: StripeOrderConfirmation;
}

export function handleStripeWebhook(
  rawBody: Uint8Array,
  signature: string,
): Promise<StripeWebhookResult>;
