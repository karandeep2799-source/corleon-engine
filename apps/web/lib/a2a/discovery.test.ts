import { describe, expect, it, vi, afterEach } from "vitest";
import { discoverA2AAgentCard, isA2AAgentCard } from "./discovery";
import { A2ADiscoveryError } from "./types";

const card = {
  name: "Example Research Agent",
  description: "Finds and summarizes public research.",
  supportedInterfaces: [{ url: "https://agents.example.com/a2a/v1", protocolBinding: "JSONRPC", protocolVersion: "1.0" }],
  version: "1.0.0",
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: ["text/plain"],
  defaultOutputModes: ["text/plain"],
  skills: [{ id: "research", name: "Research", description: "Researches a topic.", tags: ["research"] }],
};

afterEach(() => vi.unstubAllGlobals());

describe("A2A Agent Card discovery", () => {
  it("accepts a valid A2A v1.0 card", () => {
    expect(isA2AAgentCard(card)).toBe(true);
  });

  it("rejects cards with legacy or incomplete interface declarations", () => {
    expect(isA2AAgentCard({ ...card, supportedInterfaces: [{ url: "https://agents.example.com/a2a" }] })).toBe(false);
  });

  it("requires HTTPS and an exact configured host allowlist", async () => {
    await expect(discoverA2AAgentCard("http://agents.example.com/.well-known/agent-card.json", ["agents.example.com"]))
      .rejects.toThrow(A2ADiscoveryError);
    await expect(discoverA2AAgentCard("https://other.example.com/.well-known/agent-card.json", ["agents.example.com"]))
      .rejects.toThrow(/not in CORLEON_A2A_ALLOWED_HOSTS/);
  });

  it("rejects private and non-standard discovery destinations", async () => {
    await expect(discoverA2AAgentCard("https://127.0.0.1/.well-known/agent-card.json", ["127.0.0.1"]))
      .rejects.toThrow(/public HTTPS hostname/);
    await expect(discoverA2AAgentCard("https://agents.example.com/internal", ["agents.example.com"]))
      .rejects.toThrow(/standard/);
  });

  it("fetches and validates a remote Agent Card without following redirects", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(card), {
      status: 200, headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(discoverA2AAgentCard("https://agents.example.com/.well-known/agent-card.json", ["agents.example.com"]))
      .resolves.toEqual(card);
    expect(fetchMock).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ redirect: "error" }));
  });
});
