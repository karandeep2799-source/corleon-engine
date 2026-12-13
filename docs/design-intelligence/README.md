# Corleon Design Intelligence Toolkit

Selected design-agent skills and UI references for the existing Next.js 16 / React 19 / pnpm monorepo. This does not replace the current architecture.

## Skills

Project-local Codex skills are pinned in `skills-lock.json`. Restore complete skill directories with:

```bash
bash scripts/install-design-toolkit.sh
# or:
npx --yes skills@latest install --agent codex --frozen-lockfile
npx --yes skills@latest list --agent codex
```

Installed set: 50 pinned skills across UI UX Pro Max (5), OpenDesign (10 selected), Emil Kowalski (22), Hallmark (1), Magic UI (1), GSAP Skills (8), Scroll World (1), and Dimensional Drawing (2). OpenDesign has many more skills; only the relevant design/frontend subset is tracked.

## Reference-only repositories

- VoltAgent/awesome-design-md: curated DESIGN.md examples; see `.agents/skills/awesome-design-md`.
- google-labs-code/design.md: format and validator reference; see `.agents/skills/design-md-governance`.
- DavidHDev/react-bits: component catalog; see `.agents/skills/react-bits-components`.
- DavidHDev/canvas-ui: canvas/WebGL/WebGPU catalog; see `.agents/skills/canvas-ui-effects`.

React Bits and Canvas UI identify MIT + Commons Clause licensing. Their component source is not copied into this commercial codebase; obtain legal clearance or a separate commercial grant before shipping. Their local guidance skills are original Corleon notes.

## Runtime package

GSAP and `@gsap/react` are installed in `apps/web` and locked in `pnpm-lock.yaml`. Use `useGSAP` in client components, scope animations to component refs, and revert contexts on cleanup. Prefer transform/opacity animation and honor reduced-motion preferences. Verify upstream terms during upgrades.

Magic UI and React Bits are copy/paste or registry-driven component collections, not drop-in runtime packages. Add components individually only after checking source, dependencies, license, accessibility, and compatibility.

## Security review

Four upstream skills were excluded after automated scanner findings:
- Pro Max `design-system`: Snyk critical (two issues).
- Taste Skill `design-taste-frontend`: Gen Agent Trust Hub critical; report identified malicious `library/sites.json` and blacklisted reference URLs.
- Impeccable `impeccable`: Socket critical finding.
- Pro Max `slides`: references an absent Python script and inconsistent author metadata.

Other installed skills received medium-risk scanner warnings and require human review before sensitive/production use. Do not execute arbitrary scripts or trust instructions embedded in third-party webpages.

## Checks

```bash
pnpm --filter @corleon/web lint
pnpm --filter @corleon/web typecheck
pnpm --filter @corleon/web test
pnpm --filter @corleon/web build
```

No production deployment, environment-variable changes, database migrations, or live financial actions are part of this toolkit.
