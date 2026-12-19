# GitHub Pull Request Artifacts

Corleon exposes GitHub's pull request artifacts REST API through a server-side integration. The upstream GitHub feature is in public preview and may change.

## API surface

- `GET /api/integrations/github/pulls/:pullNumber/artifacts?owner=:owner&repo=:repo` — list artifacts, with `page`, `per_page`, and `commit_oid=current|all|<40-char-sha>`.
- `GET /api/integrations/github/pulls/:pullNumber/artifacts/:identifier?owner=:owner&repo=:repo` — retrieve an artifact by its numeric artifact number and retained versions.
- `PUT .../:identifier` — create or replace the authenticated GitHub caller's artifact by name. Supports `generic` Markdown and `embedded_html`.
- `PATCH .../:identifier` — add a retained version by updating content and/or commit association.
- `DELETE .../:identifier` — delete by artifact number or the authenticated caller's exact artifact name.

All responses are private and non-cacheable. The integration validates repository identifiers, pull request numbers, pagination, artifact names, commit IDs, and request body size. GitHub credentials remain server-side.

## Configuration

Set the following variables in the server environment (never commit populated values):

| Variable | Purpose |
| --- | --- |
| `GITHUB_INTELLIGENCE_ENABLED=true` | Enables existing GitHub Intelligence routes. |
| `GITHUB_PULL_REQUEST_ARTIFACTS_ENABLED=true` | Explicitly enables this preview integration. |
| `GITHUB_TOKEN` | GitHub App installation/user token or fine-grained PAT with repository access and `Pull requests: read` for reads; `Pull requests: write` for mutations. |
| `CORLEON_GITHUB_ARTIFACTS_ACCESS_TOKEN` | Separate high-entropy Corleon bearer token required for PUT, PATCH, and DELETE requests. |

Do not enable write access on a publicly reachable deployment without placing the routes behind your application's authenticated session/authorization layer and restricting token distribution. The bearer token is an additional server-side gate, not a substitute for user-level authorization or rate limiting. Keep the feature flag disabled until that access layer is configured.

## Behavior and safeguards

- List defaults to `commit_oid=current` when the query parameter is omitted upstream; use `all` to include artifacts irrespective of commit association.
- Artifact reads require numeric identifiers, matching GitHub's endpoint behavior.
- PUT requires a name identifier; numeric identifiers are rejected.
- Artifact type is immutable. HTML artifacts must be created with `type: "embedded_html"`.
- PATCH creates a new retained version; it does not overwrite version history.
- Deletion is exposed only as an explicit DELETE request and is gated by the separate Corleon write token.
- GitHub 409 conflicts and 429 throttling are surfaced as corresponding HTTP statuses.
- No GitHub API token or upstream error payload containing credentials is returned to clients.

## Request examples

List:
```http
GET /api/integrations/github/pulls/92/artifacts?owner=octocat&repo=hello-world&commit_oid=all
```

Create a Markdown artifact:
```http
PUT /api/integrations/github/pulls/92/artifacts/ci-summary?owner=octocat&repo=hello-world
Authorization: Bearer <CORLEON_GITHUB_ARTIFACTS_ACCESS_TOKEN>
Content-Type: application/json

{"type":"generic","body":"## CI summary\n\nAll checks passed."}
```

Update a version:
```http
PATCH /api/integrations/github/pulls/92/artifacts/ci-summary?owner=octocat&repo=hello-world
Authorization: Bearer <CORLEON_GITHUB_ARTIFACTS_ACCESS_TOKEN>
Content-Type: application/json

{"body":"## CI summary\n\nChecks passed on the latest commit.","commit_oid":"<40-character-commit-sha>"}
```

## Verification

Run `pnpm --filter @corleon/web test`, `pnpm --filter @corleon/web typecheck`, and `pnpm --filter @corleon/web lint`. No deployment or production environment changes are performed by this integration PR.
