# Corleon YouTube Growth Engine

## Scope

The YouTube Growth Engine is a multi-channel creator intelligence workspace inside the existing Next.js application. Its first monitored channel is **@RaghavMongaGaming**. Monitoring that public channel does not imply ownership, partnership, or permission to publish on it.

## Public monitoring

- Uses the YouTube Data API v3 from a server-side route.
- Resolves public channel handles with `channels.list` and `forHandle`.
- Reads public channel metadata and statistics.
- Reads the channel's public uploads playlist and the latest ten public videos.
- Displays descriptive metrics only. Subscriber totals may be hidden or rounded by YouTube.
- The API key is read only from `YOUTUBE_DATA_API_KEY`; it is never sent to the browser.
- Responses are cached for 15 minutes. The route applies input validation, an eight-second upstream timeout, and bounded video retrieval.

## Setup

1. Create or select a Google Cloud project.
2. Enable YouTube Data API v3 and create an API key.
3. Restrict the key to YouTube Data API v3 and appropriate server-side usage restrictions.
4. Add `YOUTUBE_DATA_API_KEY` to the Vercel Preview environment first.
5. Redeploy a Preview and open `/youtube-growth`.
6. Confirm the default channel and a second public channel can be loaded before enabling Production configuration.

No Google API key is committed to the repository.

## Creator authorization roadmap

Private YouTube Analytics and channel-management actions require the channel owner or an authorized channel manager to complete OAuth consent. Do not request owner-only scopes for public monitoring. Add OAuth only after implementing encrypted token storage, CSRF/state validation, PKCE where applicable, refresh-token rotation, organization-level access controls, audit logging, and revocation handling.

Publishing, scheduling, metadata edits, and community posts must remain approval-gated and unavailable until the creator has explicitly connected an account and granted the required scopes.

## Compliance and safety

- Do not buy subscribers, views, likes, or comments.
- Do not create automated viewer accounts, auto-subscribe accounts, view farms, spam comments, or engagement exchanges.
- Do not scrape private analytics or bypass YouTube access controls.
- Use public data only for third-party channel analysis.
- Keep externally published content behind creator authorization and an explicit approval step.
- Respect YouTube API Services Terms, Developer Policies, quota limits, and data retention requirements.

## Current limitations

The initial implementation is read-only and uses the YouTube Data API. It does not persist channel watchlists, offer historical trend charts, generate AI recommendations, publish content, or expose private YouTube Analytics. Those require, respectively, authenticated workspace persistence, scheduled collection, an AI provider, and creator-owned OAuth authorization.
