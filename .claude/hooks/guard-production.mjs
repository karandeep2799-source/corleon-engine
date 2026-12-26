#!/usr/bin/env node
import { readFileSync } from "node:fs";

let raw = "";
try {
  raw = readFileSync(0, "utf8");
  const payload = JSON.parse(raw);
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
  const match = blocked.find((pattern) => pattern.test(command));
  if (match) {
    process.stdout.write(JSON.stringify({
      decision: "block",
      reason: "Blocked by Corleon safety policy. This action can affect production, destroy data, rewrite history, or merge code. Use a safe preview/test workflow and obtain explicit authorization before changing the policy."
    }));
    process.exit(0);
  }
  process.stdout.write("{}");
} catch {
  process.stdout.write(JSON.stringify({
    decision: "block",
    reason: "Corleon safety hook could not validate this shell command; blocked closed."
  }));
}
