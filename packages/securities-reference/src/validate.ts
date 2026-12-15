import type { IdentifierScheme, ValidationResult } from "./types.js";
import { leiMod97Valid, validateCusipCheckDigit, validateIsinCheckDigit } from "./check-digit.js";

const SCHEMES: IdentifierScheme[] = ["CUSIP", "CINS", "ISIN", "LEI", "MIC", "CEI"];

export function normalizeIdentifier(value: string): string {
  return value.trim().replace(/[\\s-]/g, "").toUpperCase();
}

export function validateIdentifier(scheme: IdentifierScheme, value: string): ValidationResult {
  const normalized = normalizeIdentifier(value);
  const errors: string[] = [];
  switch (scheme) {
    case "CUSIP":
      if (!/^[A-Z0-9*@#]{8}[0-9]$/.test(normalized)) errors.push("CUSIP must be 9 characters using the permitted CUSIP character set.");
      else if (!validateCusipCheckDigit(normalized)) errors.push("CUSIP check digit is invalid.");
      break;
    case "CINS":
      if (!/^[A-Z][A-Z0-9*@#]{7}[0-9]$/.test(normalized)) errors.push("CINS must be 9 characters and begin with a letter.");
      else if (!validateCusipCheckDigit(normalized)) errors.push("CINS check digit is invalid.");
      break;
    case "ISIN":
      if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(normalized)) errors.push("ISIN must be 12 characters: two letters, nine alphanumeric characters, and a check digit.");
      else if (!validateIsinCheckDigit(normalized)) errors.push("ISIN check digit is invalid.");
      break;
    case "LEI":
      if (!/^[A-Z0-9]{20}$/.test(normalized)) errors.push("LEI must be exactly 20 alphanumeric characters.");
      else if (!leiMod97Valid(normalized)) errors.push("LEI MOD 97 check failed.");
      break;
    case "MIC":
      if (!/^[A-Z0-9]{4}$/.test(normalized)) errors.push("MIC must be exactly 4 alphanumeric characters.");
      break;
    case "CEI":
      if (!/^[A-Z0-9]{10}$/.test(normalized)) errors.push("CEI must be exactly 10 alphanumeric characters.");
      break;
    default: {
      const exhaustive: never = scheme;
      errors.push(`Unsupported identifier scheme: ${String(exhaustive)}`);
    }
  }
  return { valid: errors.length === 0, scheme, normalized, errors };
}

export function isIdentifierScheme(value: string): value is IdentifierScheme {
  return SCHEMES.includes(value as IdentifierScheme);
}