#!/usr/bin/env bash
set -Eeuo pipefail
bash -n scripts/claude-omniroute-dev.sh
grep -q 'ANTHROPIC_BASE_URL' scripts/claude-omniroute-dev.sh
grep -q 'ANTHROPIC_AUTH_TOKEN' scripts/claude-omniroute-dev.sh
grep -q 'OMNIROUTE_ALLOW_REMOTE' scripts/claude-omniroute-dev.sh
grep -q '127.0.0.1' scripts/claude-omniroute-dev.sh
grep -q 'OpenAI-compatible API' docs/omniroute-development-routing.md
if grep -Eq 'sk-[A-Za-z0-9]{12,}|oma_live_[A-Za-z0-9]+' scripts/claude-omniroute-dev.sh docs/omniroute-development-routing.md; then
  echo 'Unexpected credential-like literal found' >&2
  exit 1
fi
echo 'OmniRoute development routing checks passed.'