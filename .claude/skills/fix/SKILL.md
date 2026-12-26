---
name: fix
description: Implement a focused, production-quality fix in Corleon Engine.
---

# Corleon focused fix

Inspect the relevant code, callers, tests and git diff before editing. State a short plan for non-trivial changes. Preserve existing architecture and unrelated work. Implement the smallest complete fix, including validation, error handling, accessibility and regression tests where relevant. Keep secrets out of source. Never apply migrations, activate live integrations, deploy to production, merge or force-push. Run applicable tests, lint, typecheck and build; report exact results and remaining risks.
