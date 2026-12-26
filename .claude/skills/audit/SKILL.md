---
name: audit
description: Read-only Corleon repository, feature, CI or deployment-readiness audit.
---

# Corleon audit

1. Confirm branch, working tree and applicable `CLAUDE.md` / `AGENTS.md` instructions.
2. Trace the requested feature through UI, route handlers, services, persistence and integrations.
3. Inspect tests, package scripts, workflow configuration and relevant deployment configuration.
4. Review correctness, authn/authz, validation, data integrity, money handling, secrets, dependencies, accessibility and responsive behavior as applicable.
5. Do not edit files, mutate GitHub/Vercel settings, run migrations, or trigger production actions.
6. Report only evidence-backed findings, ordered Critical/High/Medium/Low, with file/line and remediation. Separate confirmed issues from risks and unknowns.
7. End with checks already run, checks not run and a safe next step.
