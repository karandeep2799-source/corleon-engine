# Corleon deployment governance

This repository uses GitHub Actions for pull-request validation and a Vercel
Deployment Check for a post-build smoke test. Vercel retains the currently
aliased production deployment until every required Deployment Check passes.

## GitHub Actions validation

The `CI` workflow runs on pull requests targeting `main` and pushes to
`main`. It installs from the committed pnpm lockfile and runs lint,
typecheck, unit tests, and the production build. Its token is read-only and
checkout credentials are not persisted.

The workflow intentionally does not rewrite or push the lockfile. Update
`pnpm-lock.yaml` locally with the repository's pinned pnpm version and commit
the reviewed result in the same pull request as dependency manifest changes.

## Configure Vercel (one-time project settings)

In the Corleon Engine Vercel project:

1. Open **Settings → Build and Deployment → Deployment Checks**.
2. Add native **Lint** and **Typecheck** checks. Keep them required for
   production. They map to the root package scripts.
3. Add the GitHub Actions check named **Corleon CI** as a required check.
4. Enable Vercel CI for the repository, if available to the team's plan.
5. Add a Vercel CI **Filtered Tasks** check for the web package's
   `lint`, `typecheck`, `test`, and `build` tasks, or use a Deployment
   requirement if the whole deployed package graph should be validated.
   Configure **Fail when no tasks match** where the UI offers it.
6. Add the GitHub check **Corleon deployment smoke - production** as a
   required Deployment Check. If preview smoke checks are also desired, add
   the corresponding preview check separately.
7. Keep automatic production aliasing enabled. Deployment Checks hold the
   new production deployment before its production domain is assigned.

The GitHub repository must be connected through Vercel for GitHub, and the
Vercel Git integration must deliver the `vercel.deployment.ready`
repository_dispatch event. This event is deliberately used instead of
`vercel.deployment.success`: ready fires before Deployment Checks run, so
the smoke test can block promotion.

## Smoke-test contract

`scripts/deployment-smoke.mjs` accepts only HTTPS Vercel deployment hosts
(or the canonical Corleon production hostname), validates the full deployed
commit SHA, requests the homepage without following redirects, and requires
a successful HTML response. It has a 20-second request timeout and no
application secrets.

For protected deployments, configure Vercel Protection Bypass for Automation
only if required. If enabled, add the bypass secret as a GitHub Actions secret
and update the smoke script to send it only to an allowlisted deployment
hostname. Do not disable Deployment Protection globally.

## Branch and repository protection (manual administrative settings)

Configure a ruleset for `main` requiring pull requests and the
`Corleon CI` status check. Require conversation resolution and block force
pushes and branch deletion. Add required reviewers if the repository has
maintainers available. Do not require the deployment-smoke status on PRs:
it is emitted for Vercel deployment events, not ordinary pull requests.

## Operational notes

- GitHub Actions check names are part of the Vercel configuration contract.
  If a workflow/job name changes, update the corresponding Deployment Check.
- Do not use Force Promote except for a documented emergency approved by an
  authorized release operator.
- Do not run database migrations from a check. Validate migrations in CI and
  execute reviewed, backward-compatible migrations through a separate
  controlled release step.
- A homepage smoke check is a baseline, not a replacement for authenticated
  end-to-end tests, API contract tests, accessibility audits, or runtime
  monitoring.
- Vercel plan entitlements and CPU-minute allowances must be confirmed in
  the project dashboard before enabling Vercel CI at scale.

## Verification

Run locally:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

For the deployment smoke script, provide a ready Vercel deployment URL, the
full 40-character commit SHA, and deployment environment:

```bash
DEPLOYMENT_URL=https://your-deployment.vercel.app \
DEPLOYMENT_SHA=<40-character-sha> \
DEPLOYMENT_ENVIRONMENT=preview \
node scripts/deployment-smoke.mjs
```
