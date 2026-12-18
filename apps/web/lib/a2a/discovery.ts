import { isIP } from "node:net";
import type { A2AAgentCard } from "./types";
import { A2ADiscoveryError } from "./types";

const MAX_CARD_BYTES = 256 * 1024;
const DISCOVERY_TIMEOUT_MS = 5_000;

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  return parts[0] === 10 || parts[0] === 127 || parts[0] === 0 ||
    (parts[0] === 169 && parts[1] === 254) ||
    (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
    (parts[0] === 192 && parts[1] === 168) ||
    (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127);
}

function validateDiscoveryUrl(rawUrl: string, allowedHosts: string[]): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new A2ADiscoveryError("A valid Agent Card URL is required.");
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      hostname === "localhost" || hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") || isIP(hostname) !== 0 || isPrivateIpv4(hostname)) {
    throw new A2ADiscoveryError("Agent Card discovery requires a public HTTPS hostname on the default port.");
  }

  const allowlist = allowedHosts.map((host) => host.trim().toLowerCase().replace(/\.$/, "")).filter(Boolean);
  if (!allowlist.includes(hostname)) {
    throw new A2ADiscoveryError("The Agent Card host is not in CORLEON_A2A_ALLOWED_HOSTS.", 403);
  }

  if (url.pathname !== "/.well-known/agent-card.json") {
    throw new A2ADiscoveryError("Use the standard /.well-known/agent-card.json discovery path.");
  }
  return url;
}

export function isA2AAgentCard(value: unknown): value is A2AAgentCard {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const card = value as Record<string, unknown>;
  if (typeof card.name !== "string" || !card.name.trim() ||
      typeof card.description !== "string" || !card.description.trim() ||
      typeof card.version !== "string" || !card.version.trim() ||
      !Array.isArray(card.supportedInterfaces) || card.supportedInterfaces.length === 0 ||
      !Array.isArray(card.defaultInputModes) || !Array.isArray(card.defaultOutputModes) ||
      !Array.isArray(card.skills) || !card.capabilities || typeof card.capabilities !== "object") return false;

  const interfacesValid = card.supportedInterfaces.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const item = entry as Record<string, unknown>;
    return typeof item.url === "string" &&
      ["JSONRPC", "GRPC", "HTTP+JSON"].includes(String(item.protocolBinding)) &&
      typeof item.protocolVersion === "string";
  });
  const skillsValid = card.skills.every((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const skill = entry as Record<string, unknown>;
    return typeof skill.id === "string" && typeof skill.name === "string" &&
      typeof skill.description === "string" && Array.isArray(skill.tags) &&
      skill.tags.every((tag) => typeof tag === "string");
  });
  const capabilities = card.capabilities as Record<string, unknown>;
  return interfacesValid && skillsValid &&
    typeof capabilities.streaming === "boolean" &&
    typeof capabilities.pushNotifications === "boolean";
}

export async function discoverA2AAgentCard(rawUrl: string, allowedHosts: string[]): Promise<A2AAgentCard> {
  const url = validateDiscoveryUrl(rawUrl, allowedHosts);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(DISCOVERY_TIMEOUT_MS),
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    throw new A2ADiscoveryError("The remote Agent Card could not be reached.", 502);
  }

  if (!response.ok) throw new A2ADiscoveryError("The remote Agent Card returned an unsuccessful response.", 502);
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new A2ADiscoveryError("The remote Agent Card must use application/json.", 502);
  }
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_CARD_BYTES) throw new A2ADiscoveryError("The remote Agent Card is too large.", 502);

  if (!response.body) throw new A2ADiscoveryError("The remote Agent Card response was empty.", 502);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_CARD_BYTES) {
        await reader.cancel();
        throw new A2ADiscoveryError("The remote Agent Card is too large.", 502);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const body = new TextDecoder("utf-8", { fatal: true }).decode(bytes);

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new A2ADiscoveryError("The remote Agent Card is not valid JSON.", 502);
  }
  if (!isA2AAgentCard(parsed)) {
    throw new A2ADiscoveryError("The remote document is not a valid A2A v1.0 Agent Card.", 502);
  }

  // The advertised endpoint is metadata, not permission to call it.
  // Consumers must independently apply endpoint allowlisting and authentication.
  return parsed;
}
