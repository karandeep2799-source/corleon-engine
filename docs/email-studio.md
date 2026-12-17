# Corleon Email Studio

A standalone email-design workspace at `/email-studio` in the Corleon Engine Next.js app.

## Included
- Searchable starter library across welcome, commerce, newsletter, product and transactional email categories.
- In-browser template editing for sender, subject, title and message content.
- Responsive email-safe HTML export with table layout, inline styles, viewport metadata and unsubscribe placeholder.
- Preview and generated HTML inspection, copy, and duplicate/new-template workflows.
- No third-party delivery provider, campaign send, tracking pixel, external API, credential, or database dependency.

## Current operating mode
This is a local draft workspace. Templates and edits are held in React state for the current browser session and are not persisted to a server. Export HTML to use the content in a configured sending platform. No email is sent by this module.

## Before enabling delivery
1. Add authenticated, tenant-scoped template persistence and audit events.
2. Add provider adapters (for example Resend or SendGrid) behind server-only credentials.
3. Add explicit campaign approval, suppression/unsubscribe enforcement, rate limits and recipient consent checks.
4. Add webhook signature verification and privacy-safe delivery analytics.
5. Run accessibility, client-rendering and inbox-client compatibility tests before production rollout.
