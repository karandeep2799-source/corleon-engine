export class CloudCommerceValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CloudCommerceValidationError";
  }
}

export function validateWorkspaceSlug(value: string | null): string {
  const slug = value?.trim() || "owner-workspace";
  if (!/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/.test(slug)) {
    throw new CloudCommerceValidationError("Workspace slug must use lowercase letters, numbers, and hyphens.");
  }
  return slug;
}

export function requiredText(value: unknown, label: string, maxLength = 120): string {
  if (typeof value !== "string") throw new CloudCommerceValidationError(label + " is required.");
  const normalized = value.trim();
  if (!normalized) throw new CloudCommerceValidationError(label + " is required.");
  if (normalized.length > maxLength || /[\u0000-\u001f]/.test(normalized)) {
    throw new CloudCommerceValidationError(label + " must contain 1–" + maxLength + " valid characters.");
  }
  return normalized;
}

export function optionalText(value: unknown, label: string, maxLength = 500): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return requiredText(value, label, maxLength);
}

export function parsePricePaise(value: unknown): bigint {
  const raw = typeof value === "string" || typeof value === "number" ? String(value) : "";
  if (!/^\d{1,12}$/.test(raw)) throw new CloudCommerceValidationError("Price must be a whole number of paise.");
  const amount = BigInt(raw);
  if (amount <= BigInt("0") || amount > BigInt("999999999999")) throw new CloudCommerceValidationError("Price must be between 1 and 999999999999 paise.");
  return amount;
}

export function parseInventory(value: unknown): number {
  const raw = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(raw) || raw < 0 || raw > 1000000000) {
    throw new CloudCommerceValidationError("Inventory must be a whole number between 0 and 1,000,000,000.");
  }
  return raw;
}

export function slugify(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48) || "item";
}
