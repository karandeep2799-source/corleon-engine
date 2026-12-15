#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
corepack enable
pnpm install --frozen-lockfile
npx --yes skills@latest install --agent codex --frozen-lockfile
printf '\nCorleon design toolkit restored. Installed project skills:\n'
npx --yes skills@latest list --agent codex
