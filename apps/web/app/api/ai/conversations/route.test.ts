import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { auth } from "../../../../auth";
import { prisma } from "../../../../lib/prisma";

vi.mock("../../../../auth", () => ({ auth: vi.fn() }));
vi.mock("../../../../lib/prisma", () => ({
  prisma: { aiConversation: { findMany: vi.fn() } },
}));

afterEach(() => {
  vi.mocked(auth).mockReset();
  vi.mocked(prisma.aiConversation.findMany).mockReset();
});

describe("GET /api/ai/conversations", () => {
  it("rejects unauthenticated users without querying conversation storage", async () => {
    vi.mocked(auth).mockResolvedValue(null);
    const response = await GET();
    expect(response.status).toBe(401);
    expect(prisma.aiConversation.findMany).not.toHaveBeenCalled();
  });

  it("scopes conversation history to the authenticated user", async () => {
    vi.mocked(auth).mockResolvedValue({
      user: { id: "user-123", name: null, email: null, image: null },
      expires: new Date(Date.now() + 60_000).toISOString(),
    });
    vi.mocked(prisma.aiConversation.findMany).mockResolvedValue([]);

    const response = await GET();
    expect(response.status).toBe(200);
    expect(prisma.aiConversation.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: "user-123" },
      take: 50,
    }));
  });
});
