export function parseRupeesToPaise(input: string): bigint | null {
  const value = input.trim();
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  try {
    return BigInt(whole) * 100n + BigInt((fraction + "00").slice(0, 2));
  } catch {
    return null;
  }
}

export function calculateTaxPaise(subtotalPaise: bigint, taxRateBps: number): bigint {
  if (subtotalPaise < 0n || !Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 2800) {
    throw new Error("Invalid subtotal or GST rate.");
  }
  return (subtotalPaise * BigInt(taxRateBps) + 5000n) / 10000n;
}
