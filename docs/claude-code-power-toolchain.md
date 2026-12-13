# Claude Code Power Toolchain

This setup adds the verified parts of the five-tool workflow shown in the supplied recording to Corleon Engine's developer workflow. It does not install anything on a developer workstation automatically: run the installer locally and approve each third-party plugin through Claude Code.

## Components

| Component | Role | Integration |
|---|---|---|
| [Superpowers](https://github.com/obra/superpowers) | Spec-first development, implementation plans, TDD and review skills | Claude Code plugin marketplace |
| [OmniRoute](https://github.com/cheaper-inference/OmniRoute) | OpenAI-compatible model gateway, provider routing and quota-aware fallback | Separately hosted service; configure Claude Code to use its endpoint only after deploying and securing it |
| [Graphify](https://github.com/Graphify-Labs/graphify-claude-plugin) | Hosted code graph search, dependency tracing and impact analysis | Claude Code plugin + browser OAuth |
| [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) | Browser inspection, debugging and performance tooling | Claude Code plugin marketplace |
| Microsoft tool shown in video | The logo and Office/PowerPoint imagery are visible, but the exact product/plugin name is not legible | Not installed; identify the exact package before enabling |

## Requirements

- Claude Code installed and authenticated.
- Node.js/npm available for Chrome DevTools MCP.
- Internet access to the plugin marketplaces.
- For Graphify hosted features: a Graphify account and an indexed repository.
- For OmniRoute: deploy and secure the gateway separately, then connect only a trusted local or private endpoint.

## Install verified Claude Code plugins

From the repository root:

```bash
bash scripts/install-claude-code-toolchain.sh
```

The installer checks for the Claude Code CLI and asks before installing each plugin. It is safe to rerun. It does not request, store, print, or commit provider API keys.

Equivalent commands:

```text
/plugin install superpowers@claude-plugins-official
/plugin marketplace add Graphify-Labs/graphify-claude-plugin
/plugin install graphify@graphify
/plugin marketplace add ChromeDevTools/chrome-devtools-mcp
/plugin install chrome-devtools-mcp@chrome-devtools-plugins
```

Restart Claude Code after installation, then verify with `/plugin` and `/skills`.

## OmniRoute connection

OmniRoute is a separate gateway, not a Claude Code plugin. Follow the current deployment and security instructions in its [official repository](https://github.com/cheaper-inference/OmniRoute). Use a private/local bind where possible, protect its admin dashboard, set a strong gateway key, and add only provider credentials you are authorized to use.

After the gateway is healthy, configure Claude Code's Anthropic-compatible endpoint using the exact base URL and authentication format documented by the OmniRoute version you deployed. Keep credentials in your local environment or approved secret manager; never put them in this repository, shell history, screenshots, or issue comments. Do not route production Corleon workloads through an untested gateway. Start with a disposable development session and verify model compatibility, streaming, tool calls, rate limits, fallback behavior and cost attribution.

## Safety and operational boundaries

- Plugin installation is an explicit workstation action; this PR does not install software on developer machines.
- Graphify is a hosted service. Review its privacy/retention terms and the repository data you authorize it to index.
- Chrome DevTools MCP can read and interact with the browser session it controls. Use a separate browser profile with no personal, financial or production sessions.
- OmniRoute provider free tiers are third-party offers with independent terms and quotas; they are not tokens issued by OmniRoute.
- Do not store secrets in `.mcp.json`, `.claude/settings.json`, tracked environment files or committed scripts.
- No production deployment, provider account creation, payment, API-key entry or Vercel configuration is performed by this setup.

## Verification

After installation:

1. Run `claude --version`.
2. Open a fresh Claude Code session in this repository.
3. Confirm the Superpowers skills are listed.
4. Complete Graphify browser sign-in and confirm the Corleon repository is indexed before asking graph questions.
5. Confirm Chrome DevTools MCP appears in the available tools; use a clean browser profile.
6. Connect OmniRoute only after a local/private health check and a non-production test request.

## Source accuracy

The video clearly identifies Superpowers, OmniRoute, Graphify/Graphify Codebase and Chrome DevTools MCP. The fifth tile uses a Microsoft logo and the video shows PowerPoint/Office-style screens, but it does not expose a readable product name or install command. This repository intentionally leaves that slot unconfigured rather than guessing.
