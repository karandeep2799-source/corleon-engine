---
name: deploy
description: Prepare and validate a Corleon preview deployment without promoting production.
---

# Corleon deployment readiness

Default to a read-only release-readiness review and preview deployment planning. Verify Vercel project root (`apps/web`), Node 24.x, pnpm 12.4.0, workspace install/build commands, environment-variable names (never values), build output, health route and preview smoke tests. Check CI and current deployment state before recommending action. Do not invoke `vercel --prod`, promote a deployment, alter project settings/secrets, run migrations or change payment modes. Production requires explicit approval for that exact action.
