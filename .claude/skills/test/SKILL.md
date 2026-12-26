---
name: test
description: Run and improve safe automated tests for Corleon Engine.
---

# Corleon test workflow

Read root and workspace package scripts before running commands. Identify the narrowest relevant tests and run them first. Then run applicable `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. Do not run live payment/trading actions, production migrations or destructive integration tests. If a test needs credentials or services, use documented mocks/test credentials and never request or print secrets. Report pass/fail/skip accurately and add regression tests when implementation is requested.
