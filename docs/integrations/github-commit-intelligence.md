# GitHub Engineering Intelligence

Corleon's GitHub integration provides read-only, on-demand commit, pull-request, and CI check-run data through the existing Next.js application. The API returns normalized event envelopes suitable for a downstream Knowledge Pipeline. This phase does not persist data or run background synchronization.

## Endpoints

### Commit history

`GET /api/integrations/github/commits`

Required: `owner`, `repo`.

Optional: `sha`, `path`, `author`, `since`, `until`, `page`, `per_page`.

Example:

```http
GET /api/integrations/github/commits?owner=octocat&repo=Hello-World&per_page=50
```

The response normalizes commit SHA, message, browser URL, author and committer metadata, signature verification result, comment count, and pagination. GitHub's signature verification result is preserved as reported; an unsigned or unverified commit is not automatically classified as malicious.

### Pull requests

`GET /api/integrations/github/pull-requests`

Required: `owner`, `repo`.

Optional: `state=open|closed|all` (default `open`), `per_page=1..100` (default `30`).

Example:

```http
GET /api/integrations/github/pull-requests?owner=octocat&repo=Hello-World&state=all&per_page=50
```

The response includes PR number, title, state, draft flag, author, head/base refs, head SHA, labels, timestamps, and browser URL. It also emits a normalized `events` array with stable external identifiers for downstream ingestion.

### CI check runs

`GET /api/integrations/github/check-runs`

Required: `owner`, `repo`, `ref` (a 7–40 character hexadecimal commit SHA).

Example:

```http
GET /api/integrations/github/check-runs?owner=octocat&repo=Hello-World&ref=0123456789abcdef0123456789abcdef01234567
```

The response includes check-run name, status, conclusion, timestamps, details URL, and commit SHA, plus normalized Knowledge Pipeline events. The endpoint reads GitHub Check Runs; it does not trigger, rerun, cancel, or modify workflows.

## Configuration and permissions

Set these server-side environment variables:

- `GITHUB_INTELLIGENCE_ENABLED=true` to enable all GitHub Intelligence routes.
- `GITHUB_ALLOWED_REPOSITORIES` to an explicit comma-separated allowlist of `owner/repository` pairs. Wildcards are not supported; an empty or malformed list disables access.
- `GITHUB_TOKEN` to a fine-grained personal access token or GitHub App installation token scoped to only the allowlisted repositories.

Minimum fine-grained repository permissions:

- **Contents: read-only** — commit history.
- **Pull requests: read-only** — pull request metadata.
- **Checks: read-only** — CI check runs.

Do not grant write permissions for this integration. Never expose the token to browser code, query strings, logs, or API responses. Keep the feature flag disabled until the secret, least-privilege permissions, and repository allowlist have been configured.

## Security and operational behavior

- All routes are GET-only, feature-flagged, and restricted to exact allowlisted repositories.
- Missing or malformed allowlist configuration fails closed with HTTP 503; unlisted repositories return HTTP 403.
- No repository, PR, review, check-run, or workflow mutations.
- No webhook registration, persistence, scheduled jobs, or migrations.
- GitHub REST API version header is pinned to `2026-03-10`.
- Responses use `Cache-Control: private, no-store`.
- Inputs are validated; page sizes are bounded.
- Upstream requests time out after ten seconds.
- Credentials and raw upstream error bodies are never returned.
- GitHub rate-limit exhaustion maps to HTTP 429.

## Knowledge Pipeline contract

Each returned event includes:

- `id`: stable source-scoped event identifier.
- `source`: `github`.
- `eventType`: `pull_request` or `check_run`.
- `repository`, `occurredAt`, `title`, `status`, `url`, and `externalId`.
- `summary`: compact human-readable event summary.

These are retrieval-time event envelopes, not durable records. A later ingestion phase should add deduplication, retention, tenant/repository authorization, and audit logging before storing them. AI code review should consume PR diffs and CI evidence in a separate advisory workflow; it must not approve, request changes, comment, or merge automatically.

## Validation

The Vitest suite covers input validation, repository allowlist enforcement, PR/check-run normalization, event mapping, missing-token behavior, and credential non-disclosure. Run:

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```
