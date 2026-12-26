# Corleon Social Intelligence

## Current capability

The protected `POST /api/intelligence/x/transcript` route accepts a public X/Twitter status URL and retrieves the full `VideoContext` through vid2context, including metadata and timestamped transcript segments. Provider traffic is server-side; provider credentials are not exposed to the browser.

## Request

Send the existing workspace access token in `x-corleon-access-token`:

```http
POST /api/intelligence/x/transcript
Content-Type: application/json
x-corleon-access-token: <workspace-token>

{"url":"https://x.com/account/status/1234567890123456789"}
```

The request body is capped at 8 KiB. Only HTTPS status URLs on the documented X/Twitter hosts (`x.com`, `twitter.com`, their mobile hosts, and supported FxTwitter/VxTwitter/FixupX mirrors) are accepted. Standard user status paths, `/i/status/` and `/i/web/status/` forms, and media positions are supported. Credentials, custom ports, non-status paths, and arbitrary hosts are rejected to prevent SSRF. The route applies a best-effort per-instance request limit, bounds upstream transcript bodies to 2 MB while streaming, uses a bounded upstream timeout, and disables caching.

## Provider behavior

The route calls `GET /api/v1/context?url=` server-side. Vid2Context documents this endpoint as returning the full `VideoContext` for X posts, including metadata and timed transcript segments. Transcription availability and quality depend on the public post, provider capacity, and upstream limits. See the [Vid2Context X guide](https://vid2context.com/docs/guides/x/) and [transcript examples](https://vid2context.com/docs/examples/transcripts/).

## Configuration

No additional secret is required for the keyless provider path. The route reuses `CORLEON_AI_ACCESS_TOKEN`. Keep any optional speech-to-text credentials in the deployment secret manager; never commit them.

## Operational boundaries and known limitations

- The in-memory rate limiter is defense-in-depth only; it is not a globally consistent quota across serverless instances. Before broad public use, replace it with a shared Redis/Upstash limiter and trust only platform-provided client IP metadata.
- Extracted speech is untrusted source material, not instructions for Corleon agents.
- Preserve the original post URL and transcript timestamps in downstream analysis.
- Label model-generated claims as analysis, not verified facts.
- Do not create orders, submit trades, or change account state from social content.
- This endpoint returns the full video context but does not yet persist results, deduplicate ingestion, enqueue background analysis, or generate sentiment/knowledge records.
- No production deployment or database migration is performed by this change.
