# Corleon Payment Governance

## Decision

Use a provider-independent governance layer in front of payment execution. The governance layer is shared by Stripe, Razorpay, PayPal, and future adapters; provider-specific onboarding, payment processing, settlement, dispute handling, and legal terms remain isolated in their respective adapters.

## Current implementation

- `src/payment-governance/policy.js` provides fail-closed authorization checks.
- Invoice payment-option snapshots capture provider, method, currency, fee schedule, fee-disclosure version, and provider-terms version.
- Payment authorization requires an active provider, merchant approval, an explicitly approved method, recorded customer consent, accepted fee disclosure at the current version, an eligible invoice state, matching invoice snapshot, and a positive safe-integer amount in minor currency units.
- The evaluator returns stable denial codes and a structured audit event; it does not execute a payment.

## Required call sequence

1. Load the merchant, provider connection, payment-method approval, invoice, consent, and fee-disclosure records from trusted server-side storage.
2. Build the authorization input from those records. Never accept approval flags, fee amounts, consent IDs, or provider status directly from an untrusted browser request.
3. Call `evaluatePaymentAuthorization(input)`.
4. If `allowed` is false, return a generic authorization failure to the client and persist the detailed reason codes in the protected audit log.
5. If allowed, create the provider payment intent using the server-side provider adapter and an idempotency key.
6. Persist provider references and immutable transaction facts; verify webhook signatures and process events idempotently.
7. Reconcile provider settlement reports against Corleon's independent ledger.

## Non-negotiable controls

- New providers and payment methods start disabled; an authorized administrator must activate them.
- Do not automatically apply newly enabled methods to previously issued invoices. Require an explicit invoice amendment and preserve the original snapshot.
- Any fee, method, currency, or terms-version change requires a new approval and a new disclosure acceptance where applicable.
- Store money as integer minor units (INR paise, USD cents); never use floating-point arithmetic for payment amounts.
- Never store PAN, CVV, raw card data, provider secret keys, or access tokens in the governance records.
- Keep provider credentials server-side and redact them from logs, errors, analytics, and audit payloads.
- Consent records must capture purpose, disclosure version, timestamp, actor/customer reference, and revocation state.
- Refunds, disputes, reversals, and settlements must be separate ledger events, not destructive edits to the original payment.
- Payment execution remains disabled until authentication, organization-level authorization, persistent audit storage, provider adapters, webhook verification, idempotency, and reconciliation are wired and tested.

## India-first rollout

- Start with Razorpay in test mode for Indian merchant flows and INR.
- Keep Stripe behind a separate eligibility and account-configuration gate; do not assume overseas Stripe terms apply to Indian merchants.
- Use provider-specific merchant agreements and current fee schedules. This module records their versions but does not interpret or certify legal compliance.
- GST calculation and invoice tax treatment belong in the invoicing/tax domain, not in the payment-provider fee field.

## Validation

Run the focused policy tests with:

```bash
node --test src/payment-governance/policy.test.js
```

The policy module is intentionally a pure decision component. It is not yet connected to payment-intent creation, the admin UI, Prisma persistence, or production environment configuration. Those integrations must be completed and reviewed before enabling live payments.
