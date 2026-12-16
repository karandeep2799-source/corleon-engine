# GitHub Commit Intelligence

Corleon exposes a read-only GitHub commit-history endpoint through the existing Next.js application.

## Endpoint

`GET /api/integrations/github/commits`

Required query parameters:

- `owner`: GitHub repository owner.
- `repo`: repository name.

Optional query parameters:

- `sha`: branch, tag, or commit SHA filter.
- `path`: repository file path filter.
- `author`: GitHub login or author email.
- `since`, `until`: ISO-8601 UTC timestamps.
- `page`: 1-based page (default 1).
- `per_page`: 1–100 (default 30).

Example:

```http
GET /api/integrations/github/commits?owner=octocat&repo=Hello-World&per_page=50
```

The response normalizes commit SHA, message, browser URL, author and committer metadata, signature verification result, comment count, and pagination. The GitHub-provided signature verification result is preserved as reported; an unsigned or unverified commit is not automatically classified as malicious.

## Configuration

Set these server-side environment variables in the deployment environment:

- `GITHUB_INTELLIGENCE_ENABLED=true` to enable the route.
- `GITHUB_TOKEN` to a fine-grained GitHub token or GitHub App installation token with **Contents: read-only** access to the intended repositories.

Do not use a personal access token with broad write scopes. Never expose the token to browser code, query strings, logs, or API responses. Keep the feature flag disabled until the secret and repository permissions have been configured.

## Operational and security behavior

- Read-only GET requests; no repository mutations or webhook registration.
- Fixed GitHub REST API version header: `2026-03-10`.
- Private, no-store response caching.
- Strict input validation and bounded pagination.
- Ten-second upstream timeout.
- Normalized upstream errors; credentials and upstream response bodies are not returned.
- GitHub rate-limit exhaustion maps to HTTP 429.

## Scope and next steps

This first slice provides live, on-demand commit retrieval. It does not persist commits, schedule synchronization, ingest webhooks, or expose branch/PR association endpoints. Those should be added with a reviewed persistence and event-ingestion design rather than silently creating database migrations or background jobs.
