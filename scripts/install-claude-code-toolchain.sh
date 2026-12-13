#!/usr/bin/env bash
set -Eeuo pipefail

# Interactive, repeatable installer for the verified Claude Code plugins
# demonstrated in the Corleon Engine developer-tooling reference video.
# This script never handles API keys or configures production services.

if ! command -v claude >/dev/null 2>&1; then
  echo "Claude Code CLI was not found. Install Claude Code first: https://code.claude.com/"
  exit 1
fi

echo "Claude Code: $(claude --version 2>/dev/null || echo installed)"
echo "This installs marketplace plugins on this workstation only."
echo "No provider credentials or production settings will be changed."
echo

confirm() {
  local label="$1"
  local answer
  read -r -p "Install ${label}? [y/N] " answer
  [[ "$answer" =~ ^([yY]|[yY][eE][sS])$ ]]
}

run_plugin() {
  local label="$1"
  shift
  if confirm "$label"; then
    echo "-> $*"
    "$@"
  else
    echo "Skipped: $label"
  fi
  echo
}

run_plugin "Superpowers (spec-first workflow, TDD and review skills)" \
  claude plugin install superpowers@claude-plugins-official

if confirm "Graphify marketplace and plugin (hosted code graph; browser sign-in required)"; then
  claude plugin marketplace add Graphify-Labs/graphify-claude-plugin
  claude plugin install graphify@graphify
else
  echo "Skipped: Graphify"
fi
echo

if confirm "Chrome DevTools MCP plugin (browser inspection; use a clean browser profile)"; then
  claude plugin marketplace add ChromeDevTools/chrome-devtools-mcp
  claude plugin install chrome-devtools-mcp@chrome-devtools-plugins
else
  echo "Skipped: Chrome DevTools MCP"
fi
echo

cat <<'NOTICE'
OmniRoute is a separately hosted gateway, not a Claude Code plugin.
Follow https://github.com/cheaper-inference/OmniRoute and configure it only
after securing the service and verifying a non-production test request.

The fifth Microsoft-branded item in the reference video is not legible enough
to identify safely. It has intentionally not been installed.

Restart Claude Code, then run /plugin and /skills to verify the plugins.
NOTICE
