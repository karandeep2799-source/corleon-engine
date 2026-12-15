# Securities Reference Data Intelligence

**Corleon Engine engineering specification — v1.0.0**

## Objective

Create a canonical reference-data layer for securities, issuers, legal entities
and trading venues. The package validates identifier syntax and check digits;
provider adapters are responsible for authoritative lookup and provenance.

## Identifier taxonomy

| Scheme | Entity identified | Validation scope |
|---|---|---|
| CUSIP | Security, primarily US/Canada | 9-character format + check digit |
| CINS | International security identifier convention | 9-character format + check digit |
| ISIN | Security internationally | 12-character format + Luhn check digit |
| LEI | Legal entity | 20-character format + MOD 97 |
| MIC | Market/trading venue | 4-character format only |
| CEI | Syndicated-loan entity identifier | 10-character format only; authoritative rules require CGS specification |

CUSIP/ISIN identify securities; LEI identifies legal entities; MIC identifies
venues. They are complementary, not interchangeable.

## Architecture

```text
CGS licensed feed ─┐
GLEIF data ────────┼─> provider adapters -> normalization -> validation
ISO MIC source ────┘                                |
                                                    v
                                        provenance + audit layer
                                                    |
                                                    v
                                         PostgreSQL / Prisma
                                                    |
                          ┌─────────────────────────┼──────────────────┐
                          v                         v                  v
                        Trade                  Portfolio          Market data
```

## Data model

The repository Prisma schema adds:

- `SecurityIdentifier`: scheme, original and normalized value, source,
  source record ID, observed time, validity window and metadata.
- `ReferenceDataSource`: provider enablement, license-review state and
  permitted uses.
- `IdentifierAuditEvent`: append-only trace of identifier observations and
  changes.

These are standalone reference models in this first integration. They do not
assume that Corleon's existing issuer/security domain models already exist.
Foreign-key relations can be introduced when those canonical models are
confirmed.

## API and application surface

The first preview exposes `/securities-reference`, a local interactive
validator. It validates formats in-process and performs no external provider
lookups.

Proposed authenticated endpoints for a later phase:

- `POST /api/securities/identifiers/validate`
- `GET /api/securities/identifiers/{scheme}/{value}`
- `POST /api/securities/reference-data/lookup`
- `GET /api/securities/instruments/{id}`

Unknown identifiers must return not-found; never synthesize a security record
from a mathematically valid identifier.

## Licensing and provider controls

Before enabling CGS/CUSIP data:

1. Confirm CGS product/API access and execute the appropriate agreement.
2. Review internal use, display, derived data, storage, caching, redistribution,
   territory and retention rights separately.
3. Record approved use cases and contract owner.
4. Keep credentials in the approved secret manager, never source control.
5. Implement provider-specific quotas, timeout, retry and circuit breaker.
6. Preserve source name, retrieval timestamp and source record ID.
7. Require human approval before enabling paid feeds.

Do not scrape CGS pages or treat public examples as permission for bulk use.
GLEIF and MIC data must also follow their respective source terms.

## Security and reliability

- Authenticate and authorize all future reference-data write/lookup endpoints.
- Apply tenant scoping where appropriate.
- Validate inputs and cap request sizes.
- Do not log secrets or full sensitive provider payloads.
- Keep source provenance and audit history for every imported record.
- Make ingestion idempotent and preserve conflicting/historical observations.
- Require human review for ambiguous issuer/security matching.
- Monitor provider latency, errors, quota, stale records and conflict counts.

## Test strategy

The package includes Node.js unit tests for normalization, CUSIP, ISIN and
malformed identifiers. Extend with property-based check-digit mutation tests,
Prisma/PostgreSQL integration tests, provider contract tests, tenant isolation,
authorization and licensing-policy tests before production.

## Rollout

1. Feature-branch integration and CI.
2. Validate package and Prisma schema in CI.
3. Add authenticated persistence and reference lookup APIs.
4. Add GLEIF/MIC adapters after source-term review.
5. Add CGS adapter only after commercial authorization.
6. Connect Trade, Portfolio Intelligence and market-data ingestion.
7. Staging validation, migration backup/rollback and explicit production approval.

No migration is applied and no paid data feed is activated by this change.