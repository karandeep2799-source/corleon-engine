/**
 * Public fiat payment-method mappings.
 * Transfer type: 1 = instant / wallet-style, 2 = bank transfer.
 */
export const PAYMENT_METHODS = {
  "1": { UPI: 1, IMPS: 2 },
  "2": { QRIS: 1, "Bank transfer": 2, "E-wallet": 1 },
  "3": { GCash: 1, Maya: 1 },
  "5": { ACH: 2, Wire: 2 },
  "6": { PIX: 1 },
  "7": { SPEI: 2 },
  "8": { ACH: 2 },
  "9": { Khipu: 1 },
  "10": { Khipu: 1 },
  "11": { "Open banking": 2, "SEPA Instant": 2 },
  "12": { "Faster Payments": 2 },
  "13": { BLIK: 1 },
  "14": { "Bank transfer": 2 },
  "15": { "Bank transfer": 2 },
  "16": { "Mobile money": 1 },
  "17": { "Mobile money": 1 },
} as const satisfies Record<string, Record<string, 1 | 2>>;

export type FiatTypeId = keyof typeof PAYMENT_METHODS;

export function isFiatTypeId(value: string): value is FiatTypeId {
  return Object.prototype.hasOwnProperty.call(PAYMENT_METHODS, value);
}
