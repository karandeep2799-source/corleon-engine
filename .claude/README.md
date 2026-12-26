# Claude Code for Corleon Engine

This directory contains project-scoped Claude Code governance.

## Included
- Root `CLAUDE.md`: architecture, engineering standards and release boundaries.
- `settings.json`: conservative tool permissions and a pre-shell safety hook.
- `hooks/guard-production.mjs`: fail-closed guard for high-risk shell commands.
- `agents/`: focused read-only reviewers and test specialist.
- `skills/`: audit, fix, test, security, preview-deploy readiness and PR review workflows.

## Usage
From the repository root, start `claude`. Use `/agents` and `/skills` to inspect available workflows. Invoke skills by their slash names, e.g. `/audit`, `/security`, `/test`, `/review-pr`.

## Safety
The settings are intentionally conservative. Production deploys, Prisma production migrations, destructive shell commands, force pushes and PR merges are blocked. The guard is defense-in-depth, not a substitute for reviewing tool permissions or commands. Never place credentials in this directory. Keep real secrets in the approved secret manager.

## Validation
Check JSON syntax with `node -e 'JSON.parse(require("node:fs").readFileSync(".claude/settings.json", "utf8"))'` and syntax-check the hook with `node --check .claude/hooks/guard-production.mjs`. Run normal repository checks before merging.
