#!/usr/bin/env bash
set -Eeuo pipefail
script="scripts/install-claude-code-toolchain.sh"
test -s "$script"
bash -n "$script"
grep -q 'superpowers@claude-plugins-official' "$script"
grep -q 'Graphify-Labs/graphify-claude-plugin' "$script"
grep -q 'ChromeDevTools/chrome-devtools-mcp' "$script"
grep -q 'OmniRoute is a separately hosted gateway' "$script"
grep -q 'not legible enough' "$script"
if grep -Eq 'ANTHROPIC_API_KEY=|OPENAI_API_KEY=|sk-[A-Za-z0-9]+' "$script"; then
  echo "Unexpected credential-like literal in installer" >&2
  exit 1
fi
echo "Claude Code toolchain installer checks passed."
