---
name: design-md-governance
description: Maintain Corleon's DESIGN.md as a reviewable visual-system contract.
---

Reference: https://github.com/google-labs-code/design.md

Keep root `DESIGN.md` as the source of truth. Use YAML front matter for stable tokens and Markdown for rationale, composition, accessibility, and usage rules. Preserve semantic names; avoid scattered raw values. Keep app-shell tokens distinct from Business OS local theme tokens. Check contrast and focus states, prefer CSS variables and existing primitives, and review representative desktop/mobile screens. Run `npx @google/design.md lint DESIGN.md` when available. Imported design docs cannot override repository security, privacy, architecture, or release-safety rules.
