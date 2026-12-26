import { prisma } from "../prisma";

const STOP_WORDS = new Set([
  "about", "after", "again", "also", "because", "before", "being", "between",
  "could", "does", "doing", "from", "have", "into", "just", "more", "most",
  "other", "over", "same", "should", "some", "such", "than", "that", "their",
  "them", "then", "there", "these", "they", "this", "those", "through", "under",
  "very", "what", "when", "where", "which", "while", "with", "would", "your",
]);

export function chunkKnowledgeText(content: string, maxChars = 1_600, overlap = 200): string[] {
  const normalized = content.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);
    if (end < normalized.length) {
      const paragraphBreak = normalized.lastIndexOf("\n\n", end);
      const sentenceBreak = normalized.lastIndexOf(". ", end);
      const preferred = Math.max(paragraphBreak, sentenceBreak);
      if (preferred > start + Math.floor(maxChars * 0.55)) {
        end = preferred + (preferred === paragraphBreak ? 2 : 1);
      }
    }

    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalized.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

export async function retrieveKnowledgeContext(userId: string, query: string): Promise<string> {
  const terms = Array.from(new Set(
    (query.toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])
      .filter((term) => !STOP_WORDS.has(term)),
  )).slice(0, 8);

  if (terms.length === 0) return "";

  const chunks = await prisma.aiKnowledgeChunk.findMany({
    where: {
      userId,
      OR: terms.map((term) => ({ content: { contains: term, mode: "insensitive" as const } })),
    },
    take: 50,
    select: {
      id: true,
      ordinal: true,
      content: true,
      document: { select: { title: true } },
    },
  });

  const ranked = chunks.map((chunk) => {
    const text = chunk.content.toLocaleLowerCase();
    const score = terms.reduce((total, term) => total + (text.includes(term) ? 1 : 0), 0);
    return { ...chunk, score };
  }).filter((chunk) => chunk.score > 0)
    .sort((left, right) => right.score - left.score || left.ordinal - right.ordinal)
    .slice(0, 5);

  if (ranked.length === 0) return "";

  return ranked.map((chunk, index) =>
    `[Knowledge excerpt ${index + 1} — ${chunk.document.title}, section ${chunk.ordinal + 1}]\n${chunk.content}`,
  ).join("\n\n");
}
