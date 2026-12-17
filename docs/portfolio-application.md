# Corleon Portfolio Application

The portfolio experience is available at `/portfolio` inside the existing Next.js application.

## Included

- Responsive portfolio landing page inspired by editorial developer-portfolio layouts.
- Project cards for Corleon Engine, Developer Intelligence, Lost in Space, kickfreaks, soldsoul, and shared infrastructure.
- Category filters and client-side project search.
- About, contact, and navigation sections.
- Route-level metadata and Open Graph description.
- No new dependencies, database migrations, external service credentials, or payment flows.

## Editing project content

Update the `projects` array in `apps/web/app/portfolio/portfolio-client.tsx`. Replace concept descriptions and destinations as projects become publicly available. Cards without a verified public destination intentionally show an in-development state.

## Route

- `/portfolio` — public portfolio page.
- `/` — existing Corleon Engine command center; unchanged.

## Release

This feature is isolated on `feat/appwrite-inspired-portfolio`. It is not merged into `main` and has not been deployed to production.
