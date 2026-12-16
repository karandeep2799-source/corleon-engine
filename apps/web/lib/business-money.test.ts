import { describe, expect, it } from "vitest";
import { calculateTaxPaise, parseRupeesToPaise } from "./business-money";

describe("business money helpers", () => {
  it("parses INR amounts without floating-point arithmetic", () => {
    expect(parseRupeesToPaise("12500")).toBe(BigInt(1250000));
    expect(parseRupeesToPaise("12500.5")).toBe(BigInt(1250050));
    expect(parseRupeesToPaise("0.09")).toBe(BigInt(9));
  });
  it("rejects malformed or over-precise amounts", () => {
    expect(parseRupeesToPaise("-1")).toBeNull();
    expect(parseRupeesToPaise("1.999")).toBeNull();
    expect(parseRupeesToPaise("1,000")).toBeNull();
    expect(parseRupeesToPaise("")).toBeNull();
  });
  it("calculates GST using integer basis points and rounding", () => {
    expect(calculateTaxPaise(BigInt(100000), 1800)).toBe(BigInt(18000));
    expect(calculateTaxPaise(BigInt(10001), 1800)).toBe(BigInt(1800));
    expect(calculateTaxPaise(BigInt(100000), 0)).toBe(BigInt(0));
  });
  it("rejects invalid GST input", () => {
    expect(() => calculateTaxPaise(-BigInt(1), 1800)).toThrow();
    expect(() => calculateTaxPaise(BigInt(100), 2801)).toThrow();
  });
});
