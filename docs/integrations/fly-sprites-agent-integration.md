# Fly.io Sprites agent integration

Corleon Engine can use Fly.io Sprites as persistent, isolated remote development environments for supported coding agents. The agent remains the control plane; Sprites supplies the remote workspace and execution environment through Fly's hosted MCP service.

## Supported setup paths

### Codex (recommended)

Install on the developer's local machine, not in a Sprite:

```bash
codex plugin marketplace add superfly/sprites-codex-plugin
codex plugin add fly@flyio
```

Restart Codex, complete the browser OAuth flow, select the intended Fly.io organization, and grant only the Sprite permissions needed for the task. Verify with `List my Sprites.`

### Cursor

This repository includes `.cursor/mcp.json` for the hosted Sprites MCP endpoint. Open the repository in Cursor and complete browser OAuth on the first Sprites request. Verify with `List my Sprites.`

### Antigravity

Install on the developer's local machine:

```bash
agy plugin install https://github.com/superfly/sprites-antigravity-plugin
```

Open `/mcp`, authenticate the `sprites` server in the browser, and use restricted connector access. Verify with `/sprites:list`.

## Corleon workflow

1. Create or select a Sprite for the task.
2. Initialize the remote workspace and clone the required Corleon repository/branch.
3. Run development commands, tests, and isolated services inside the Sprite.
4. Review the diff and test output before committing.
5. Push a feature branch and open a pull request; normal Corleon CI and review gates still apply.
6. Keep Vercel production promotion, financial execution, live payments, and database migrations behind their existing explicit approval gates.

## Security and operating rules

- Authenticate through Fly's browser OAuth flow. Never put Fly API tokens in prompts, source files, committed MCP configuration, or shell history.
- Prefer least-privilege/restricted Sprite access; do not grant organization-wide control unless a workflow demonstrably requires it.
- Treat Sprite filesystems as separate from local workspaces. Changes are not automatically synchronized; explicitly clone/push or transfer reviewed changes.
- Do not assume local credentials or environment variables are available in a Sprite. Provide only task-scoped credentials through an approved secret mechanism.
- Do not transfer provider login credentials into persistent Sprites unless the user explicitly approves that workflow; credentials and checkpoints can persist.
- Use disposable environments for untrusted code and clean up Sprites after confirming no required work remains.
- Sprites 1 is the documented/tested target in the upstream integration guide; Sprites 2 compatibility is not yet verified.
- This integration does not itself enable production deployment or live financial operations.

## References

- [Fly.io agent plugins](https://docs.fly.io/sprites/integrations/agent-plugins)
- [Fly MCP](https://mcp.fly.io)
- [Fly.io Sprites](https://sprites.dev)
