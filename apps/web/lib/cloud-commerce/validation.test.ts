import { describe, expect, it } from "vitest";
import {
  CloudCommerceValidationError,
  parseInventory,
  parsePricePaise,
  requiredText,
  slugify,
  validateWorkspaceSlug,
} from "./validation";

describe("cloud commerce validation", () => {
  it("normalizes workspace slugs and rejects unsafe values", () => {
    expect(validateWorkspaceSlug(null)).toBe("owner-workspace");
    expect(validateWorkspaceSlug("store-01")).toBe("store-01");
    expect(() => validateWorkspaceSlug("../admin")).toThrow(CloudCommerceValidationError);
  });

  it("validates required text and slugifies names", () => {
    expect(requiredText("  New Store ", "Name")).toBe("New Store");
    expect(slugify("Corleon Cloud & Commerce")).toBe("corleon-cloud-commerce");
    expect(() => requiredText(" ", "Name")).toThrow(/Name is required/);
    expect(() => requiredText("x".repeat(121), "Name")).toThrow(/valid characters/);
    expect(() => requiredText("invalid\nname", "Name")).toThrow(/valid characters/);
  });

  it("keeps money in integer paise", () => {
    expect(parsePricePaise("129900")).toBe(BigInt("129900"));
    expect(() => parsePricePaise("1299.00")).toThrow(/whole number of paise/);
    expect(() => parsePricePaise("0")).toThrow(/between/);
  });

  it("validates inventory bounds", () => {
    expect(parseInventory("12")).toBe(12);
    expect(() => parseInventory(-1)).toThrow(/Inventory/);
    expect(() => parseInventory(1.5)).toThrow(/Inventory/);
  });
});
