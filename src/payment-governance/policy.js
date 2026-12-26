/**
 * Corleon Payment Governance
 *
 * Provider-independent, fail-closed policy primitives.
 * Call evaluatePaymentAuthorization() before creating any provider payment intent.
 * This module does not process money, verify provider webhooks, or replace
 * provider-specific contracts/compliance requirements.
 */

export const PAYMENT_PROVIDERS = Object.freeze(['stripe', 'razorpay', 'paypal']);
export const PAYMENT_METHOD_STATES = Object.freeze(['disabled', 'pending_approval', 'active']);

const CURRENCY_EXPONENTS = Object.freeze({
  INR: 2, USD: 2, GBP: 2, EUR: 2, AUD: 2, CAD: 2, NZD: 2, JPY: 0,
});

function requiredString(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${field} is required`);
  }
  return value.trim();
}

export function createPaymentMethodSnapshot(input) {
  const provider = requiredString(input.provider, 'provider').toLowerCase();
  const method = requiredString(input.method, 'method');
  const currency = requiredString(input.currency, 'currency').toUpperCase();
  if (!PAYMENT_PROVIDERS.includes(provider)) throw new TypeError('Unsupported payment provider');
  if (!Object.hasOwn(CURRENCY_EXPONENTS, currency)) throw new TypeError('Unsupported currency');
  if (!Number.isSafeInteger(input.feeMinor) || input.feeMinor < 0) {
    throw new TypeError('feeMinor must be a non-negative safe integer');
  }
  if (!Number.isSafeInteger(input.feeBasisPoints) || input.feeBasisPoints < 0 || input.feeBasisPoints > 10000) {
    throw new TypeError('feeBasisPoints must be between 0 and 10000');
  }
  if (typeof input.feeDisclosureVersion !== 'string' || !input.feeDisclosureVersion.trim()) {
    throw new TypeError('feeDisclosureVersion is required');
  }
  if (typeof input.termsVersion !== 'string' || !input.termsVersion.trim()) {
    throw new TypeError('termsVersion is required');
  }

  return Object.freeze({
    provider,
    method,
    currency,
    currencyExponent: CURRENCY_EXPONENTS[currency],
    feeMinor: input.feeMinor,
    feeBasisPoints: input.feeBasisPoints,
    feeDisclosureVersion: input.feeDisclosureVersion.trim(),
    termsVersion: input.termsVersion.trim(),
    capturedAt: (input.capturedAt instanceof Date ? input.capturedAt : new Date(input.capturedAt || Date.now())).toISOString(),
  });
}

/**
 * Fail closed unless provider, method, merchant approval, customer consent,
 * and fee disclosure are all explicitly present and current.
 */
export function evaluatePaymentAuthorization(input) {
  const reasons = [];
  const provider = String(input.provider || '').toLowerCase();
  const method = String(input.method || '');
  const config = input.providerConfig || {};
  const methodConfig = input.methodConfig || {};

  if (!PAYMENT_PROVIDERS.includes(provider)) reasons.push('PROVIDER_UNSUPPORTED');
  if (config.status !== 'active') reasons.push('PROVIDER_NOT_ACTIVE');
  if (config.merchantApproved !== true) reasons.push('MERCHANT_APPROVAL_REQUIRED');
  if (methodConfig.status !== 'active') reasons.push('PAYMENT_METHOD_NOT_ACTIVE');
  if (methodConfig.approvedBy) {
    // approvedBy is retained for audit display; it is not itself an authorization.
  } else {
    reasons.push('PAYMENT_METHOD_APPROVAL_REQUIRED');
  }
  if (methodConfig.method !== method) reasons.push('PAYMENT_METHOD_MISMATCH');
  if (input.customerConsent?.granted !== true) reasons.push('CUSTOMER_CONSENT_REQUIRED');
  if (!input.customerConsent?.recordId) reasons.push('CONSENT_RECORD_REQUIRED');
  if (input.feeDisclosure?.accepted !== true) reasons.push('FEE_DISCLOSURE_NOT_ACCEPTED');
  if (!input.feeDisclosure?.version || input.feeDisclosure.version !== methodConfig.feeDisclosureVersion) {
    reasons.push('FEE_DISCLOSURE_VERSION_MISMATCH');
  }
  if (input.invoice?.status !== 'issued' && input.invoice?.status !== 'unpaid') {
    reasons.push('INVOICE_NOT_PAYABLE');
  }
  if (input.invoice?.paymentMethodSnapshot?.provider !== provider
      || input.invoice?.paymentMethodSnapshot?.method !== method) {
    reasons.push('INVOICE_PAYMENT_METHOD_SNAPSHOT_MISMATCH');
  }
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) {
    reasons.push('INVALID_AMOUNT_MINOR');
  }
  if (input.invoice?.currency !== methodConfig.currency) reasons.push('CURRENCY_MISMATCH');

  return Object.freeze({
    allowed: reasons.length === 0,
    reasons: Object.freeze(reasons),
    audit: Object.freeze({
      action: 'PAYMENT_AUTHORIZATION_EVALUATED',
      provider,
      method,
      invoiceId: input.invoice?.id || null,
      consentRecordId: input.customerConsent?.recordId || null,
      feeDisclosureVersion: input.feeDisclosure?.version || null,
      amountMinor: Number.isSafeInteger(input.amountMinor) ? input.amountMinor : null,
      currency: input.invoice?.currency || null,
    }),
  });
}

/**
 * Capture payment-method terms on an invoice. Existing invoices should never
 * silently inherit newly enabled methods or changed fee schedules.
 */
export function snapshotInvoicePaymentOptions(options) {
  if (!Array.isArray(options) || options.length === 0) {
    throw new TypeError('At least one approved payment option is required');
  }
  const snapshots = options.map(createPaymentMethodSnapshot);
  const unique = new Set(snapshots.map((item) => `${item.provider}:${item.method}:${item.currency}`));
  if (unique.size !== snapshots.length) throw new TypeError('Duplicate payment option');
  return Object.freeze(snapshots);
}
