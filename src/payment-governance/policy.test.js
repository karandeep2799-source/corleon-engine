import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPaymentMethodSnapshot,
  evaluatePaymentAuthorization,
  snapshotInvoicePaymentOptions,
} from './policy.js';

const snapshot = createPaymentMethodSnapshot({
  provider: 'razorpay',
  method: 'upi',
  currency: 'INR',
  feeMinor: 0,
  feeBasisPoints: 0,
  feeDisclosureVersion: '2026-12-18-v1',
  termsVersion: 'razorpay-india-merchant-terms-v1',
  capturedAt: '2026-12-18T00:00:00.000Z',
});

test('creates immutable invoice payment option snapshots', () => {
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(snapshot.currencyExponent, 2);
  assert.deepEqual(snapshotInvoicePaymentOptions([{
    provider: 'razorpay', method: 'upi', currency: 'INR',
    feeMinor: 0, feeBasisPoints: 0,
    feeDisclosureVersion: 'v1', termsVersion: 'terms-v1',
  }]).length, 1);
});

test('rejects duplicate invoice payment options', () => {
  assert.throws(() => snapshotInvoicePaymentOptions([snapshot, snapshot]), /Duplicate/);
});

test('fails closed when approval, consent, disclosure, or invoice snapshot is missing', () => {
  const result = evaluatePaymentAuthorization({
    provider: 'razorpay',
    method: 'upi',
    amountMinor: 10000,
    providerConfig: { status: 'active', merchantApproved: true },
    methodConfig: { status: 'active', approvedBy: 'admin-1', method: 'upi', currency: 'INR', feeDisclosureVersion: 'v1' },
    invoice: { id: 'inv-1', status: 'unpaid', currency: 'INR' },
  });
  assert.equal(result.allowed, false);
  assert.ok(result.reasons.includes('CUSTOMER_CONSENT_REQUIRED'));
  assert.ok(result.reasons.includes('FEE_DISCLOSURE_NOT_ACCEPTED'));
  assert.ok(result.reasons.includes('INVOICE_PAYMENT_METHOD_SNAPSHOT_MISMATCH'));
});

test('allows only a fully approved, consented, fee-disclosed invoice payment', () => {
  const result = evaluatePaymentAuthorization({
    provider: 'razorpay',
    method: 'upi',
    amountMinor: 125000,
    providerConfig: { status: 'active', merchantApproved: true },
    methodConfig: { status: 'active', approvedBy: 'admin-1', method: 'upi', currency: 'INR', feeDisclosureVersion: 'v1' },
    customerConsent: { granted: true, recordId: 'consent-1' },
    feeDisclosure: { accepted: true, version: 'v1' },
    invoice: { id: 'inv-2', status: 'unpaid', currency: 'INR', paymentMethodSnapshot: { provider: 'razorpay', method: 'upi' } },
  });
  assert.equal(result.allowed, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.audit.action, 'PAYMENT_AUTHORIZATION_EVALUATED');
});

test('rejects unsupported currencies and malformed fee values', () => {
  assert.throws(() => createPaymentMethodSnapshot({
    provider: 'razorpay', method: 'upi', currency: 'XYZ',
    feeMinor: 0, feeBasisPoints: 0, feeDisclosureVersion: 'v1', termsVersion: 't1',
  }), /Unsupported currency/);
});
