import test from "node:test";
import assert from "node:assert/strict";
import { validateIdentifier, cusipCheckDigit, validateCusipCheckDigit, validateIsinCheckDigit } from "../dist/index.js";

test("normalizes whitespace and case", () => {
  assert.equal(validateIdentifier("MIC", " xnas ").normalized, "XNAS");
  assert.equal(validateIdentifier("MIC", " xnas ").valid, true);
});

test("validates CUSIP check digit", () => {
  assert.equal(cusipCheckDigit("03783310"), 0);
  assert.equal(validateCusipCheckDigit("037833100"), true);
  assert.equal(validateIdentifier("CUSIP", "037833100").valid, true);
});

test("rejects invalid CUSIP check digit", () => {
  assert.equal(validateIdentifier("CUSIP", "037833101").valid, false);
});

test("validates known ISIN", () => {
  assert.equal(validateIsinCheckDigit("US0378331005"), true);
  assert.equal(validateIdentifier("ISIN", "us0378331005").valid, true);
});

test("rejects malformed values", () => {
  assert.equal(validateIdentifier("MIC", "XNASX").valid, false);
  assert.equal(validateIdentifier("LEI", "not-an-lei").valid, false);
});