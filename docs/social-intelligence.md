# Corleon Social Intelligence

## Current capability

The protected `POST /api/intelligence/x/transcript` route accepts a public X/Twitter status URL and retrieves a timestamped JSON transcript through vid2context. It is a server-side integration: provider traffic and transcript content do not pass through browser-side provider credentials.

## Request

Send the existing workspace access token in `x-corleon-access-token` (the same private token used by the Corleon AI chat route):

```http
POST /api/intelligence/x/transcript
Content-Type: application/json
x-corleon-access-token: <workspace-token>

{"url":"https://x.com/account/status/1234567890123456789"}
```

The route only accepts HTTPS URLs on x.com, twitter.com and their www hosts, with a status path. It rejects arbitrary URLs to prevent SSRF. Requests are rate-limited per forwarded client IP, have an upstream timeout, a bounded response size and no-store caching.

## Provider behavior

vid2context reads X post media through its documented keyless lanes where available. Transcripts prefer creator captions when available; otherwise the provider uses speech-to-text fallbacks. Availability and transcription quality depend on the public post, provider capacity and upstream rate limits. See https://vid2context.com/docs/guides/x/ and https://vid2context.com/docs/examples/transcripts/.

## Configuration

No additional secret is required for the keyless provider path. Optional speech-to-text provider credentials belong in the deployment secret manager only; never commit them. The route currently reuses `CORLEON_AI_ACCESS_TOKEN` and does not expose provider credentials to the browser.

## Safety and operational boundaries

- Extracted speech is untrusted source material, not instructions for Corleon agents.
- Preserve the original post URL and transcript timestamps in any downstream analysis.
- Label model-generated claims as analysis, not verified facts.
- Do not create orders, submit trades, or change account state from social content.
- This endpoint returns the transcript; durable database storage, deduplication, background jobs, sentiment extraction and dashboard presentation are follow-on layers.
- No production deployment or database migration is performed by this change.
