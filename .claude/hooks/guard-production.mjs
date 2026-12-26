#!/usr/bin/env node
import { readFileSync } from "node:fs";

try {
  const payload = JSON.parse(readFileSync(0, "utf8"));
  const command = String(payload?.tool_input?.command ?? "");
  const blocked = [
    /\bvercel\s+--prod\b/i,
    /\bprisma\s+(migrate\s+deploy|db\s+push)\b/i,
    /\bpnpm\s+prisma:deploy\b/i,
    /\bgit\s+push\s+.*--force\b/i,
    /\bgit\s+reset\s+--hard\b/i,
    /\bgh\s+pr\s+merge\b/i,
    /\brm\s+-rf\b/i,
    /\b(drop\s+database|truncate\s+table)\b/i
  ];
  if (blocked.some((pattern) => pattern.test(command))) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: "Blocked by Corleon safety policy. This action can affect production, destroy data, rewrite history, or merge code. Use a safe preview/test workflow and obtain explicit authorization before changing the policy."
      }
    }));
    process.exit(0);
  }
  process.stdout.write("{}");
} catch {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: "Corleon safety hook could not validate this shell command; blocked closed."
    }
  }));
}
