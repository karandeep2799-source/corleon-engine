import { describe, expect, it, vi, afterEach } from "vitest";
import { ZaiProvider } from "./provider";
import { authorizeToolExecution, getAvailableTools } from "./tool-policy";
import type { CorleonToolDefinition } from "./tool-policy";

afterEach(() => vi.unstubAllGlobals());

describe("ZaiProvider", () => {
  it("requires a server-side API key", () => {
    expect(() => new ZaiProvider({ apiKey: "" })).toThrow("API key");
  });

  it("sends requests to the configured chat completion endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ choices: [] })));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new ZaiProvider({ apiKey: "test-key" });
    await provider.chat({ messages: [{ role: "user", content: "hello" }] });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.z.ai/api/paas/v4/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
  });
});

describe("tool authorization", () => {
  const registry: CorleonToolDefinition[] = [{
    enabled: true,
    risk: "financial",
    requiredScopes: ["finance:write"],
    tool: { type: "function", function: {
      name: "create_payment",
      description: "Create a payment",
      parameters: { type: "object", properties: {} },
    } },
  }];

  it("does not expose tools without required scopes", () => {
    expect(getAvailableTools(registry, { grantedScopes: [] })).toHaveLength(0);
  });

  it("requires approval for financial writes", () => {
    expect(authorizeToolExecution("create_payment", registry, {
      grantedScopes: ["finance:write"],
    }).allowed).toBe(false);
    expect(authorizeToolExecution("create_payment", registry, {
      grantedScopes: ["finance:write"],
      approvedToolCalls: ["create_payment"],
    }).allowed).toBe(true);
  });
});
