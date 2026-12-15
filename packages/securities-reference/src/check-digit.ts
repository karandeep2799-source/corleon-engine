const CUSIP_VALUES: Record<string, number> = {
  ...Object.fromEntries("0123456789".split("").map((c, i) => [c, i])),
  ...Object.fromEntries("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((c, i) => [c, i + 10])),
  "*": 36, "@": 37, "#": 38
};

export function cusipCheckDigit(body: string): number {
  const normalized = body.toUpperCase();
  if (normalized.length !== 8) throw new Error("CUSIP body must contain 8 characters");
  let sum = 0;
  for (let i = 0; i < normalized.length; i++) {
    const value = CUSIP_VALUES[normalized[i]!];
    if (value === undefined) throw new Error(`Invalid CUSIP character at position ${i + 1}`);
    const product = value * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(product / 10) + (product % 10);
  }
  return (10 - (sum % 10)) % 10;
}

export function validateCusipCheckDigit(value: string): boolean {
  const normalized = value.toUpperCase();
  return /^[A-Z0-9*@#]{8}[0-9]$/.test(normalized) &&
    cusipCheckDigit(normalized.slice(0, 8)) === Number(normalized[8]);
}

export function isinCheckDigit(body: string): number {
  const expanded = body.toUpperCase().replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  if (!/^\d+$/.test(expanded)) throw new Error("ISIN body contains invalid characters");
  let sum = 0;
  let double = true;
  for (let i = expanded.length - 1; i >= 0; i--) {
    let n = Number(expanded[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return (10 - (sum % 10)) % 10;
}

export function validateIsinCheckDigit(value: string): boolean {
  const normalized = value.toUpperCase();
  return /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(normalized) &&
    isinCheckDigit(normalized.slice(0, 11)) === Number(normalized[11]);
}

export function leiMod97Valid(value: string): boolean {
  const normalized = value.toUpperCase();
  if (!/^[A-Z0-9]{20}$/.test(normalized)) return false;
  const expanded = normalized.replace(/[A-Z]/g, c => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of expanded) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}