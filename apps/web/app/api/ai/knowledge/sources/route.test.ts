import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

vi.mock("../../../../../auth", () => ({ auth: vi.fn().mockResolvedValue(null) }));

const originalSecret = process.env.AUTH_SECRET;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalSecret;
});

describe("/api/ai/knowledge/sources", () => {
  it("requires an authenticated session to list sources", async () => {
    delete process.env.AUTH_SECRET;
    const response = await GET();
    expect(response.status).toBe(401);
  });

  it("requires an authenticated session to create a source", async () => {
    delete process.env.AUTH_SECRET;
    const request = new NextRequest("http://localhost/api/ai/knowledge/sources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Private notes" }),
    });
    const response = await POST(request);
    expect(response.status).toBe(401);
  });
});
