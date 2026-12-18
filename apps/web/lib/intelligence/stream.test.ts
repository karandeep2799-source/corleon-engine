import { afterEach, describe, expect, it, vi } from "vitest";
import { streamProviderReply } from "./stream";

const originalKey = process.env.OPENAI_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalKey;
});

describe("streamProviderReply", () => {
  it("streams OpenAI text deltas and returns final usage metadata", async () => {
    process.env.OPENAI_API_KEY = "test-provider-key";
    const fetchMock = vi.fn().mockResolvedValue(new Response([
      'data: {"type":"response.output_text.delta","delta":"Hello "}',
      'data: {"type":"response.output_text.delta","delta":"there"}',
      'data: {"type":"response.completed","response":{"model":"test-stream-model","usage":{"input_tokens":7,"output_tokens":3}}}',
      "",
    ].join("\n\n"), {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const chunks: string[] = [];

    const result = await streamProviderReply(
      "openai",
      [{ role: "user", content: "Say hello" }],
      new AbortController().signal,
      (text) => chunks.push(text),
    );

    expect(chunks.join("")).toBe("Hello there");
    expect(result).toEqual({
      model: "test-stream-model",
      inputTokens: 7,
      outputTokens: 3,
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    expect(body.stream).toBe(true);
    expect(body.store).toBe(false);
  });

  it("rejects a provider stream that produces no text", async () => {
    process.env.OPENAI_API_KEY = "test-provider-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      'data: {"type":"response.completed","response":{"model":"test-model"}}\n\n',
      { status: 200, headers: { "content-type": "text/event-stream" } },
    )));

    await expect(streamProviderReply(
      "openai",
      [{ role: "user", content: "Say hello" }],
      new AbortController().signal,
      () => undefined,
    )).rejects.toThrow("The AI service returned an empty response.");
  });

  it("maps provider HTTP failures to sanitized errors", async () => {
    process.env.OPENAI_API_KEY = "test-provider-key";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("secret detail", { status: 401 })));

    await expect(streamProviderReply(
      "openai",
      [{ role: "user", content: "Say hello" }],
      new AbortController().signal,
      () => undefined,
    )).rejects.toThrow("The configured AI credentials were rejected.");
  });
});
