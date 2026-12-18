import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

vi.mock("../../../../../auth", () => ({ auth: vi.fn().mockResolvedValue(null) }));

const originalSecret = process.env.AUTH_SECRET;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalSecret;
});

describe("/api/ai/knowledge/documents", () => {
  it("requires an authenticated session to list documents", async () => {
    delete process.env.AUTH_SECRET;
    const request = new NextRequest("http://localhost/api/ai/knowledge/documents");
    const response = await GET(request);
    expect(response.status).toBe(401);
  });

  it("requires an authenticated session before ingesting text", async () => {
    delete process.env.AUTH_SECRET;
    const request = new NextRequest("http://localhost/api/ai/knowledge/documents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sourceId: "source-private",
        title: "Private notes",
        content: "This is private text.",
      }),
    });
    const response = await POST(request);
    expect(response.status).toBe(401);
  });
});
