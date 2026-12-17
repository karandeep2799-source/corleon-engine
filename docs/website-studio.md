# Corleon Website Studio

Website Studio is an isolated workspace inside the existing Next.js application at /website-studio.

## Features

- Generate a website content and design blueprint through the existing protected AI chat route.
- Reuse the AI provider configuration and session-scoped Corleon access token.
- Start from creative studio, storefront, or personal portfolio directions.
- Edit brand copy, page sections, section order, calls to action, and color tokens with a live responsive preview.
- Save one working draft in the current browser's local storage.
- Export a standalone HTML file with escaped text and validated color values.

## Configuration

No new environment variables or API credentials are introduced. AI generation requires the existing server-side configuration: CORLEON_AI_ACCESS_TOKEN and at least one of OPENAI_API_KEY, ANTHROPIC_API_KEY, or GOOGLE_GENERATIVE_AI_API_KEY.

The browser sends the private workspace access token to the existing protected AI route. Provider API keys remain server-side. The token is stored in sessionStorage for the current browser session, matching the existing command-center behavior.

## Persistence and publishing boundaries

- Draft persistence is browser-local only; this release does not create database records or claim cloud synchronization.
- HTML export creates a file locally; it does not purchase domains, configure DNS, provision hosting, or publish a site.
- No payment action, external account creation, environment-variable update, database migration, or autonomous publishing behavior is included.
- Promotion from a Vercel preview to production remains a separate, explicit approval step.

## Validation

Run the web workspace checks from the repository root:

- pnpm --filter @corleon/web test
- pnpm --filter @corleon/web typecheck
- pnpm --filter @corleon/web lint
- pnpm --filter @corleon/web build
