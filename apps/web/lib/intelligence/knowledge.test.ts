import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../prisma";
import { chunkKnowledgeText, retrieveKnowledgeContext } from "./knowledge";

vi.mock("../prisma", () => ({
  prisma: { aiKnowledgeChunk: { findMany: vi.fn() } },
}));

afterEach(() => {
  vi.mocked(prisma.aiKnowledgeChunk.findMany).mockReset();
});

describe("knowledge ingestion and retrieval", () => {
  it("chunks long text with bounded sizes and useful overlap", () => {
    const content = "Corleon knowledge pipeline. ".repeat(150);
    const chunks = chunkKnowledgeText(content);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 1_600)).toBe(true);
    expect(chunks[0]).toContain("Corleon knowledge pipeline.");
    expect(chunks[1]).toContain("Corleon knowledge pipeline.");
  });

  it("does not create chunks for whitespace-only content", () => {
    expect(chunkKnowledgeText(" \n  \t ")).toEqual([]);
  });

  it("retrieves and ranks only the signed-in user's matching chunks", async () => {
    vi.mocked(prisma.aiKnowledgeChunk.findMany).mockResolvedValue([
      {
        id: "chunk-1",
        ordinal: 0,
        content: "Product pricing and plan limits for Corleon.",
        document: { title: "Pricing guide" },
      },
      {
        id: "chunk-2",
        ordinal: 2,
        content: "The product catalog lists feature availability.",
        document: { title: "Product guide" },
      },
    ] as never);

    const context = await retrieveKnowledgeContext("user-private-1", "What are the product pricing limits?");

    expect(prisma.aiKnowledgeChunk.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        userId: "user-private-1",
        OR: expect.arrayContaining([
          expect.objectContaining({ content: { contains: "product", mode: "insensitive" } }),
          expect.objectContaining({ content: { contains: "pricing", mode: "insensitive" } }),
          expect.objectContaining({ content: { contains: "limits", mode: "insensitive" } }),
        ]),
      }),
      take: 50,
    }));
    expect(context.indexOf("Pricing guide")).toBeLessThan(context.indexOf("Product guide"));
    expect(context).toContain("Product pricing and plan limits");
  });

  it("skips retrieval when a query contains no useful search terms", async () => {
    const context = await retrieveKnowledgeContext("user-private-2", "what is this");
    expect(context).toBe("");
    expect(prisma.aiKnowledgeChunk.findMany).not.toHaveBeenCalled();
  });
});
