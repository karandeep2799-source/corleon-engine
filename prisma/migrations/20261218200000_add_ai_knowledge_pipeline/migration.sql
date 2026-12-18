-- User-owned knowledge sources, documents, and chunked text for lexical retrieval.
-- Apply only after reviewing against a disposable PostgreSQL database.

CREATE TABLE "AiKnowledgeSource" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'manual',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiKnowledgeSource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiKnowledgeDocument" (
  "id" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL DEFAULT 'text/plain',
  "content" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiKnowledgeDocument_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiKnowledgeChunk" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "ordinal" INTEGER NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiKnowledgeChunk_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AiKnowledgeSource_userId_updatedAt_idx"
  ON "AiKnowledgeSource"("userId", "updatedAt");
CREATE UNIQUE INDEX "AiKnowledgeDocument_sourceId_contentHash_key"
  ON "AiKnowledgeDocument"("sourceId", "contentHash");
CREATE INDEX "AiKnowledgeDocument_userId_createdAt_idx"
  ON "AiKnowledgeDocument"("userId", "createdAt");
CREATE UNIQUE INDEX "AiKnowledgeChunk_documentId_ordinal_key"
  ON "AiKnowledgeChunk"("documentId", "ordinal");
CREATE INDEX "AiKnowledgeChunk_userId_createdAt_idx"
  ON "AiKnowledgeChunk"("userId", "createdAt");

ALTER TABLE "AiKnowledgeSource" ADD CONSTRAINT "AiKnowledgeSource_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiKnowledgeDocument" ADD CONSTRAINT "AiKnowledgeDocument_sourceId_fkey"
  FOREIGN KEY ("sourceId") REFERENCES "AiKnowledgeSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiKnowledgeDocument" ADD CONSTRAINT "AiKnowledgeDocument_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiKnowledgeChunk" ADD CONSTRAINT "AiKnowledgeChunk_documentId_fkey"
  FOREIGN KEY ("documentId") REFERENCES "AiKnowledgeDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiKnowledgeChunk" ADD CONSTRAINT "AiKnowledgeChunk_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
