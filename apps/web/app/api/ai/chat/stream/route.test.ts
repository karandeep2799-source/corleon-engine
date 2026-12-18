import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

vi.mock("../../../../../auth", () => ({ auth: vi.fn().mockResolvedValue(null) }));

const originalSecret = process.env.AUTH_SECRET;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalSecret;
});

describe("POST /api/ai/chat/stream", () => {
  it("rejects requests without an authenticated session before reading or storing chat data", async () => {
    delete process.env.AUTH_SECRET;
    const request = new NextRequest("http://localhost/api/ai/chat/stream", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: "openai",
        messages: [{ role: "user", content: "Hello" }],
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "Sign in to use streaming AI chat.",
    });
  });
});
