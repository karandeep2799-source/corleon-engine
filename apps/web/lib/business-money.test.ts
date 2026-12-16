import { describe, expect, it } from "vitest";
import { calculateTaxPaise, parseRupeesToPaise } from "./business-money";

describe("business money helpers", () => {
  it("parses INR amounts without floating-point arithmetic", () => {
    expect(parseRupeesToPaise("12500")).toBe(1_250_000n);
    expect(parseRupeesToPaise("12500.5")).toBe(1_250_050n);
    expect(parseRupeesToPaise("0.09")).toBe(9n);
  });
  it("rejects malformed or over-precise amounts", () => {
    expect(parseRupeesToPaise("-1")).toBeNull();
    expect(parseRupeesToPaise("1.999")).toBeNull();
    expect(parseRupeesToPaise("1,000")).toBeNull();
    expect(parseRupeesToPaise("")).toBeNull();
  });
  it("calculates GST using integer basis points and rounding", () => {
    expect(calculateTaxPaise(100_000n, 1800)).toBe(18_000n);
    expect(calculateTaxPaise(10_001n, 1800)).toBe(1_800n);
    expect(calculateTaxPaise(100_000n, 0)).toBe(0n);
  });
  it("rejects invalid GST input", () => {
    expect(() => calculateTaxPaise(-1n, 1800)).toThrow();
    expect(() => calculateTaxPaise(100n, 2801)).toThrow();
  });
});
