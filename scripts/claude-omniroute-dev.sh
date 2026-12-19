#!/usr/bin/env bash
set -Eeuo pipefail

# Start Claude Code through a developer-controlled OmniRoute gateway.
# Credentials are read from the current process environment only.

if ! command -v claude >/dev/null 2>&1; then
  echo 'Claude Code CLI not found. Install it before using this helper.' >&2
  exit 127
fi

BASE_URL="${OMNIROUTE_BASE_URL:-http://127.0.0.1:20128}"
API_KEY="${OMNIROUTE_API_KEY:-}"
MODEL="${OMNIROUTE_MODEL:-}"

if [[ -z "$API_KEY" ]]; then
  echo 'OMNIROUTE_API_KEY is required in the current shell. No key is stored by this script.' >&2
  exit 2
fi

if [[ "$BASE_URL" == *"/v1" || "$BASE_URL" == *"/v1/" ]]; then
  echo 'OMNIROUTE_BASE_URL must be the gateway root, without /v1.' >&2
  exit 2
fi

if [[ "$BASE_URL" != http://127.0.0.1:* && "$BASE_URL" != http://localhost:* && "$BASE_URL" != http://\[::1\]:* ]]; then
  if [[ "${OMNIROUTE_ALLOW_REMOTE:-0}" != "1" || "$BASE_URL" != https://* ]]; then
    echo 'Remote gateway use requires HTTPS and OMNIROUTE_ALLOW_REMOTE=1.' >&2
    exit 2
  fi
fi

export ANTHROPIC_BASE_URL="$BASE_URL"
export ANTHROPIC_AUTH_TOKEN="$API_KEY"
export CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY="${CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY:-1}"
if [[ -n "$MODEL" ]]; then
  export ANTHROPIC_MODEL="$MODEL"
fi

echo "Starting Claude Code via OmniRoute: $BASE_URL"
echo "Model: ${MODEL:-gateway default}"
exec claude "$@"