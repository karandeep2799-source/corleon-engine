# @corleon/securities-reference

Corleon Engine's identifier validation and provider-contract package.

## Supported identifiers

- CUSIP and CINS: 9-character format and check-digit validation.
- ISIN: 12-character format and Luhn check digit.
- LEI: 20-character format and MOD 97 check.
- MIC: 4-character format validation only.
- CEI: 10-character format validation only.

MIC and CEI format checks do not prove assignment or active status. All check-digit
validation is structural validation, not confirmation that an identifier is
assigned, current, licensed, or associated with a particular issuer/security.

## Commands

Run from the repository root:

```sh
pnpm --filter @corleon/securities-reference build
pnpm --filter @corleon/securities-reference typecheck
pnpm --filter @corleon/securities-reference test
```

## Provider access

The CGS adapter is intentionally unconfigured and makes no network calls.
Enable a live provider only after licensing, permitted uses, retention,
redistribution rights, credentials, quotas, and security controls are approved.

## Integration

The package is consumed by the Next.js workspace through the existing pnpm
monorepo. See `docs/securities-reference/TECHNICAL_SPEC.md` for data model,
API contract, security, and rollout details.